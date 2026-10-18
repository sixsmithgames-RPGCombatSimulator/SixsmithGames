/**
 * Flagship pricing page.
 *
 * Only GameMaster Studio and its two standalone modules belong here. Prices and
 * plan IDs reuse the exact founding-price Stripe records. Decided standard
 * prices remain separate records until the introductory offer ends.
 */

import type { Metadata } from 'next';
import Image from 'next/image';

import MarketingLink from '@/components/MarketingLink';
import StructuredDataScript from '@/components/StructuredDataScript';
import SubscribeButton from '@/components/SubscribeButton';
import { getMerchProduct } from '@/lib/merchCatalog';
import { buildPageMetadata } from '@/lib/metadata';
import { formatMonthlyPrice, pricingCatalog } from '@/lib/pricingCatalog';
import { createFaqSchema } from '@/lib/schema';
import { isStudioFirstMonthOfferActive } from '@/lib/studioFirstMonthOffer';
import styles from './pricing.module.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'GameMaster Studio Pricing | Studio, GameMasterCraft, or VCS',
  description:
    'Get GameMaster Studio, GameMasterCraft AI, or Virtual Combat Simulator at founding introductory pricing while the early-GM offer is open.',
  path: '/pricing',
});

/**
 * Keeps the three flagship offers in one reviewable catalog. Current checkout
 * prices and decided post-introductory prices remain separate fields on purpose.
 */
const plans = [
  {
    id: 'ai-features',
    name: 'GameMasterCraft AI',
    eyebrow: 'Campaign side',
    currentPrice: pricingCatalog['ai-features'].monthlyPrice,
    standardPrice: pricingCatalog['ai-features'].standardMonthlyPrice,
    description:
      'For GMs who want campaign memory and AI-assisted prep, but already have the table side covered.',
    features: [
      'Campaign workspace for NPCs, factions, places, lore, and recaps',
      'AI-assisted brainstorming and prep',
      'Keep using the core campaign workspace without the VCS plan',
    ],
    cta: 'Choose GameMasterCraft',
  },
  {
    id: 'bundle',
    name: 'GameMaster Studio',
    eyebrow: 'Campaign + table',
    currentPrice: pricingCatalog.bundle.monthlyPrice,
    standardPrice: pricingCatalog.bundle.standardMonthlyPrice,
    description:
      'For GMs who want the full rhythm: prepare in GameMasterCraft, orchestrate play with GMA, and run encounters in VCS.',
    features: [
      'Everything in GameMasterCraft AI',
      'VCS paid Game Master tools',
      'GameMaster Assistant orchestration',
      'Save $5 each month compared with both standalone plans',
    ],
    cta: 'Choose Studio',
    featured: true,
  },
  {
    id: 'virtual-combat-simulator',
    name: 'VCS Game Master',
    eyebrow: 'Table side',
    currentPrice: pricingCatalog['virtual-combat-simulator'].monthlyPrice,
    standardPrice: pricingCatalog['virtual-combat-simulator'].standardMonthlyPrice,
    description:
      'For GMs who need a cleaner battle room without adding a campaign planning subscription.',
    features: [
      'SmartPaste character import with review before applying',
      'Battle map, tokens, fog, grid, and measurement tools',
      'Initiative, hit points, conditions, and turn control',
    ],
    cta: 'Choose VCS',
  },
];

const hoodie = getMerchProduct('master-your-stories-full-zip-hoodie');

const faq = [
  {
    question: 'Do I have to buy the full Studio plan?',
    answer:
      'No. GameMasterCraft AI and VCS Game Master stay available as individual subscriptions. Their current founding price is $10.00/month each; choose Studio when you want both.',
  },
  {
    question: 'What makes the current price introductory?',
    answer:
      'The prices shown as founding are the prices charged today while the early-GM offer is open: $10.00/month for either module and $15.00/month for the full Studio. That is 50% off the standard prices of $20.00/month for either module and $30.00/month for Studio. We will announce the transition before the introductory offer ends.',
  },
  {
    question: 'Can I try the tools before subscribing?',
    answer:
      'Yes. Both tools are free to open and try. Choose a paid plan when you want GameMasterCraft AI features, the paid VCS Game Master tools, or both.',
  },
  {
    question: 'Can I cancel later?',
    answer:
      'Subscriptions are monthly. You can manage your plan from your account and stop the next renewal when you no longer need it.',
  },
  {
    question: 'Does Studio automatically sync every campaign and combat change?',
    answer:
      'Not yet. The handoff foundation is built, while the customer-facing connection is still being finished. Today, the GM chooses what encounter details become campaign history.',
  },
];

