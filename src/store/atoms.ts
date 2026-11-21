"use client";

/**
 * Jotai atoms for BiggyIndex v2.
 *
 * Conventions:
 * - All atoms suffixed with `Atom`
 * - atomWithStorage for persisted preferences
 * - Derived read-only atoms for filtered/sorted views
 */

import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import type { SetStateAction } from "react";
import {
  buildBrowseResults,
  buildBrowseSnapshot,
  EMPTY_SELLER_SELECTION,
  type SellerSelection,
} from "@/lib/browse/filter-engine";
import { buildItemIndex, isSoldOut } from "@/lib/browse/item-index";
import { FALLBACK_USD_RATES } from "@/lib/market/rates";
import { isOffWall, isOffWallShown, type OffWallKind } from "@/lib/off-wall";
import type { OutboundEvent } from "@/lib/tracking/outbound";
import type {
  HomeFeedReview,
  Item,
  Seller,
  SortDir,
  SortKey,
} from "@/lib/types";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_KEY,
  isSortKey,
} from "@/lib/urlFilters";

export { bucketGrams } from "@/lib/browse/item-index";

// ─── Photo review modal payload ─────────────────────────────────

/**
 * Payload for the home-page photo review modal — the home-feed review shape,
 * since that is the data source (seller/item context, text, full-size images).
 */
export type PhotoReviewModalPayload = HomeFeedReview;

// ─── Core data ──────────────────────────────────────────────────

const itemsBaseAtom = atom<Item[]>([]);
export const itemsAtom = atom<Item[]>((get) => get(itemsBaseAtom));
export const itemIndexAtom = atom((get) => buildItemIndex(get(itemsAtom)));

/** Normalize `at` values: ensure every attribute is an array of title-cased strings */
function normalizeAttributes(item: Item): Item {
  if (!item.at) return item;
  const normalized: Record<string, string[]> = {};
  for (const [key, val] of Object.entries(item.at)) {
    if (val == null) continue;
    if (Array.isArray(val)) {
      normalized[key] = val.map(titleCase);
    } else if (typeof val === "string") {
      normalized[key] = [titleCase(val)];
    } else if (typeof val === "boolean") {
      if (val) normalized[key] = ["Yes"];
    } else if (typeof val === "number") {
      normalized[key] = [String(val)];
    }
  }
  return { ...item, at: normalized };
}

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export const setItemsAtom = atom<null, [Item[]], void>(
  null,
  (_get, set, items) => {
    set(itemsBaseAtom, items.map(normalizeAttributes));
  },
);

// ─── Sellers ────────────────────────────────────────────────────

const sellersBaseAtom = atom<Seller[]>([]);
export const sellersAtom = atom<Seller[]>((get) => get(sellersBaseAtom));

export const setSellersAtom = atom<null, [Seller[]], void>(
  null,
  (_get, set, sellers) => {
    set(sellersBaseAtom, sellers);
  },
);

/** O(1) seller lookup by numeric ID (as string) */
export const sellersMapAtom = atom<Map<string, Seller>>((get) => {
  const sellers = get(sellersAtom);
  const map = new Map<string, Seller>();
  for (const s of sellers) map.set(String(s.id), s);
  return map;
});

export const isLoadingAtom = atom<boolean>(true);

/** True once URL params have been applied to filter atoms. Write-only: UrlSync
 *  stamps it, nothing reads it — safe to delete along with its writer. */
export const urlSyncDoneAtom = atom<boolean>(false);

/** True once DataLoader has mounted on the current page. Write-only: DataLoader
 *  stamps it, nothing reads it — safe to delete along with its writer. */
export const dataLoaderActiveAtom = atom<boolean>(false);

// ─── Theme ──────────────────────────────────────────────────────

const readStorageOnClientInit = { getOnInit: true } as const;

/** Dark mode toggle — persisted via atomWithStorage */
export const darkModeAtom = atomWithStorage<boolean>(
  "darkMode",
  false,
  undefined,
  readStorageOnClientInit,
);

// ─── Settings ───────────────────────────────────────────────────

export const settingsModalOpenAtom = atom<boolean>(false);

export interface LbGuidePendingLink {
  url: string;
  event: Omit<OutboundEvent, "ts">;
}

export const lbGuideSeenAtom = atomWithStorage<boolean>(
  "lbGuideSeen",
  false,
  undefined,
  readStorageOnClientInit,
);
export const lbGuideModalOpenAtom = atom<boolean>(false);
export const lbGuidePendingLinkAtom = atom<LbGuidePendingLink | null>(null);

