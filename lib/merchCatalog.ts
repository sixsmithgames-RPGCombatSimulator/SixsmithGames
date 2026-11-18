/**
 * Human-readable merchandise catalog.
 *
 * Product names and design copy live here so the public page, analytics, tests,
 * and any future fulfillment work all refer to the same items. Fourthwall is
 * the live merchandise checkout and remains the final authority for prices,
 * variants, shipping, tax, and payment.
 */

/** The small set of visual treatments used by the storefront mockups. */
export type MerchArtworkKind =
  | 'tee'
  | 'hoodie'
  | 'zip-hoodie'
  | 'mug'
  | 'journal'
  | 'stickers'
  | 'blanket'
  | 'desk-mat';

/** A broad shop section written in language any tabletop player will know. */
export type MerchCategory = 'Wearables' | 'At the table' | 'Campaign desk' | 'Game room';

/**
 * One customer choice for a product.
 *
 * The environment-variable name is stored instead of a Stripe Price ID so no
 * unsupported or made-up price can be committed to source control.
 */
export interface MerchVariantDefinition {
  id: string;
  label: string;
  priceEnvironmentVariable: string;
}

/**
 * Stable product copy and design notes shared across the entire shop.
 *
 * Planned choices are deliberately labeled as planned on the page until a
 * supplier, price, and fulfillment owner have confirmed them.
 */
export interface MerchProductDefinition {
  slug: string;
  name: string;
  /** Customer-facing title when an artwork name is reserved for the hosted shop. */
  displayName?: string;
  /** Descriptive search title for designs that share the same visible title. */
  schemaName?: string;
  category: MerchCategory;
  artwork: MerchArtworkKind;
  badge: string;
  tableLine: string;
  description: string;
  design: string;
  plannedChoices: string[];
  accent: string;
  /** One owner-reviewed product photograph shown on the Sixsmith Games site. */
  imageUrl?: string;
  /** Literal description of that photograph for people using assistive technology. */
  imageAlt?: string;
  /** Identifies the printed side pictured on a product card. */
  imageViewLabel?: string;
  /** The public Fourthwall page where the customer chooses and buys the item. */
  shopUrl?: string;
  /** Product-specific purchase wording; similar garments must remain distinguishable. */
  shopCta: string;
  /** Distinguishes links that share the same visible wording. */
  shopAriaLabel?: string;
  /**
   * A marketing-page price copied from the verified live Fourthwall listing.
   *
   * Fourthwall remains the charge authority. This label must be updated if the
   * live listing changes, and the customer sees the final amount in checkout.
   */
  shopPrice?: string;
  /** GameMaster Studio months earned by one paid unit of this product. */
  freeStudioMonths: number;
  variants: MerchVariantDefinition[];
}

const APPAREL_SIZES = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'] as const;
const FULL_ZIP_HOODIE_SIZES = ['S', 'M', 'L', 'XL', '2XL'] as const;

/** Approved earned-month value for every live Fourthwall merchandise slug. */
export const MERCH_BONUS_MONTHS_BY_SLUG: Readonly<Record<string, number>> = {
  'signal-six-heavyweight-black-t-shirt': 2,
  'respawn-garden-heavyweight-black-t-shirt': 2,
  'last-save-point-heavyweight-black-t-shirt': 2,
  'fallen-titan-camp-throw-blanket': 2,
  'master-your-stories-hoodie': 2,
  'master-your-stories-full-zip-hoodie': 4,
  'gateway-wyrm-desk-mat': 2,
};

/**
 * Builds the repeated apparel choices while preserving distinct Stripe setup
 * names for each garment. A size must map to its own configured one-time price
 * before that choice can enter a cart.
 */
function buildApparelVariants(
  productEnvironmentPrefix: string,
  sizes: readonly string[] = APPAREL_SIZES,
): MerchVariantDefinition[] {
  return sizes.map((size) => ({
    id: size.toLowerCase(),
    label: size,
    priceEnvironmentVariable: `MERCH_PRICE_${productEnvironmentPrefix}_${size}`,
  }));
}

