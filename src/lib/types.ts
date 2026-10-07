/**
 * Core type definitions for BiggyIndex v2.
 *
 * All item data uses minified keys to reduce JSON payload size (~40%).
 * See CLAUDE.md "Minified Item Keys" for the full reference.
 */

/** Variant option for an item */
export interface ItemVariant {
  /** Variant ID */
  vid?: string | number;
  /** Variant description (e.g., "3.5g", "1oz") */
  d: string;
  /** English variant description (for non-GB markets) */
  dEn?: string;
  /** Price in USD */
  usd: number;
  /*
   * Crawler-stamped parse results, produced by a 1:1 port of lib/variants.ts.
   * When present, parseVariant() uses them and skips the regex parse.
   */
  /** Grams — weight-bearing variants (qty=g, unit='g' implied) */
  g?: number;
  /** Quantity — non-weight variants */
  q?: number;
  /** Canonical unit tag — non-weight variants ('ml', 'mg', 'cart', …) */
  u?: string;
  /** Strain/flavour residual */
  st?: string;
  /** Seller-format label when it differs from canonical (e.g. "1oz") */
  ol?: string;
  /** Parked out of stock — `usd` is a placeholder, not a real price */
  so?: 1;
}

/** Aggregated review statistics */
export interface ItemReviewStats {
  /** Average rating (1-10 scale on LittleBiggy) */
  avg?: number | null;
  /** Average days to arrive */
  days?: number | null;
  /** Total review count */
  cnt?: number | null;
}

/** Shipping cost summary */
export interface ItemShipping {
  /** Minimum shipping cost (USD) */
  min?: number | null;
  /** Maximum shipping cost (USD) */
  max?: number | null;
  /** 1 = free shipping available */
  free?: 1 | 0 | boolean | null;
}

/** v2 filterable attributes — per-category parsed attributes */
export type ItemAttributeValue =
  | string[]
  | string
  | number
  | boolean
  | null
  | undefined;

export interface ItemAttributes {
  /** Flower: effect (Indica, Sativa, Hybrid) */
  effect?: string[];
  /** Flower: grow type (Indoor, Outdoor, Greenhouse, Hydro) */
  grow?: string[];
  /** Shared: origin (UK, Cali/US, Spanish, Dutch, Moroccan, etc.) */
  origin?: string[];
  /** Hash: micron size (45u, 73u, 90u, 120u, etc.) */
  micron?: string[];
  /** Hash: filtration level (Single, Double, Triple, Full Melt) */
  filtration?: string[];
  /** Hash: texture (Soft, Hard, Crumbly, Sticky) */
  texture?: string[];
  /** Vapes: extract type (Distillate, Live Resin, Full Spectrum, CDT) */
  extract?: string[];
  /** Vapes/Concentrates: form (Disposable, Cart/Pod, Wax, Shatter, etc.) */
  form?: string[];
  /** Edibles: dietary (Vegan, Gluten-Free) */
  dietary?: string[];
  /** Edibles: per-piece mg strength */
  strength?: string[];
  /** Concentrates: process (BHO, Solventless, CO2, Pressed) */
  process?: string[];
  /** Catch-all for any additional parsed attributes */
  [key: string]: ItemAttributeValue;
}

/** Main item interface with minified keys */
export interface Item {
  /** Unique item ID */
  id: string | number;
  /** Reference number (for LittleBiggy URLs) */
  refNum?: string | number | null;
  /** Item name */
  n: string;
  /** English name (original, for non-GB markets when translated) */
  nEn?: string | null;
  /** Item description */
  d?: string | null;
  /** English description (original, for non-GB markets when translated) */
  dEn?: string | null;
  /** Primary image URL */
  i?: string | null;
  /** Additional image URLs */
  is?: string[] | null;
  /** Primary optimized image hash */
  ih?: string | null;
  /** Additional optimized image hashes, positionally matching `is` */
  ish?: Array<string | null> | null;
  /** Primary image is animated */
  ia?: 1 | 0 | boolean | null;
  /** Additional image animated flags, positionally matching `is` */
  isa?: Array<1 | 0 | boolean | null> | null;
  /** Seller ID */
  sid?: number | null;
  /** Seller name */
  sn?: string | null;
  /** Primary category */
  c?: string | null;
  /** Subcategories (v2: array) */
  sc?: string[] | null;
  /** Ships from country/region */
  sf?: string | null;
  /** Hotness score */
  h?: number | null;
  /** Minimum price (USD) */
  uMin?: number | null;
  /** Maximum price (USD) */
  uMax?: number | null;
  /** Variant options */
  v?: ItemVariant[] | null;
  /** Review statistics */
  rs?: ItemReviewStats | null;
  /** Shipping summary */
  sh?: ItemShipping | null;
  /** Endorsement count */
  ec?: number | null;
  /** Share/referral link */
  sl?: string | null;
  /** First seen timestamp (ISO) */
  fsa?: string | null;
  /** Last updated timestamp (ISO) */
  lua?: string | null;
  /** Last update reason */
  lur?: string | null;
  /** Image optimized in R2 (1 = yes) */
  io?: number;
  /**
   * Responsive card-variant widths (browse payload only, added by
   * /api/browse). Bitmask per image slot, index-parallel to
   * [primary, ...gallery] hashes, over CARD_VARIANT_WIDTHS. Omitted when the
   * item has no variants; animated slots are 0. Read back client-side by
   * `buildItemVariantWidthMap`.
   */
  vw?: number[];
  /** v2 filterable attributes */
  at?: ItemAttributes | null;
  /** Categorization confidence (0-1, rounded to 2dp) */
  cf?: number | null;
  /** Parked out of stock — every variant is a placeholder, so uMin/uMax are not real prices */
  so?: 1;
  /** Off-wall seller: 1 = unlisted (not on LB's items wall), 2 = flagged by LB */
  ow?: 1 | 2;
  /** Reason code for LB's warning banner (e.g. "fraud"), only when ow = 2 */
  owr?: string;
}