/** Mobile menu open state */
export const mobileMenuOpenAtom = atom<boolean>(false);

/** Currently open seller modal — null = closed, string = seller ID */
export const sellerModalIdAtom = atom<string | null>(null);

/** Currently expanded item refNum — null = closed, string = refNum */
export const expandedRefNumAtom = atom<string | null>(null);

/** When opening an item overlay, jump to and highlight this review id if it
    exists in the item's reviews list. Transient (not URL-synced). Consumers
    should clear it once the jump has been performed. */
export const focusReviewIdAtom = atom<number | null>(null);

/** Photo review modal — null = closed, else the photo review being viewed. */
export const photoReviewModalAtom = atom<PhotoReviewModalPayload | null>(null);

export const highResImagesAtom = atomWithStorage<boolean>(
  "highResImages",
  false,
);

/** Force display of English originals (item name, description, shipping, variants)
 *  instead of the translated text. Only relevant on non-GB markets. */
export const forceEnglishAtom = atomWithStorage<boolean>("forceEnglish", false);

/** Pause animated GIFs — show static first frame instead */
export const pauseGifsAtom = atomWithStorage<boolean>("pauseGifs", false);

/** Thumbnail aspect ratio for item cards */
export type ThumbnailAspect = "square" | "4:3" | "3:2";
export const thumbnailAspectAtom = atomWithStorage<ThumbnailAspect>(
  "thumbnailAspect",
  "square",
);

/** Item card density: 'comfortable' (default spacing) or 'compact' (shorter
 *  image, 1-line description, tighter paddings). Compact scales the user's
 *  thumbnailAspect choice down rather than overriding it. */
export type ViewMode = "comfortable" | "compact";
export const viewModeAtom = atomWithStorage<ViewMode>(
  "viewMode",
  "comfortable",
);

/** Mobile-only grid density: number of item cards per row below the `sm`
 *  (640px) breakpoint. `1` is the rich full-width card (default); `2` renders
 *  two condensed cards per row. Affects ONLY grid view on mobile — desktop
 *  column counts and list view are untouched (see item-card.css, the rule is
 *  scoped inside `@media (max-width: 639px)` on `.item-list-grid`). */
export type MobileGridCols = 1 | 2;
// No getOnInit (matches viewLayoutAtom/viewModeAtom): this value is serialized
// into SSR markup (the seed grid's data-mobile-cols), so the first client render
// must equal the server default or React can revert it on hydration mismatch.
// SeedParamsScript covers the gap — it detects a persisted non-default pre-paint
// and swaps the seed grid for skeletons (html.bi-seed-hide + html.bi-cols-2), so
// real cards are never seen reflowing.
export const mobileGridColsAtom = atomWithStorage<MobileGridCols>(
  "mobileGridCols",
  1,
);

/** Accent color swatch — 'green' is default, others are easter-egg options.
 *  Applied post-hydration by AccentSync (SettingsSync.tsx) AND pre-paint by the
 *  boot script in app/[locale]/layout.tsx (named accents → data-accent
 *  attribute, 'custom' → inline CSS vars via lib/accent.ts). Storage keys and
 *  the '#6366f1' custom default are duplicated in that script — keep in sync,
 *  or returning users get an accent flash at hydration.
 *
 *  getOnInit is REQUIRED on both atoms. Without it the first client render holds
 *  the defaults, so AccentSync's effect fires with those and wipes the boot
 *  script's pre-paint stamp for one painted frame before jotai swaps in the
 *  stored value — the accent flash. With it, the effect's first run rewrites the
 *  identical attribute/vars and hydration is a visual no-op. Safe here only
 *  because nothing accent-driven is in SSR markup: data-accent and the inline
 *  vars live on <html>, outside React's render output (contrast
 *  mobileGridColsAtom above, whose value IS serialized into SSR markup).
 *  Safe only while no component reading these atoms emits markup during
 *  hydration — AccentSync returns null, and SettingsModal returns null while
 *  closed. */
export type AccentColor =
  | "green"
  | "blue"
  | "purple"
  | "amber"
  | "rose"
  | "custom";
export const accentColorAtom = atomWithStorage<AccentColor>(
  "accentColor",
  "green",
  undefined,
  readStorageOnClientInit,
);
export const customAccentHexAtom = atomWithStorage<string>(
  "customAccentHex",
  "#6366f1",
  undefined,
  readStorageOnClientInit,
);

// ─── Filters ────────────────────────────────────────────────────

