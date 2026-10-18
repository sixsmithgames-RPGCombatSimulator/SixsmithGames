/**
 * Pure rules for the October 2026 GameMaster Studio first-month offer.
 *
 * Stripe and account lookups stay in the server companion. Keeping the date,
 * plan, and stacking rules pure makes the commercial promise easy to test.
 */

export const STUDIO_FIRST_MONTH_CAMPAIGN_ID = 'studio_first_month_2026_10';
export const STUDIO_FIRST_MONTH_START = '2026-10-18T00:00:00-04:00';
export const STUDIO_FIRST_MONTH_END_EXCLUSIVE = '2026-11-01T00:00:00-04:00';

export interface StudioFirstMonthOfferInput {
  planId: string;
  at: Date;
  hasPriorStudioSubscription: boolean;
  merchMonths?: number;
}

export interface StudioFirstMonthOfferDecision {
  campaignEligible: boolean;
  campaignMonths: number;
  merchMonths: number;
  totalFreeMonths: number;
}

/** Returns whether the campaign can be claimed at the supplied instant. */
export function isStudioFirstMonthOfferActive(at = new Date()): boolean {
  const timestamp = at.getTime();
  return timestamp >= Date.parse(STUDIO_FIRST_MONTH_START)
    && timestamp < Date.parse(STUDIO_FIRST_MONTH_END_EXCLUSIVE);
}

/**
 * Calculates the exact free-month total without trusting browser input.
 *
 * The campaign month is Studio-only and limited to customers with no previous
 * Studio subscription. Valid earned merchandise months follow it in sequence.
 */
export function decideStudioFirstMonthOffer(
  input: StudioFirstMonthOfferInput,
): StudioFirstMonthOfferDecision {
  const campaignEligible = input.planId === 'bundle'
    && isStudioFirstMonthOfferActive(input.at)
    && !input.hasPriorStudioSubscription;
  const merchMonths = campaignEligible
    && Number.isInteger(input.merchMonths)
    && (input.merchMonths ?? 0) > 0
      ? input.merchMonths ?? 0
      : 0;
  const campaignMonths = campaignEligible ? 1 : 0;

  return {
    campaignEligible,
    campaignMonths,
    merchMonths,
    totalFreeMonths: campaignMonths + merchMonths,
  };
}
