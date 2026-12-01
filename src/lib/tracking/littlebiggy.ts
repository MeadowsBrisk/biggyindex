export const LITTLEBIGGY_DOMAIN = "littlebiggy.live";
export const LITTLEBIGGY_ORIGIN = `https://${LITTLEBIGGY_DOMAIN}`;
export const LITTLEBIGGY_IMAGE_HOST = `i3.${LITTLEBIGGY_DOMAIN}`;

const LEGACY_IMAGE_HOST_RE =
  /^(https?:\/\/)i\d*\.littlebiggy\.(?:org|net)(?=[/:?#]|$)/i;
const LEGACY_HOST_RE =
  /^(https?:\/\/)?(www\.)?littlebiggy\.(?:org|net)(?=[/:?#]|$)/i;

export function normalizeLittleBiggyUrl(url: string): string {
  return url
    .replace(LEGACY_IMAGE_HOST_RE, `$1${LITTLEBIGGY_IMAGE_HOST}`)
    .replace(LEGACY_HOST_RE, `$1$2${LITTLEBIGGY_DOMAIN}`);
}

const LITTLEBIGGY_URL_RE = new RegExp(
  `^https?://(?:www\\.)?(?:${LITTLEBIGGY_DOMAIN.replace(/\./g, "\\.")}|littlebiggy\\.(?:org|net))/`,
);

export function isLittleBiggyUrl(url: string): boolean {
  return LITTLEBIGGY_URL_RE.test(url);
}

export function littleBiggyUrl(path = ""): string {
  return `${LITTLEBIGGY_ORIGIN}${path}`;
}

export interface LittleBiggyItemLinkInput {
  sl?: string | null;
  refNum?: string | number | null;
  id?: string | number | null;
}

export function getLittleBiggyItemUrl(
  item: LittleBiggyItemLinkInput,
): string | null {
  if (item.sl) return normalizeLittleBiggyUrl(item.sl);
  const ref = item.refNum ?? item.id;
  if (ref == null || ref === "") return null;
  return littleBiggyUrl(`/item/${encodeURIComponent(String(ref))}/view/p`);
}

export function extractLittleBiggyId(url: string): string {
  const itemMatch = url.match(/\/item\/([^/?#]+)/);
  if (itemMatch?.[1]) return itemMatch[1];

  const sellerMatch = url.match(/\/seller\/([^/?#]+)/);
  if (sellerMatch?.[1]) return sellerMatch[1];

  const linkMatch = url.match(/\/link\/([^/?#]+)/);
  if (linkMatch?.[1]) return `link:${linkMatch[1]}`;

  return "unknown";
}