export const searchQueryAtom = atom<string>("");
export const deferredSearchQueryAtom = atom<string>("");
export const categoryAtom = atom<string>("All");
export const subcategoryAtom = atom<string[]>([]);
/** Excluded subcategories — items whose `sc` matches any of these are hidden.
 *  Right-click (desktop) a subcategory chip to toggle exclusion. */
export const excludedSubcategoriesAtom = atom<string[]>([]);
const selectedSellersBaseAtom = atom<string[]>([]);
const excludedSellersBaseAtom = atom<string[]>([]);
const sellersSelectAllBaseAtom = atom<boolean>(false);

// Picking specific sellers (card, modal, URL) always leaves "select all" mode.
export const selectedSellersAtom = atom(
  (get) => get(selectedSellersBaseAtom),
  (get, set, update: SetStateAction<string[]>) => {
    const next =
      typeof update === "function"
        ? update(get(selectedSellersBaseAtom))
        : update;
    set(selectedSellersBaseAtom, next);
    if (next.length > 0) {
      set(excludedSellersBaseAtom, []);
      set(sellersSelectAllBaseAtom, false);
    }
  },
);

export const sellerSelectionAtom = atom(
  (get): SellerSelection => {
    const all = get(sellersSelectAllBaseAtom);
    return {
      selected: all ? [] : get(selectedSellersBaseAtom),
      excluded: all ? get(excludedSellersBaseAtom) : [],
      all,
    };
  },
  (_get, set, next: SellerSelection) => {
    set(selectedSellersBaseAtom, next.all ? [] : next.selected);
    set(excludedSellersBaseAtom, next.all ? next.excluded : []);
    set(sellersSelectAllBaseAtom, next.all);
  },
);

export const excludedSellersAtom = atom<string[]>(
  (get) => get(sellerSelectionAtom).excluded,
);

/** Hidden sellers — persisted list, items from these sellers are always hidden */
export const hiddenSellersAtom = atomWithStorage<string[]>("hiddenSellers", []);
/** Toggle a seller in the hidden list */
export const toggleHiddenSellerAtom = atom<null, [string], void>(
  null,
  (get, set, sellerId: string) => {
    const hiding = !get(hiddenSellersAtom).includes(sellerId);
    set(hiddenSellersAtom, (current) =>
      current.includes(sellerId)
        ? current.filter((id) => id !== sellerId)
        : [...current, sellerId],
    );
    if (hiding && get(excludedSellersBaseAtom).includes(sellerId)) {
      set(excludedSellersBaseAtom, (current) =>
        current.filter((id) => id !== sellerId),
      );
    }
  },
);
/** Favourite sellers — persisted; they float to the top of the seller facet */
export const favouriteSellersAtom = atomWithStorage<string[]>(
  "favouriteSellers",
  [],
);
export const toggleFavouriteSellerAtom = atom<null, [string], void>(
  null,
  (_get, set, sellerId: string) => {
    set(favouriteSellersAtom, (current) =>
      current.includes(sellerId)
        ? current.filter((id) => id !== sellerId)
        : [...current, sellerId],
    );
  },
);
export const priceRangeAtom = atom<{ min: number; max: number }>({
  min: 0,
  max: Infinity,
});

/** Computed min/max USD prices across all loaded items (for slider bounds) */
export const priceBoundsAtom = atom<{ min: number; max: number }>((get) => {
  const items = get(itemsAtom);
  const offWall = get(offWallAtom);
  let lo = Infinity;
  let hi = 0;
  for (const it of items) {
    if (!isOffWallShown(it, offWall)) continue;
    // Parked listings carry a placeholder, not a price — letting one set the
    // slider ceiling would stretch the whole range around a fake value.
    if (isSoldOut(it)) continue;
    if (typeof it.uMin === "number" && it.uMin > 0) lo = Math.min(lo, it.uMin);
    if (typeof it.uMax === "number") hi = Math.max(hi, it.uMax);
    else if (typeof it.uMin === "number") hi = Math.max(hi, it.uMin);
  }
  if (!Number.isFinite(lo)) lo = 0;
  return { min: Math.floor(lo), max: Math.ceil(hi) };
});