/**
 * The approved Sixsmith Games launch collection.
 *
 * Only products that have approved artwork, a public Fourthwall listing, and a
 * verified checkout path belong in this array. Unapproved concepts remain in
 * the artwork manifest and never appear beside products a customer can buy.
 */
export const MERCH_PRODUCTS: MerchProductDefinition[] = [
  {
    slug: 'signal-six-heavyweight-black-t-shirt',
    name: 'Signal Six Heavyweight Black T-Shirt',
    displayName: 'Heavyweight Black T-Shirt',
    schemaName: 'Heavyweight black T-shirt with cosmic explorer back print',
    category: 'Wearables',
    artwork: 'tee',
    badge: 'Cosmic back print',
    tableLine: 'An explorer beneath a fractured blue world traced in gold.',
    description:
      'A lone explorer faces a fractured blue world traced in gold light. The artwork is printed across the back of a black Comfort Colors 1717 heavyweight tee.',
    design:
      'A large back graphic on a black Comfort Colors 1717 heavyweight garment-dyed tee.',
    plannedChoices: [
      '100% ring-spun cotton',
      'Heavyweight 6.1 oz fabric with a relaxed fit',
      'Large artwork on the back; front is plain black',
      'Sizes S through 4XL',
    ],
    accent: '#d1a24e',
    imageUrl: '/images/merch/cosmic-explorer-back-flat-lay.png',
    imageAlt:
      'Back view of a black heavyweight T-shirt printed with an explorer facing a fractured blue world traced in gold light',
    imageViewLabel: 'Back view · Front is plain',
    shopUrl:
      'https://sixsmith-games-shop.fourthwall.com/products/signal-six-heavyweight-black-t-shirt',
    shopCta: 'View this shirt',
    shopAriaLabel: 'View the cosmic explorer back-print shirt',
    shopPrice: '$34.00',
    freeStudioMonths: 2,
    variants: [],
  },
  {
    slug: 'respawn-garden-heavyweight-black-t-shirt',
    name: 'Respawn Garden Heavyweight Black T-Shirt',
    displayName: 'Heavyweight Black T-Shirt',
    schemaName: 'Heavyweight black T-shirt with overgrown guardian back print',
    category: 'Wearables',
    artwork: 'tee',
    badge: 'Reclaimed-world back print',
    tableLine: 'Ancient armor reclaimed by flowers, moss, and blue bioluminescent life.',
    description:
      'Flowers, moss, and blue bioluminescent life reclaim ancient armor. The artwork is printed across the back of a black Comfort Colors 1717 heavyweight tee.',
    design:
      'A large back graphic with a discreet Sixsmith Games mark on a black Comfort Colors 1717 heavyweight garment-dyed tee.',
    plannedChoices: [
      '100% ring-spun cotton',
      'Heavyweight 6.1 oz fabric with a relaxed fit',
      'Large artwork on the back; front is plain black',
      'Sizes S through 4XL',
    ],
    accent: '#86a85d',
    imageUrl: '/images/merch/overgrown-guardian-back-flat-lay.png',
    imageAlt:
      'Back view of a black heavyweight T-shirt printed with ancient armor reclaimed by flowers, moss, and blue bioluminescent life',
    imageViewLabel: 'Back view · Front is plain',
    shopUrl:
      'https://sixsmith-games-shop.fourthwall.com/products/respawn-garden-heavyweight-black-t-shirt',
    shopCta: 'View this shirt',
    shopAriaLabel: 'View the overgrown guardian back-print shirt',
    shopPrice: '$34.00',
    freeStudioMonths: 2,
    variants: [],
  },
  {
    slug: 'last-save-point-heavyweight-black-t-shirt',
    name: 'Last Save Point Heavyweight Black T-Shirt',
    displayName: 'Heavyweight Black T-Shirt',
    schemaName: 'Heavyweight black T-shirt with ruined shrine front print',
    category: 'Wearables',
    artwork: 'tee',
    badge: 'Dark-fantasy front print',
    tableLine: 'A glowing blue shrine in rain-soaked ruins below a distant fortress.',
    description:
      'A blue shrine glows in rain-soaked ruins below a distant fortress. The artwork is printed on the front of a black Comfort Colors 1717 heavyweight tee.',
    design:
      'A large dark-fantasy front graphic with a discreet Sixsmith Games mark on a black Comfort Colors 1717 heavyweight garment-dyed tee.',
    plannedChoices: [
      '100% ring-spun cotton',
      'Heavyweight 6.1 oz fabric with a relaxed fit',
      'Large artwork on the front; back is plain black',
      'Sizes S through 4XL',
    ],
    accent: '#4f8eb5',
    imageUrl: '/images/merch/ruined-shrine-front-flat-lay.png',
    imageAlt:
      'Front view of a black heavyweight T-shirt printed with a glowing blue shrine in rain-soaked fortress ruins',
    imageViewLabel: 'Front view · Back is plain',
    shopUrl:
      'https://sixsmith-games-shop.fourthwall.com/products/last-save-point-heavyweight-black-t-shirt',
    shopCta: 'View this shirt',
    shopAriaLabel: 'View the ruined shrine front-print shirt',
    shopPrice: '$34.00',
    freeStudioMonths: 2,
    variants: [],
  },
  {
    slug: 'fallen-titan-camp-throw-blanket',
    name: 'Fallen Titan Camp Throw Blanket',
    displayName: 'Throw Blanket',
    schemaName: 'Dark fantasy art throw blanket with fallen colossus scene',
    category: 'Game room',
    artwork: 'blanket',
    badge: 'Camp beneath a legend',
    tableLine: 'Firelight, ruins, and one impossible landmark for the game room.',
    description:
      'Firelight illuminates an encampment beneath a fallen titan. The scene is printed edge to edge on a soft throw with a white reverse.',
    design:
      'The scene is printed edge to edge on one side of a soft silk-touch throw, with the Sixsmith Games logo in the lower-right corner and a clean white reverse.',
    plannedChoices: [
      '100% polyester, soft silk-touch fabric',
      'Sizes 30 × 40, 50 × 60, and 60 × 80 inches',
      'One-sided print, white reverse, and machine washable',
    ],
    accent: '#c18a46',
    imageUrl: '/images/merch/fallen-titan-blanket-chair-branded.png',
    imageAlt:
      'Printed side of a throw blanket showing adventurers beneath a colossal stone face and the Sixsmith Games logo in the lower-right corner',
    imageViewLabel: 'Printed side · Reverse is white',
    shopUrl:
      'https://sixsmith-games-shop.fourthwall.com/products/fallen-titan-camp-throw-blanket',
    shopCta: 'View the blanket',
    shopAriaLabel: 'View the dark fantasy art throw blanket',
    shopPrice: 'From $39.00',
    freeStudioMonths: 2,
    variants: [],
  },
  {
    slug: 'master-your-stories-hoodie',
    name: 'Master Your Stories Hoodie',
    category: 'Wearables',
    artwork: 'hoodie',
    badge: 'For late sessions',
    tableLine: 'For cold convention halls, late night sessions, or when the monsters feel too real.',
    description:
      'A black, regular-fit GameMaster Studio hoodie for the Game Master who keeps the table moving.',
    design:
      'The back carries MASTER YOUR STORIES, the GameMaster Studio name, the full-color Sixsmith Games crest, SIXSMITHGAMES.COM, and a scannable website QR. The front is intentionally clean.',
    plannedChoices: [
      'Black, regular-fit unisex hoodie',
      'Midweight 50/50 pre-shrunk cotton-polyester fleece',
      'Sizes S through 5XL',
    ],
    accent: '#a45535',
    imageUrl:
      'https://res.cloudinary.com/dxz6khmew/image/upload/e_trim:10/f_auto,q_auto,w_1400/v1789867900/sixsmith-games/merch/master-your-stories-hoodie-back-black-fourthwall.jpg',
    imageAlt:
      'Back of the black Master Your Stories pullover hoodie with mixed-case fantasy lettering, the Sixsmith Games crest, website, and QR code',
    shopUrl:
      'https://sixsmith-games-shop.fourthwall.com/products/master-your-stories-hoodie',
    shopCta: 'Shop the hoodie',
    shopPrice: '$44.00',
    freeStudioMonths: 2,
    variants: buildApparelVariants('MASTER_YOUR_STORIES_HOODIE'),
  },
  {
    slug: 'master-your-stories-full-zip-hoodie',
    name: 'Master Your Stories Zippered Hoodie',
    category: 'Wearables',
    artwork: 'zip-hoodie',
    badge: 'Zip it your way',
    tableLine: 'Wear it open behind the screen or zip up when the game room gets cold.',
    description:
      'A black, regular-fit fleece zippered hoodie with the Sixsmith Games crest in front and the full Master Your Stories design across the back.',
    design:
      'The back carries MASTER YOUR STORIES, GameMaster Studio, the full-color Sixsmith Games crest, SIXSMITHGAMES.COM, and the website QR code.',
    plannedChoices: [
      'Black, regular-fit unisex zippered hoodie',
      'Midweight 80/20 cotton-polyester blend fleece',
      'Sizes S through 2XL',
    ],
    accent: '#446f9f',
    imageUrl:
      'https://res.cloudinary.com/dxz6khmew/image/upload/e_trim:10/f_auto,q_auto,w_1400/v1789867902/sixsmith-games/merch/master-your-stories-full-zip-hoodie-back-fourthwall.jpg',
    imageAlt:
      'Back of the black Master Your Stories zippered hoodie with mixed-case fantasy lettering, the Sixsmith Games crest, website, and QR code',
    shopUrl:
      'https://sixsmith-games-shop.fourthwall.com/products/master-your-stories-full-zip-hoodie',
    shopCta: 'Shop the zippered hoodie',
    shopPrice: 'From $60.00',
    freeStudioMonths: 4,
    variants: buildApparelVariants(
      'MASTER_YOUR_STORIES_FULL_ZIP_HOODIE',
      FULL_ZIP_HOODIE_SIZES,
    ),
  },
  {
    slug: 'gateway-wyrm-desk-mat',
    name: 'Gateway Wyrm Desk Mat',
    category: 'At the table',
    artwork: 'desk-mat',
    badge: 'For crowded tables',
    tableLine: 'Set the scene before initiative is even rolled.',
    description:
      'A limbless stone wyrm coils around a blue-lit dungeon gateway while four adventurers stand at the threshold.',
    design:
      'A full-edge fantasy panorama with room for dice, maps, notes, a keyboard, and the usual table chaos.',
    plannedChoices: [
      '31.5 × 15.5 inches',
      '3 mm neoprene',
      'Anti-slip backing',
      'Spot clean and air dry',
    ],
    accent: '#b7853f',
    imageUrl:
      'https://res.cloudinary.com/dxz6khmew/image/upload/e_trim:10/f_auto,q_auto,w_1400/v1785444314/sixsmith-games/merch/gateway-wyrm-desk-mat-dungeon-portal-fourthwall.jpg',
    imageAlt:
      'Gateway Wyrm Desk Mat with adventurers facing a blue-lit dungeon portal',
    shopUrl:
      'https://sixsmith-games-shop.fourthwall.com/products/gateway-wyrm-desk-mat',
    shopCta: 'Shop the desk mat',
    shopPrice: '$34.00',
    freeStudioMonths: 2,
    variants: [
      {
        id: 'standard',
        label: 'Standard',
        priceEnvironmentVariable: 'MERCH_PRICE_GATEWAY_WYRM_DESK_MAT',
      },
    ],
  },
];

/** Finds a product by the stable slug used in links, analytics, and checkout. */
export function getMerchProduct(slug: string): MerchProductDefinition | undefined {
  return MERCH_PRODUCTS.find((product) => product.slug === slug);
}

/**
 * Totals the Studio time earned by a paid merchandise order.
 *
 * Unknown or non-positive quantities earn nothing. This lets the signed
 * Fourthwall webhook reject altered or future product data without inventing a
 * benefit for an item that Mike has not approved.
 */
export function calculateFreeStudioMonths(
  offers: Array<{ slug: string; quantity: number }>,
): number {
  return offers.reduce((total, offer) => {
    if (!Number.isInteger(offer.quantity) || offer.quantity <= 0) return total;

    return total
      + (MERCH_BONUS_MONTHS_BY_SLUG[offer.slug] ?? 0) * offer.quantity;
  }, 0);
}
