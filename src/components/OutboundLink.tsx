"use client";

import type {
  AnchorHTMLAttributes,
  MouseEvent as ReactMouseEvent,
  ReactNode,
} from "react";
import { useMemo } from "react";
import { useLBGuideGate } from "@/hooks/useLBGuideGate";
import { normalizeLittleBiggyUrl } from "@/lib/tracking/littlebiggy";

interface OutboundLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "target" | "rel"> {
  href: string;
  /** Item refNum */
  id: string;
  /** Seller ID */
  sid?: string;
  /** Seller name */
  sn?: string;
  /** Category */
  c?: string;
  /** Item name */
  n?: string;
  /** Market code (defaults to 'GB') */
  mkt?: string;
  children: ReactNode;
}

/**
 * Outbound link — renders a standard `<a target="_blank">` and fires a
 * sendBeacon tracking event to `/api/nav/resolve` on click.
 *
 * Drop-in replacement for any external `<a>` tag pointing to
 * a seller product page on Little Biggy.
 */
export function OutboundLink({
  href,
  id,
  sid,
  sn,
  c,
  n,
  mkt = "GB",
  children,
  onClick,
  ...rest
}: OutboundLinkProps) {
  const normalizedHref = normalizeLittleBiggyUrl(href);

  const outboundEvent = useMemo(
    () => ({
      id,
      url: normalizedHref,
      n,
      sid,
      sn,
      c,
      mkt,
    }),
    [c, id, mkt, n, normalizedHref, sid, sn],
  );
  const guideClick = useLBGuideGate(outboundEvent);

  const handleClick = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    guideClick(e);
  };

  return (
    <a
      href={normalizedHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      {...rest}
    >
      {children}
    </a>
  );
}