/** Slider knots in USD: min, p25, p50, p75, p90, p99 — the track past the last knot means "and up", so outliers never stretch it */
export const priceKnotsAtom = atom<number[]>((get) => {
  const offWall = get(offWallAtom);
  const prices: number[] = [];
  for (const it of get(itemsAtom)) {
    if (!isOffWallShown(it, offWall) || isSoldOut(it)) continue;
    if (typeof it.uMin === "number" && it.uMin > 0) prices.push(it.uMin);
  }
  prices.sort((a, b) => a - b);
  if (prices.length === 0) return [];
  const at = (q: number) => prices[Math.floor(q * (prices.length - 1))];
  const knots: number[] = [];
  for (const value of [
    prices[0],
    at(0.25),
    at(0.5),
    at(0.75),
    at(0.9),
    at(0.99),
  ]) {
    const rounded = knots.length === 0 ? Math.floor(value) : Math.ceil(value);
    if (rounded > (knots[knots.length - 1] ?? -1)) knots.push(rounded);
  }
  return knots;
});

/** v2 attribute-based filters: { filterKey: ['selected', 'values'] } */
export const attrFiltersAtom = atom<Record<string, string[]>>({});

/** Ships-from include filter (e.g. ["united kingdom"]) */
export const selectedShipFromAtom = atom<string[]>([]);
/** Ships-from exclude filter */
export const excludedShipFromAtom = atom<string[]>([]);
/** Free shipping only toggle */
export const freeShippingOnlyAtom = atom<boolean>(false);
/** Selected weight tiers in grams (e.g. [3.5, 7, 14, 28]) */
export const selectedWeightsAtom = atom<number[]>([]);
/** Off-wall seller kinds to include ("u" unlisted, "f" flagged); empty hides both */
export const offWallAtom = atom<OffWallKind[]>([]);
export const hasOffWallItemsAtom = atom<boolean>((get) =>
  get(itemsAtom).some(isOffWall),
);
/** Catalogue size before user filters: every item minus the hidden off-wall kinds */
export const browsableItemsCountAtom = atom<number>((get) => {
  const offWall = get(offWallAtom);
  let count = 0;
  for (const item of get(itemsAtom)) {
    if (isOffWallShown(item, offWall)) count++;
  }
  return count;
});

/** When true, add shipping cost to displayed item prices */
export const includeShippingAtom = atom<boolean>(false);

// ─── Pin / sticky filters ───────────────────────────────────────

/** When pinned, "Clear filters" won't reset selected sellers */
export const pinnedSellersAtom = atomWithStorage<boolean>(
  "pinnedSellers",
  false,
);
/** Seller facet layout in the filter panel */
export const sellerFacetViewAtom = atomWithStorage<"list" | "chips">(
  "sellerFacetView",
  "list",
);
/** When pinned, "Clear filters" won't reset ships-from filters */
export const pinnedShipFromAtom = atomWithStorage<boolean>(
  "pinnedShipFrom",
  false,
);

/** Write atom: clear all non-pinned filters */
export const clearFiltersAtom = atom<null, [], void>(null, (get, set) => {
  set(searchQueryAtom, "");
  set(deferredSearchQueryAtom, "");
  set(categoryAtom, "All");
  set(subcategoryAtom, []);
  set(excludedSubcategoriesAtom, []);
  set(priceRangeAtom, { min: 0, max: Infinity });
  set(attrFiltersAtom, {});
  set(freeShippingOnlyAtom, false);
  set(selectedWeightsAtom, []);
  set(bookmarksOnlyAtom, false);
  // Only clear if not pinned
  if (!get(pinnedSellersAtom)) set(sellerSelectionAtom, EMPTY_SELLER_SELECTION);
  if (!get(pinnedShipFromAtom)) {
    set(selectedShipFromAtom, []);
    set(excludedShipFromAtom, []);
  }
});

// ─── Sort ───────────────────────────────────────────────────────

/**
 * Persisted sort key. The validating storage layer coerces an unknown or removed
 * stored value back to the default, so a key no pill/option can match never
 * stays active.
 */
const sortKeyStorage = {
  getItem(key: string, initialValue: SortKey): SortKey {
    if (typeof window === "undefined") return initialValue;
    const stored = window.localStorage.getItem(key);
    return isSortKey(stored) ? stored : initialValue;
  },
  setItem(key: string, value: SortKey) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, value);
  },
  removeItem(key: string) {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(key);
  },
};

export const sortKeyAtom = atomWithStorage<SortKey>(
  "sortKey",
  DEFAULT_SORT_KEY,
  sortKeyStorage,
);
export const sortDirAtom = atomWithStorage<SortDir>(
  "sortDir",
  DEFAULT_SORT_DIR,
);

/**
 * Per-session shuffle seed for the "Shuffle" sort. NOT persisted — a fresh seed
 * per session (and per explicit Shuffle re-select) keeps the order stable within
 * a session without reshuffling on unrelated atom changes.
 */
