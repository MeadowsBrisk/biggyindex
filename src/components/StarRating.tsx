import type { CSSProperties } from "react";
import { cx } from "@/lib/cn";

interface StarRatingProps {
  filled: number;
  size: number;
  variant?: "outline" | "solid";
  className?: string;
  label?: string;
  title?: string;
}

export function StarRating({
  filled,
  size,
  variant = "outline",
  className,
  label,
  title,
}: StarRatingProps) {
  const clamped = Math.max(0, Math.min(5, filled));
  const full = Math.floor(clamped);
  const part = clamped - full;
  const style = {
    "--star-size": `${size}px`,
    "--star-full": full,
    "--star-part": part,
  } as CSSProperties;
  const classes = cx(
    "star-rating",
    variant === "solid" && "star-rating--solid",
    className,
  );
  if (label) {
    return (
      <span
        className={classes}
        style={style}
        role="img"
        aria-label={label}
        title={title}
      />
    );
  }
  return (
    <span
      className={classes}
      style={style}
      aria-hidden={title ? undefined : true}
      title={title}
    />
  );
}

interface MaskIconProps {
  name: "truck" | "star" | "star-filled";
  size: number;
  className?: string;
}

export function MaskIcon({ name, size, className }: MaskIconProps) {
  return (
    <span
      aria-hidden="true"
      className={cx("mask-icon", `mask-icon--${name}`, className)}
      style={{ "--icon-size": `${size}px` } as CSSProperties}
    />
  );
}
