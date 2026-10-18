import fs from 'node:fs';
import path from 'node:path';

import {
  decideStudioFirstMonthOffer,
  isStudioFirstMonthOfferActive,
} from '../../lib/studioFirstMonthOffer';

describe('GameMaster Studio first-month offer', () => {
  it('opens and closes at the approved Eastern-time boundaries', () => {
    expect(isStudioFirstMonthOfferActive(new Date('2026-10-17T23:59:59-04:00'))).toBe(false);
    expect(isStudioFirstMonthOfferActive(new Date('2026-10-18T00:00:00-04:00'))).toBe(true);
    expect(isStudioFirstMonthOfferActive(new Date('2026-10-31T23:59:59-04:00'))).toBe(true);
    expect(isStudioFirstMonthOfferActive(new Date('2026-11-01T00:00:00-04:00'))).toBe(false);
  });

  it('limits the campaign month to new Studio subscriptions', () => {
    const at = new Date('2026-10-20T12:00:00-04:00');

    expect(decideStudioFirstMonthOffer({
      planId: 'bundle',
      at,
      hasPriorStudioSubscription: false,
    })).toMatchObject({ campaignEligible: true, totalFreeMonths: 1 });
    expect(decideStudioFirstMonthOffer({
      planId: 'bundle',
      at,
      hasPriorStudioSubscription: true,
    })).toMatchObject({ campaignEligible: false, totalFreeMonths: 0 });
    expect(decideStudioFirstMonthOffer({
      planId: 'ai-features',
      at,
      hasPriorStudioSubscription: false,
    })).toMatchObject({ campaignEligible: false, totalFreeMonths: 0 });
  });

  it('adds every earned merchandise month after the campaign month', () => {
    expect(decideStudioFirstMonthOffer({
      planId: 'bundle',
      at: new Date('2026-10-20T12:00:00-04:00'),
      hasPriorStudioSubscription: false,
      merchMonths: 6,
    })).toEqual({
      campaignEligible: true,
      campaignMonths: 1,
      merchMonths: 6,
      totalFreeMonths: 7,
    });
  });

  it('keeps eligibility, stacking, and abandoned-checkout recovery on the server', () => {
    const readProjectFile = (relativePath: string) =>
      fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');
    const checkoutSource = readProjectFile('app/api/checkout/route.ts');
    const offerServerSource = readProjectFile('lib/studioFirstMonthOffer.server.ts');
    const merchBonusSource = readProjectFile('lib/merchBonus.server.ts');
    const webhookSource = readProjectFile('app/api/webhook/stripe/route.ts');

    expect(checkoutSource).toContain('hasPriorStudioSubscription');
    expect(checkoutSource).toContain("payment_method_collection: 'always'");
    expect(checkoutSource).toContain('reserveMerchBonusForStackedCheckout');
    expect(checkoutSource).not.toContain('allow_promotion_codes');
    expect(offerServerSource).toContain("status: 'all'");
    expect(offerServerSource).toContain('max_redemptions: 1');
    expect(offerServerSource).toContain('claimant_sha256');
    expect(offerServerSource).toContain('applies_to: { products: [productId] }');
    expect(merchBonusSource).toContain("claim_status: 'reserved'");
    expect(webhookSource).toContain("case 'checkout.session.expired'");
    expect(webhookSource).toContain('releaseStackedMerchBonusReservation');
  });
});