export const randomSeedAtom = atom<number>(
  Math.floor(Math.random() * 0x7fffffff),
);

// ─── Layout ─────────────────────────────────────────────────────

/** Browse presentation: card grid vs compact scanning list. Persisted. */
export type ViewLayout = "grid" | "list";
export const viewLayoutAtom = atomWithStorage<ViewLayout>("viewLayout", "grid");

/** Filter panel open state — persisted so it remembers between sessions.
 *  Default `false` so SSR output matches a cold client; otherwise the panel
 *  flashes open on first paint and animates closed once storage hydrates.
 *  The layout boot script reads this storage key pre-paint and stamps
 *  html.bi-panel-open when true, revealing FilterPanel's SSR'd skeleton so the
 *  open sidebar's 280px column is reserved from first paint (no pop-in at
 *  hydration). Keep the key in sync with that script. */
export const filterPanelOpenAtom = atomWithStorage<boolean>(
  "filterPanelOpen",
  false,
  undefined,
  readStorageOnClientInit,
);

/** Persisted open/closed state for filter panel accordion sections */
export const sectionOpenAtom = atomWithStorage<Record<string, boolean>>(
  "sectionOpen",
  {},
);

// Arrivals with URL filters open the panel and their sections for this visit only; stored preferences stay untouched.
export const filterPanelArrivalAtom = atom<boolean>(false);
export const filterSectionsArrivalAtom = atom<string[]>([]);

export const filterPanelShownAtom = atom(
  (get) => get(filterPanelArrivalAtom) || get(filterPanelOpenAtom),
  (get, set, next: SetStateAction<boolean>) => {
    const value =
      typeof next === "function" ? next(get(filterPanelShownAtom)) : next;
    set(filterPanelArrivalAtom, false);
    set(filterPanelOpenAtom, value);
  },
);

/** Footer sentinel visibility — drives header/toolbar hide on scroll-to-bottom */
export const footerVisibleAtom = atom<boolean>(false);

// ─── Hydration gate ─────────────────────────────────────────────

/** True once the client has mounted and atomWithStorage has had one rAF.
 *  Write-only: HydrationGate stamps it, and gateCompleteAtom below is the
 *  consumer-facing signal. */
export const clientReadyAtom = atom<boolean>(false);

/**
 * True one frame after `clientReadyAtom` (see HydrationGate). Derived from
 * client hydration ONLY — never from data loading. Consumers use it to
 * suppress CSS transitions on the initial boot snap (e.g. FilterPanel).
 * Forward-only: flips true once per session.
 */
export const gateCompleteAtom = atom<boolean>(false);

// ─── Market ─────────────────────────────────────────────────────

/**
 * Current market code (e.g. "GB", "PT").
 *
 * Intentionally NOT persisted via `atomWithStorage`. The market is determined by
 * the request host (`pt.biggyindex.com` → PT, host-pinned by proxy.ts) and is
 * hydrated per-render via `<MarketHydrate>` in the locale layout. localStorage
 * is per-origin, so a stored value can never help another market's subdomain,
 * and it can go stale against the host-pinned data actually being rendered. The
 * market only changes by navigating to a different host, where the new host's
 * hydration is authoritative — a stored value is never the right answer.
 */
export const marketAtom = atom<string>("GB");
export const currencySymbolAtom = atom<string>("£");

// ─── Display currency ───────────────────────────────────────────

/** All currency codes the UI can render in. */
export type DisplayCurrency = "GBP" | "USD" | "EUR" | "CZK" | "PLN";

/**
 * User's *explicit* display-currency override. `null` means "no choice yet —
 * fall back to the market's native currency". Persisted per-origin, so choices
 * stick across sessions while each market still starts on its own native
 * currency instead of inheriting another origin's.
 */
export const displayCurrencyOverrideAtom =
  atomWithStorage<DisplayCurrency | null>("displayCurrency", null);

/**
 * Effective display currency: user override if set, otherwise the
 * market's native currency. Components should generally read THIS, not
 * `displayCurrencyOverrideAtom`, unless they specifically care whether
 * the user has explicitly chosen.
 */
export const displayCurrencyAtom = atom<DisplayCurrency>((get) => {
  const override = get(displayCurrencyOverrideAtom);
  if (override) return override;
  const market = get(marketAtom);
  return marketNativeCurrency(market);
});

/** Map a market code to its native currency code. Mirrors MARKETS in lib/constants.ts. */
function marketNativeCurrency(market: string): DisplayCurrency {
  switch (market) {
    case "GB":
      return "GBP";
    case "CZ":
      return "CZK";
    case "PL":
      return "PLN";
    case "IE":
    case "DE":
    case "FR":
    case "PT":
    case "IT":
    case "ES":
    case "GR":
    case "NL":
      return "EUR";
    default:
      return "GBP";
  }
}

