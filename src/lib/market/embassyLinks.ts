import { littleBiggyUrl } from "@/lib/tracking/littlebiggy";

/** LittleBiggy community-post short links for localized embassy help threads. */
export const EMBASSY_LINKS: Record<string, string> = {
  fr: littleBiggyUrl("/link/AEQaVl"),
  it: littleBiggyUrl("/link/lFwOUG"),
  pt: littleBiggyUrl("/link/03kf61"),
};

export function getEmbassyUrl(locale: string): string | undefined {
  const prefix = (locale || "en-GB").split("-")[0].toLowerCase();
  return EMBASSY_LINKS[prefix];
}