/** Renders exact current checkout prices beside the decided post-offer rates. */
export default function PricingPage() {
  const studioFirstMonthActive = isStudioFirstMonthOfferActive();

  return (
    <div className={styles.page}>
      <StructuredDataScript data={createFaqSchema(faq)} />

      <section className={styles.hero}>
        <p className={styles.eyebrow}>Founding table pricing</p>
        <h1>Get the whole Studio while the founding price is open.</h1>
        <p>
          Start with the campaign side, the table side, or the full loop. The
          prices marked founding are the real monthly prices at checkout for
          early Game Masters, 50% off the standard rates. We will
          announce the transition before the introductory offer ends.
        </p>
      </section>

      <main>
        <section className={styles.planSection} aria-labelledby="plans-heading">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>Choose your side of the screen</p>
            <h2 id="plans-heading">Three plans. One clear founding offer.</h2>
          </div>

          <div className={styles.planGrid}>
            {plans.map((plan) => (
              <article
                key={plan.id}
                className={plan.featured ? styles.featured : undefined}
              >
                {plan.featured && <span className={styles.valueFlag}>Best value</span>}
                <p className={styles.planEyebrow}>{plan.eyebrow}</p>
                <h3>{plan.name}</h3>
                <p className={styles.price}>
                  {plan.standardPrice ? (
                    <span className={styles.standardPrice}>
                      Standard {formatMonthlyPrice(plan.standardPrice)}
                    </span>
                  ) : null}
                  <strong>{formatMonthlyPrice(plan.currentPrice).replace('/month', '')}</strong>
                  <span> / month</span>
                </p>
                <p className={styles.priceLabel}>
                  Founding offer · 50% off
                </p>
                {plan.id === 'bundle' && studioFirstMonthActive ? (
                  <p className={styles.priceLabel}>
                    New Studio subscribers get the first month free through October 31.
                  </p>
                ) : null}
                <p className={styles.description}>{plan.description}</p>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <SubscribeButton planId={plan.id} className={styles.planButton}>
                  {plan.cta}
                </SubscribeButton>
              </article>
            ))}
          </div>
          <p className={styles.finePrint}>
            Prices are in US dollars and renew monthly until canceled. Founding
            prices are the amounts charged today. The standard prices shown are
            the decided rates after the introductory offer and will not take
            effect without advance notice.
          </p>
          {studioFirstMonthActive ? (
            <p className={styles.finePrint}>
              Start a new GameMaster Studio subscription by October 31, 2026 at
              11:59 PM Eastern and the first month is $0.00. A payment method is
              required. Earned, unused merchandise months stack after the
              campaign month. Billing begins at $15.00 per month after all free
              months are used unless canceled first. One campaign month per
              customer. Other subscription promotions cannot be combined.
            </p>
          ) : null}
        </section>

        <section className={styles.hoodieSection} aria-labelledby="hoodie-offer-heading">
          <div className={styles.hoodieOffer}>
            {hoodie?.imageUrl && hoodie.imageAlt ? (
              <div className={styles.hoodieVisual}>
                <Image
                  src={hoodie.imageUrl}
                  alt={hoodie.imageAlt}
                  fill
                  sizes="(max-width: 760px) 86vw, 34vw"
                />
              </div>
            ) : null}

            <div className={styles.hoodieCopy}>
              <p className={styles.eyebrow}>Merch meets membership</p>
              <h2 id="hoodie-offer-heading">
                Take four free months with the zippered hoodie.
              </h2>
              <p className={styles.hoodieLead}>
                Every merch purchase includes a separate, one-use GameMaster
                coupon. The Master Your Stories zippered hoodie carries the
                biggest offer: four free months of GameMaster Studio.
              </p>
              <div className={styles.hoodieValue}>
                <strong>4 months free</strong>
                <span>GameMaster Studio campaign prep and encounter tools</span>
              </div>
              <MarketingLink
                href="/merch"
                className={styles.hoodieButton}
                eventName="merch_collection_click"
                eventData={{ placement: 'pricing_after_plans' }}
              >
                See the full collection
              </MarketingLink>
              <p className={styles.hoodieTerms}>
                Every other merchandise item includes two free months. Claim
                after purchase with the matching order email.{' '}
                {studioFirstMonthActive
                  ? 'For an eligible new Studio subscription, the campaign month comes first, then every earned merchandise month. Billing begins at $15.00 per month after the full free period unless canceled first.'
                  : 'If the coupon starts a new subscription, standard monthly billing begins after it ends unless you cancel first.'}{' '}
                One use; no cash value; nontransferable.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.comparisonSection} aria-labelledby="comparison-heading">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>At a glance</p>
            <h2 id="comparison-heading">What lives in each plan</h2>
          </div>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th scope="col">What you get</th>
                  <th scope="col">GameMasterCraft</th>
                  <th scope="col">Studio</th>
                  <th scope="col">VCS</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Campaign workspace</th>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td>No</td>
                </tr>
                <tr>
                  <th scope="row">GameMasterCraft AI help</th>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td>No</td>
                </tr>
                <tr>
                  <th scope="row">VCS encounter room</th>
                  <td>No</td>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td><span className={styles.yes}>Yes</span></td>
                </tr>
                <tr>
                  <th scope="row">VCS paid GM tools</th>
                  <td>No</td>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td><span className={styles.yes}>Yes</span></td>
                </tr>
                <tr>
                  <th scope="row">GameMaster Assistant orchestration</th>
                  <td>No</td>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td>No</td>
                </tr>
                <tr>
                  <th scope="row">SmartPaste character import</th>
                  <td>No</td>
                  <td><span className={styles.yes}>Yes</span></td>
                  <td><span className={styles.yes}>Yes</span></td>
                </tr>
                <tr>
                  <th scope="row">Monthly price</th>
                  <td><strong>$10.00</strong><small>founding · $20.00 standard</small></td>
                  <td><strong>$15.00</strong><small>founding · $30.00 standard</small></td>
                  <td><strong>$10.00</strong><small>founding · $20.00 standard</small></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.faqSection} aria-labelledby="faq-heading">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>Questions before the session</p>
            <h2 id="faq-heading">The details, without the fog.</h2>
          </div>
          <div className={styles.faqList}>
            {faq.map((entry) => (
              <details key={entry.question}>
                <summary>{entry.question}</summary>
                <p>{entry.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