/** Live exchange rates: { GBP: 0.79, EUR: 0.92, CZK: 22.5, PLN: 4.0, ... } keyed from USD base */
export const exchangeRatesAtom = atom<Record<string, number>>({
  ...FALLBACK_USD_RATES,
});

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  GBP: "£",
  EUR: "€",
  CZK: "Kč",
  PLN: "zł",
};

/**
 * Derived: { symbol, rate } for use in components.
 * `rate` converts USD (storage unit) → display currency.
 * Usage: `usdPrice * rate` gives display-currency value.
 */
export const currencyDisplayAtom = atom((get) => {
  const dc = get(displayCurrencyAtom);
  if (dc === "USD") return { symbol: "$", rate: 1 };

  const live = get(exchangeRatesAtom)[dc];
  const fallback = FALLBACK_USD_RATES[dc];
  const rate =
    typeof live === "number" && live > 0
      ? live
      : typeof fallback === "number" && fallback > 0
        ? fallback
        : null;
  if (rate == null) return { symbol: "$", rate: 1 };
  return { symbol: CURRENCY_SYMBOLS[dc] ?? dc, rate };
});

// ─── Bookmarks ──────────────────────────────────────────────────

export const bookmarksAtom = atomWithStorage<string[]>("bookmarks", []);
export const bookmarksOnlyAtom = atom<boolean>(false);

/** O(1) bookmark lookup by refNum or id */
export const bookmarksSetAtom = atom<Set<string>>(
  (get) => new Set(get(bookmarksAtom)),
);

/**
 * Count of bookmarks that still match a currently-listed item. `bookmarksAtom`
 * deliberately keeps refs for delisted items (they can be relisted), so its raw
 * `.length` overstates the saved count shown in the UI. Intersects against the
 * loaded items using the same refNum-or-id key ItemGrid uses for `isBookmarked`.
 */
export const activeBookmarksCountAtom = atom<number>((get) => {
  const bookmarks = get(bookmarksSetAtom);
  if (bookmarks.size === 0) return 0;
  const items = get(itemsAtom);
  let count = 0;
  for (const item of items) {
    const key = item.refNum ? String(item.refNum) : String(item.id);
    if (bookmarks.has(key)) count++;
  }
  return count;
});

/** Toggle bookmark: add if absent, remove if present */
export const toggleBookmarkAtom = atom<null, [string], void>(
  null,
  (_get, set, itemId: string) => {
    set(bookmarksAtom, (current) =>
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId],
    );
  },
);

// ─── Derived: browse results and facets ────────────────────────

const browseInputAtom = atom((get) => {
  const bookmarksOnly = get(bookmarksOnlyAtom);

  return {
    items: get(itemsAtom),
    itemIndex: get(itemIndexAtom),
    filters: {
      category: get(categoryAtom),
      subcategories: get(subcategoryAtom),
      excludedSubcategories: get(excludedSubcategoriesAtom),
      query: get(deferredSearchQueryAtom),
      selectedSellers: get(selectedSellersAtom),
      excludedSellers: get(excludedSellersAtom),
      hiddenSellers: get(hiddenSellersAtom),
      priceRange: get(priceRangeAtom),
      bookmarksOnly,
      bookmarks: bookmarksOnly ? get(bookmarksSetAtom) : null,
      attrFilters: get(attrFiltersAtom),
      selectedShipFrom: get(selectedShipFromAtom),
      excludedShipFrom: get(excludedShipFromAtom),
      freeShippingOnly: get(freeShippingOnlyAtom),
      selectedWeights: get(selectedWeightsAtom),
      offWall: get(offWallAtom),
    },
    sortKey: get(sortKeyAtom),
    sortDir: get(sortDirAtom),
    includeShipping: get(includeShippingAtom),
    randomSeed: get(randomSeedAtom),
  };
});

const browseResultsAtom = atom((get) =>
  buildBrowseResults(get(browseInputAtom)),
);

const browseSnapshotAtom = atom((get) => {
  const input = get(browseInputAtom);
  return buildBrowseSnapshot(input, get(browseResultsAtom));
});

export const filteredItemsAtom = atom<Item[]>(
  (get) => get(browseResultsAtom).filteredItems,
);

export const sortedItemsAtom = atom<Item[]>(
  (get) => get(browseResultsAtom).sortedItems,
);