// ─── Price History ──────────────────────────────────────────────────

/** A single price snapshot in the item's price history */
export interface PriceSnapshot {
  /** ISO date of the change */
  d: string;
  /** uMin at this point */
  min: number;
  /** uMax at this point */
  max: number;
}

// ─── Merged Detail Blob ─────────────────────────────────────────────

/**
 * The per-market item-detail blob from R2 — a flat, self-contained item, so
 * the overlay renders from it alone without indexed_items.json in the store.
 *
 * Built by the crawler's merge-detail stage from the core blob, the shipping
 * blob and index-meta (price history).
 */
export interface MergedDetailBlob extends Item {
  /** Full item reviews from the crawler */
  reviews?: unknown[];
  /** Detailed shipping options (translated for non-GB) */
  shOpts?: { label: string; cost: number }[];
  /** English shipping options (fallback for non-GB) */
  shOptsEn?: { label: string; cost: number }[];
  /** Price history snapshots (newest-last, max 20) */
  ph?: PriceSnapshot[];
  /** Source hash for change detection */
  _hash?: string;
  /** When this detail blob was built */
  _builtAt?: string;
}

/** Sort options — base keys only; direction is handled by SortDir */
export type SortKey =
  | "hottest"
  | "newest"
  | "updated"
  | "price"
  | "ppg"
  | "shuffle";

export type SortDir = "asc" | "desc";

/** Seller summary (from sellers.json per market) */
export interface Seller {
  id: number;
  name: string;
  url: string;
  online: string | null;
  itemsCount: number;
  averageRating: number | null;
  averageDaysToArrive: number | null;
  numberOfReviews: number;
  /** Seller avatar/logo URL — enriched from leaderboard data */
  imageUrl?: string | null;
  /** Accepted community endorsements from BiggyIndex users */
  communityEndorsements?: number | null;
  /** Accepted community reports from BiggyIndex users */
  communityReportCount?: number | null;
  /** Present only when the quiet threshold is met (lib/seller-activity.ts) */
  quiet?: SellerQuiet;
  /** Off-wall seller: 1 = unlisted (not on LB's items wall), 2 = flagged by LB */
  ow?: 1 | 2;
  /** Reason code for LB's warning banner (e.g. "fraud"), only when ow = 2 */
  owr?: string;
}

export interface SellerQuiet {
  reviewDays: number;
  listingDays: number;
}

export interface SellerNegativeReviews {
  negative: number;
  total: number;
}

/** Seller review entry from shared/sellers/{id}.json. */
export interface SellerReview {
  id: number;
  created: number;
  rating: number;
  daysToArrive: number | null;
  /** Review body parts. `text` segments carry `value`; `image` segments
      carry the photo URL in `url` (legacy payloads used `value`). */
  segments: { type: string; value?: string; url?: string }[];
  item: { refNum: string; name: string; id: number; imageUrl?: string };
  itemImage?: string;
}

/** Per-locale seller manifesto translations. */
export interface SellerTranslations {
  sourceHash?: string;
  updatedAt?: string;
  locales?: Record<string, { manifesto?: string }>;
}

export interface SellerCommunityReport {
  id: string;
  reason: string;
  votes: number;
  createdAt?: string;
  acceptedAt?: string;
}

export interface SellerCommunityFeedback {
  endorseCount?: number | null;
  reportCount?: number | null;
  reports?: SellerCommunityReport[] | null;
  /** Accepted endorsements that came with a comment (same shape as reports). */
  endorsements?: SellerCommunityReport[] | null;
  updatedAt?: string | null;
}

/** Full seller detail blob from shared/sellers/{id}.json. */
export interface SellerDetail {
  sellerId: string;
  sellerName: string;
  sellerUrl: string | null;
  imageUrl: string | null;
  sellerImageUrl: string | null;
  online: string | null;
  sellerOnline: string | null;
  sellerJoined: string | null;
  manifesto: string | null;
  share: string | null;
  overview: {
    itemsCount?: number;
    numberOfReviews?: number;
    averageDaysToArrive?: number;
  } | null;
  reviews: SellerReview[];
  reviewsMeta: { fetched: number; updatedAt?: string } | null;
  translations?: SellerTranslations;
  communityFeedback?: SellerCommunityFeedback | null;
}

