import { CSSProperties, ReactNode } from "react";

export type BadgeVariant = "default" | "primary" | "success" | "warning" | "error" | "info";
export type BadgeSize = "sm" | "md" | "lg";

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  style?: CSSProperties;
  className?: string;
}

export function Badge({
  children,
  variant = "default",
  size = "md",
  dot = false,
  style,
  className = "",
}: BadgeProps) {
  const cls = [
    "badge",
    `badge-${variant}`,
    size !== "md" && `badge-${size}`,
    className,
  ].filter(Boolean).join(" ");

  return (
    <span className={cls} style={style}>
      {dot && <span className={`status-dot status-dot-${variant === "success" ? "running" : variant === "warning" ? "paused" : variant === "error" ? "error" : "idle"}`} />}
      {children}
    </span>
  );
}