/**
 * Compact signature of the user's *active view* — everything that defines "which
 * result set, in which order" EXCEPT the underlying data
 * (`itemsAtom`/`itemIndexAtom`). Mirrors `browseInputAtom`'s inputs minus the
 * item data, plus `marketAtom`.
 *
 * `sortedItemsAtom` yields a new array reference both when the user changes a
 * filter/sort and when fresh data lands (crawler ran, router.refresh). ItemGrid
 * must tell those apart: a user-initiated view change resets progressive
 * rendering to the first batch and scrolls to top, but a background data swap
 * must not — that truncates the list and jumps a deep-scrolled reader.
 * Signature unchanged + new array reference = data swap.
 *
 * NOT included: the bookmark *set* contents (only relevant while `bookmarksOnly`
 * is on), so toggling a bookmark inside the bookmarks-only view preserves scroll
 * position instead of yanking the list. The `bookmarksOnly` toggle itself IS
 * included, so entering/leaving that view still resets.
 *
 * `randomSeed` is folded in only under the shuffle sort, so a fresh session seed
 * never forces a reset under any other sort.
 */
export const browseViewSignatureAtom = atom<string>((get) => {
  const pr = get(priceRangeAtom);
  return JSON.stringify([
    get(marketAtom),
    get(categoryAtom),
    get(subcategoryAtom),
    get(excludedSubcategoriesAtom),
    get(deferredSearchQueryAtom),
    get(selectedSellersAtom),
    get(excludedSellersAtom),
    get(hiddenSellersAtom),
    pr.min,
    pr.max === Number.POSITIVE_INFINITY ? "inf" : pr.max,
    get(bookmarksOnlyAtom),
    get(attrFiltersAtom),
    get(selectedShipFromAtom),
    get(excludedShipFromAtom),
    get(freeShippingOnlyAtom),
    get(selectedWeightsAtom),
    get(offWallAtom),
    get(sortKeyAtom),
    get(sortDirAtom),
    get(includeShippingAtom),
    get(sortKeyAtom) === "shuffle" ? get(randomSeedAtom) : 0,
  ]);
});

export const categoryCountsAtom = atom<Record<string, number>>(
  (get) => get(browseSnapshotAtom).categoryCounts,
);

export const availableSubcategoriesAtom = atom<
  { name: string; count: number }[]
>((get) => get(browseSnapshotAtom).availableSubcategories);

export const filteredSellersAtom = atom<
  { id: string; name: string; count: number }[]
>((get) => get(browseSnapshotAtom).filteredSellers);

export const availableSellersAtom = atom<
  { id: string; name: string; count: number }[]
>((get) => {
  const items = get(itemsAtom);
  if (items.length > 0) return get(browseSnapshotAtom).availableSellers;

  return get(sellersAtom).map((seller) => ({
    id: String(seller.id),
    name: seller.name,
    count: seller.itemsCount ?? 0,
  }));
});

export const availableShipFromAtom = atom<
  { value: string; label: string; count: number }[]
>((get) => get(browseSnapshotAtom).availableShipFrom);

export const availableWeightsAtom = atom<
  { grams: number; label: string; count: number }[]
>((get) => get(browseSnapshotAtom).availableWeights);

export const attrOptionCountsAtom = atom<
  Record<string, Record<string, number>>
>((get) => get(browseSnapshotAtom).attrOptionCounts);

// ─── Derived: active filters count ─────────────────────────────

export const activeFiltersCountAtom = atom<number>((get) => {
  let count = 0;
  if (get(categoryAtom) !== "All") count++;
  count += get(subcategoryAtom).length;
  count += get(excludedSubcategoriesAtom).length;
  if (get(searchQueryAtom).trim()) count++;
  if (get(selectedSellersAtom).length > 0) count++;
  if (get(excludedSellersAtom).length > 0) count++;
  if (get(hiddenSellersAtom).length > 0) count++;
  const pr = get(priceRangeAtom);
  if (pr.min > 0 || pr.max < Infinity) count++;
  if (get(selectedShipFromAtom).length > 0) count++;
  if (get(excludedShipFromAtom).length > 0) count++;
  if (get(freeShippingOnlyAtom)) count++;
  if (get(selectedWeightsAtom).length > 0) count++;
  const attrs = get(attrFiltersAtom);
  for (const vals of Object.values(attrs)) {
    if (vals.length > 0) count++;
  }
  return count;
});

// ─── Basket ─────────────────────────────────────────────────────