/** Market definition */
export interface Market {
  code: string;
  name: string;
  currency: string;
  currencySymbol: string;
  locale: string;
  flag: string;
}

// ─── Home Feed types ────────────────────────────────────────────────

/** Pre-shaped review card from home-feed.json */
export interface HomeFeedReview {
  /** LittleBiggy review id. Optional: older home-feed blobs omit it. */
  id?: number | null;
  sellerId: string;
  sellerName: string | null;
  sellerAvatar?: string;
  itemName?: string;
  refNum?: string;
  itemImage?: string;
  rating: number;
  text?: string;
  daysToArrive?: number;
  createdAt: string;
  images?: string[];
}

/** Review aggregate stats */
export interface HomeFeedReviewStats {
  thisWeek: number;
  avgRating: number;
  avgDeliveryDays: number;
  perDay: number;
  total: number;
}

/** Leaderboard seller entry */
export interface HomeFeedLeaderboardEntry {
  sellerId: string;
  sellerName: string;
  imageUrl?: string;
  score: number;
  positiveCount: number;
  negativeCount: number;
  totalReviews: number;
  lastReviewAt?: string;
  joined?: string;
  ow?: 1 | 2;
}

/** Lightweight item card for What's New section */
export interface HomeFeedItemCard {
  id: string | number;
  refNum?: string | number;
  n: string;
  i?: string | null;
  is?: string[] | null;
  io?: number;
  c?: string | null;
  sc?: string[] | null;
  sid?: number | null;
  sn?: string | null;
  /** Seller image URL (baked in by home-feed builder so avatars work without hydrating sellersMap) */
  si?: string | null;
  sf?: string | null;
  uMin?: number | null;
  uMax?: number | null;
  rs?: {
    avg?: number | null;
    days?: number | null;
    cnt?: number | null;
  } | null;
  h?: number | null;
  fsa?: string | null;
  lua?: string | null;
  /** Parked out of stock — uMin/uMax are placeholders, not real prices */
  so?: 1;
  ow?: 1 | 2;
}

/** Last index run for the market and the new listings it found */
export interface HomeFeedScan {
  at: string;
  newCount?: number | null;
}

export type HomeEventKind = "new" | "drop" | "restock";

/** Ticker event (newest first, max 12) */
export interface HomeFeedEvent {
  k: HomeEventKind;
  ref: string;
  id: string | number;
  n: string;
  sid?: number | null;
  sn?: string | null;
  c?: string | null;
  /** Current uMin (USD) */
  u?: number | null;
  /** Previous uMin (USD), drops only */
  was?: number | null;
  at: string;
  ih?: string | null;
}

/** Tab card: a home card plus the event timestamp (and previous price for drops) */
export interface HomeFeedTabItem extends HomeFeedItemCard {
  at?: string | null;
  was?: number | null;
  /** Crawler change reasons, e.g. "Description changed, -1 variants" (updated tab) */
  lur?: string | null;
  rl?: string | null;
}

export interface HomeFeedTabs {
  new: HomeFeedTabItem[];
  drops: HomeFeedTabItem[];
  updated?: HomeFeedTabItem[];
}

/** The complete home-feed.json blob */
export interface HomeFeed {
  hero: {
    totalItems: number;
    totalSellers: number;
    categoryCounts: { name: string; count: number }[];
  };
  whatsNew: {
    newest: HomeFeedItemCard[];
    updated: HomeFeedItemCard[];
  };
  sellers: {
    top: HomeFeedLeaderboardEntry[];
    bottom: HomeFeedLeaderboardEntry[];
    recentlyJoined: HomeFeedLeaderboardEntry[];
  };
  reviews: {
    list: HomeFeedReview[];
    stats: HomeFeedReviewStats;
  };
  builtAt: string;
  /** Optional until the crawler writes them; consumers must tolerate absence */
  scan?: HomeFeedScan | null;
  events?: HomeFeedEvent[] | null;
  tabs?: Partial<HomeFeedTabs> | null;
}

// ─── Home search index (markets/{m}/search-index.json) ──────────────

export interface SearchIndexItem {
  r: string;
  n: string;
  s: string;
  sid: number;
  c: string;
  sc?: string[];
  st?: string[];
  a?: string[];
  /** uMin (USD); the sold-out placeholder when `so` is set */
  u?: number | null;
  ih?: string | null;
  so?: 1;
}

export interface SearchIndexSeller {
  id: number;
  n: string;
  cnt: number;
  /** Image hash or source URL */
  img?: string | null;
}

export interface SearchIndexCategory {
  n: string;
  cnt: number;
}

export interface SearchIndex {
  builtAt: string;
  i: SearchIndexItem[];
  s: SearchIndexSeller[];
  c: SearchIndexCategory[];
}
