/** Server-authoritative Stripe support for the October 2026 Studio offer. */

import 'server-only';

import { createHash } from 'node:crypto';

import Stripe from 'stripe';

import { PLANS } from '@/lib/subscription';
import {
  STUDIO_FIRST_MONTH_CAMPAIGN_ID,
  STUDIO_FIRST_MONTH_END_EXCLUSIVE,
  type StudioFirstMonthOfferDecision,
} from '@/lib/studioFirstMonthOffer';

/**
 * Checks every Stripe customer with the verified email for any Studio history.
 *
 * Stripe is authoritative here because Clerk metadata can lose canceled-plan
 * history. An unusually large duplicate-customer set fails closed for review.
 */
export async function hasPriorStudioSubscription(
  stripe: Stripe,
  verifiedEmail: string,
): Promise<boolean> {
  const customers = await stripe.customers.list({
    email: verifiedEmail.trim().toLowerCase(),
    limit: 100,
  });
  if (customers.has_more) {
    throw new Error('Studio offer eligibility requires manual customer review.');
  }

  const histories = await Promise.all(
    customers.data.map((customer) =>
      stripe.subscriptions.list({
        customer: customer.id,
        price: PLANS.bundle.stripePriceId,
        status: 'all',
        limit: 1,
      }),
    ),
  );

  return histories.some((history) => history.data.length > 0);
}

/** Resolves the Stripe Product attached to the configured Studio price. */
async function getStudioProductId(stripe: Stripe): Promise<string> {
  const price = await stripe.prices.retrieve(PLANS.bundle.stripePriceId);
  if (typeof price.product === 'string') return price.product;
  if (!price.product.deleted) return price.product.id;
  throw new Error('The configured GameMaster Studio product is unavailable.');
}

/** Builds a deterministic coupon ID for one verified customer or merchandise order. */
function buildOfferCouponId(claimantKey: string, merchPromotionId?: string): string {
  const suffix = createHash('sha256')
    .update(`${STUDIO_FIRST_MONTH_CAMPAIGN_ID}:${merchPromotionId ?? claimantKey}`)
    .digest('hex')
    .slice(0, 24);
  return merchPromotionId
    ? `ssg_studio_stack_${suffix}`
    : `ssg_studio_first_${suffix}`;
}

/**
 * Creates or reuses the exact coupon required by the server decision.
 *
 * A merchandise stack uses one order-specific coupon because Stripe Checkout
 * accepts only one discount per Session. Its one-redemption limit preserves
 * the original merchandise benefit's single-use rule.
 */
export async function getOrCreateStudioFirstMonthCoupon(
  stripe: Stripe,
  decision: StudioFirstMonthOfferDecision,
  claimantKey: string,
  merchPromotionId?: string,
): Promise<Stripe.Coupon> {
  if (!decision.campaignEligible || decision.totalFreeMonths < 1) {
    throw new Error('The Studio first-month coupon was requested for an ineligible checkout.');
  }

  const normalizedClaimant = claimantKey.trim().toLowerCase();
  if (!normalizedClaimant) {
    throw new Error('The Studio first-month coupon requires a verified customer.');
  }
  const couponId = buildOfferCouponId(normalizedClaimant, merchPromotionId);
  const productId = await getStudioProductId(stripe);
  const couponParameters: Stripe.CouponCreateParams = {
    id: couponId,
    name: decision.merchMonths > 0
      ? `${decision.totalFreeMonths} free GameMaster Studio months`
      : 'First GameMaster Studio month free',
    percent_off: 100,
    duration: decision.totalFreeMonths === 1 ? 'once' : 'repeating',
    ...(decision.totalFreeMonths > 1
      ? { duration_in_months: decision.totalFreeMonths }
      : {}),
    max_redemptions: 1,
    redeem_by: Math.floor(Date.parse(STUDIO_FIRST_MONTH_END_EXCLUSIVE) / 1000),
    applies_to: { products: [productId] },
    metadata: {
      benefit_type: 'studio_first_month_campaign',
      campaign_id: STUDIO_FIRST_MONTH_CAMPAIGN_ID,
      campaign_months: String(decision.campaignMonths),
      merch_months: String(decision.merchMonths),
      total_free_months: String(decision.totalFreeMonths),
      claimant_sha256: createHash('sha256').update(normalizedClaimant).digest('hex'),
      ...(merchPromotionId ? { source_merch_promotion_id: merchPromotionId } : {}),
    },
  };

  try {
    return await stripe.coupons.create(couponParameters, {
      idempotencyKey: `sixsmith-studio-offer-coupon:${couponId}`,
    });
  } catch (error) {
    if (
      error instanceof Stripe.errors.StripeInvalidRequestError
      && error.code === 'resource_already_exists'
    ) {
      const existing = await stripe.coupons.retrieve(couponId);
      if ('deleted' in existing && existing.deleted) {
        throw new Error('The configured Studio offer coupon was deleted.');
      }
      if (
        existing.percent_off !== 100
        || existing.metadata?.campaign_id !== STUDIO_FIRST_MONTH_CAMPAIGN_ID
        || existing.metadata?.total_free_months !== String(decision.totalFreeMonths)
      ) {
        throw new Error('The existing Studio offer coupon does not match the approved terms.');
      }
      return existing;
    }
    throw error;
  }
}