export interface BasketEntry {
  /** Item refNum (as string) */
  refNum: string;
  /** Variant id (as string, or "" for items without variants) */
  variantId: string;
  /** Variant description, e.g. "3.5g blue sherbert" */
  variantDesc: string;
  /** Item name */
  name: string;
  /** Seller name */
  sellerName: string;
  /** Quantity */
  qty: number;
  /** Price in USD for a single unit */
  priceUSD: number;
  /** Shipping cost in USD (per seller, cheapest) */
  shippingUsd: number | null;
  /** Whether to include shipping in total */
  includeShip: boolean;
  /**
   * Full shipping options available from this seller.
   * Mirrors `MergedDetailBlob.shOpts`. Used in the basket to let the user
   * pick which shipping method to use across items from the same seller.
   */
  shOpts?: { label: string; cost: number }[];
  /** Image URL for display */
  imageUrl: string | null;
  /** Share link */
  sl: string | null;
  /** Timestamp when added */
  addedAt: number;
}

/** Persisted basket entries */
export const basketAtom = atomWithStorage<BasketEntry[]>("basket", []);

/**
 * Per-seller basket shipping selection.
 * Keyed by the lower-cased seller name (the same key used in `Basket.tsx` groups).
 * Value: the label of the selected shipping option — `null` / missing means
 * "no shipping selected". The sentinel `"__cheapest__"` means "use the cheapest
 * available option".
 */
export const basketShipSelectionAtom = atomWithStorage<
  Record<string, string | null>
>("basketShipSelection", {});

/** Whether basket drawer is open */
export const basketOpenAtom = atom<boolean>(false);

/** Total item count (sum of quantities) */
export const basketCountAtom = atom<number>((get) => {
  const items = get(basketAtom);
  let count = 0;
  for (const it of items) count += it.qty;
  return count;
});

/** Add item (merge by refNum + variantId) */
export const addToBasketAtom = atom<null, [Omit<BasketEntry, "addedAt">], void>(
  null,
  (get, set, payload) => {
    const items = [...get(basketAtom)];
    const idx = items.findIndex(
      (it) =>
        it.refNum === payload.refNum && it.variantId === payload.variantId,
    );
    if (idx >= 0) {
      items[idx] = { ...items[idx], qty: items[idx].qty + payload.qty };
    } else {
      items.push({ ...payload, addedAt: Date.now() });
    }
    set(basketAtom, items);
  },
);

/** Remove one entry entirely */
export const removeFromBasketAtom = atom<
  null,
  [{ refNum: string; variantId: string }],
  void
>(null, (get, set, { refNum, variantId }) => {
  set(
    basketAtom,
    get(basketAtom).filter(
      (it) => !(it.refNum === refNum && it.variantId === variantId),
    ),
  );
});

/** Set quantity for an entry (0 removes it) */
export const setBasketQtyAtom = atom<
  null,
  [{ refNum: string; variantId: string; qty: number }],
  void
>(null, (get, set, { refNum, variantId, qty }) => {
  const items = [...get(basketAtom)];
  const i = items.findIndex(
    (it) => it.refNum === refNum && it.variantId === variantId,
  );
  if (i < 0) return;
  if (qty <= 0) {
    items.splice(i, 1);
  } else {
    items[i] = { ...items[i], qty };
  }
  set(basketAtom, items);
});

/** Change the variant for an existing basket entry, merging duplicates. */
export const changeBasketVariantAtom = atom<
  null,
  [
    {
      refNum: string;
      variantId: string;
      next: { variantId: string; variantDesc: string; priceUSD: number };
    },
  ],
  void
>(null, (get, set, { refNum, variantId, next }) => {
  const items = [...get(basketAtom)];
  const currentIndex = items.findIndex(
    (it) => it.refNum === refNum && it.variantId === variantId,
  );
  if (currentIndex < 0) return;

  const existingIndex = items.findIndex(
    (it, index) =>
      index !== currentIndex &&
      it.refNum === refNum &&
      it.variantId === next.variantId,
  );

  if (existingIndex >= 0) {
    items[existingIndex] = {
      ...items[existingIndex],
      qty: items[existingIndex].qty + items[currentIndex].qty,
    };
    items.splice(currentIndex, 1);
  } else {
    items[currentIndex] = {
      ...items[currentIndex],
      variantId: next.variantId,
      variantDesc: next.variantDesc,
      priceUSD: next.priceUSD,
    };
  }

  set(basketAtom, items);
});

/** Clear all basket entries */
export const clearBasketAtom = atom<null, [], void>(null, (_get, set) =>
  set(basketAtom, []),
);
