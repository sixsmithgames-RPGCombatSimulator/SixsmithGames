/**
 * Stripe Checkout Session API
 * Copyright (c) 2025 Sixsmith Games. All rights reserved.
 */

import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { auth, currentUser } from '@clerk/nextjs/server';
import { PLANS } from '@/lib/subscription';
import { sendFacebookEvents, buildUserData, generateEventId } from '@/lib/facebookConversions';
import { isContentCraftOwnerEmail } from '@/lib/productVisibility';
import {
  findMerchBonusForBuyer,
  normalizeFourthwallOrderNumber,
  reserveMerchBonusForStackedCheckout,
} from '@/lib/merchBonus.server';
import {
  decideStudioFirstMonthOffer,
  isStudioFirstMonthOfferActive,
  STUDIO_FIRST_MONTH_CAMPAIGN_ID,
} from '@/lib/studioFirstMonthOffer';
import {
  getOrCreateStudioFirstMonthCoupon,
  hasPriorStudioSubscription,
} from '@/lib/studioFirstMonthOffer.server';

const BASE_URL = process.env.NEXT_PUBLIC_URL || 'https://www.sixsmithgames.com';
const FACEBOOK_PIXEL_ID = process.env.FACEBOOK_PIXEL_ID;
const FACEBOOK_ACCESS_TOKEN = process.env.FACEBOOK_ACCESS_TOKEN;

export async function POST(req: NextRequest) {
  try {
    const stripeSecret = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecret) {
      return NextResponse.json({ error: 'Checkout is unavailable' }, { status: 503 });
    }

    const stripe = new Stripe(stripeSecret, {
      apiVersion: '2026-01-28.clover',
    });

    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await currentUser();
    const primaryEmail = user?.primaryEmailAddress;
    const email = primaryEmail?.emailAddress;

    const body = await req.json();
    const { planId, merchOrder } = body as { planId: string; merchOrder?: string | null };

    // ContentCraft checkout is private too: only the verified owner can reach
    // the hidden product's billing path from an app or a guessed URL.
    if (
      planId === 'contentcraft'
      && (primaryEmail?.verification?.status !== 'verified'
        || !isContentCraftOwnerEmail(email))
    ) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const plan = PLANS[planId];
    if (!plan) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
    }

    if (!plan.stripePriceId) {
      return NextResponse.json({ error: 'Plan not configured' }, { status: 500 });
    }

    let merchBonus: Awaited<ReturnType<typeof findMerchBonusForBuyer>> = null;
    if (merchOrder) {
      if (planId !== 'bundle') {
        return NextResponse.json(
          { error: 'Merchandise Studio time applies only to GameMaster Studio.' },
          { status: 400 },
        );
      }
      const normalizedOrder = normalizeFourthwallOrderNumber(merchOrder);
      const signingSecret = process.env.FOURTHWALL_WEBHOOK_SECRET;
      if (!normalizedOrder || !signingSecret || !email) {
        return NextResponse.json({ error: 'The merchandise bonus is not valid.' }, { status: 400 });
      }

      merchBonus = await findMerchBonusForBuyer(
        stripe,
        normalizedOrder,
        email,
        signingSecret,
      );
      if (
        !merchBonus
        || !merchBonus.promotionCode.active
        || merchBonus.promotionCode.times_redeemed > 0
        || merchBonus.promotionCode.metadata?.claim_status !== 'available'
      ) {
        return NextResponse.json(
          { error: 'The merchandise bonus is unavailable or has already been claimed.' },
          { status: 409 },
        );
      }
    }

    const checkoutStartedAt = new Date();
    const verifiedEmail = email && primaryEmail?.verification?.status === 'verified'
      ? email
      : null;
    const shouldCheckStudioOffer = planId === 'bundle'
      && verifiedEmail !== null
      && isStudioFirstMonthOfferActive(checkoutStartedAt);
    const priorStudioSubscription = shouldCheckStudioOffer
      ? await hasPriorStudioSubscription(stripe, verifiedEmail)
      : true;
    const studioOffer = decideStudioFirstMonthOffer({
      planId,
      at: checkoutStartedAt,
      hasPriorStudioSubscription: priorStudioSubscription,
      merchMonths: merchBonus?.months,
    });
    const studioOfferCoupon = studioOffer.campaignEligible
      ? await getOrCreateStudioFirstMonthCoupon(
          stripe,
          studioOffer,
          verifiedEmail!,
          merchBonus?.promotionCode.id,
        )
      : null;
    const checkoutDiscount = studioOfferCoupon
      ? { coupon: studioOfferCoupon.id }
      : merchBonus
        ? { promotion_code: merchBonus.promotionCode.id }
        : null;
    const offerMetadata = studioOffer.campaignEligible
      ? {
          studioOfferCampaign: STUDIO_FIRST_MONTH_CAMPAIGN_ID,
          studioOfferCampaignMonths: String(studioOffer.campaignMonths),
          studioOfferMerchMonths: String(studioOffer.merchMonths),
          studioOfferTotalFreeMonths: String(studioOffer.totalFreeMonths),
          ...(merchBonus
            ? { stackedMerchPromotionId: merchBonus.promotionCode.id }
            : {}),
        }
      : {};

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      payment_method_collection: 'always',
      line_items: [{ price: plan.stripePriceId, quantity: 1 }],
      ...(checkoutDiscount ? { discounts: [checkoutDiscount] } : {}),
      automatic_tax: { enabled: true },
      customer_email: email,
      metadata: {
        clerkUserId: userId,
        planId,
        ...offerMetadata,
        ...(merchBonus
          ? {
              merchBonusOrder: merchBonus.orderNumber,
              merchBonusMonths: String(merchBonus.months),
            }
          : {}),
      },
      subscription_data: {
        metadata: {
          clerkUserId: userId,
          planId,
          ...offerMetadata,
          ...(merchBonus
            ? {
                merchBonusOrder: merchBonus.orderNumber,
                merchBonusMonths: String(merchBonus.months),
              }
            : {}),
        },
      },
      success_url: `${BASE_URL}/account?checkout=success`,
      cancel_url: `${BASE_URL}/pricing?checkout=cancelled`,
    });

    if (studioOffer.campaignEligible && merchBonus) {
      try {
        await reserveMerchBonusForStackedCheckout(
          stripe,
          merchBonus,
          session,
          userId,
        );
      } catch (reservationError) {
        if (session.status === 'open') {
          await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
        }
        throw reservationError;
      }
    }

    // Send Facebook InitiateCheckout event
    if (FACEBOOK_PIXEL_ID && FACEBOOK_ACCESS_TOKEN) {
      try {
        const cookies = req.headers.get('cookie');
        const userData = await buildUserData(email, req.headers, cookies);
        const eventId = generateEventId('InitiateCheckout', session.id);

        await sendFacebookEvents(
          FACEBOOK_PIXEL_ID,
          FACEBOOK_ACCESS_TOKEN,
          [
            {
              event_name: 'InitiateCheckout',
              event_time: Math.floor(Date.now() / 1000),
              event_source_url: `${BASE_URL}/checkout?planId=${planId}`,
              action_source: 'website',
              event_id: eventId,
              user_data: userData,
              custom_data: {
                content_ids: [planId],
                content_name: plan.name,
                content_type: 'product',
                currency: 'USD',
                value: plan.price,
              },
            },
          ]
        );
      } catch (fbError) {
        // Log but don't fail the checkout if Facebook tracking fails
        console.error('Facebook CAPI InitiateCheckout error:', fbError);
      }
    }

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('Stripe checkout error:', err);
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}
