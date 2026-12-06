import { CSSProperties, ReactNode } from "react";

export type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "success" | "solid" | "colored";
export type BtnSize = "sm" | "md" | "lg";

interface BtnProps {
  children: ReactNode;
  variant?: BtnVariant;
  size?: BtnSize;
  onClick?: () => void;
  fullWidth?: boolean;
  disabled?: boolean;
  title?: string;
  style?: CSSProperties;
  type?: "button" | "submit" | "reset";
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  loading?: boolean;
  // Legacy props for backward compatibility
  color?: string;
  small?: boolean;
  full?: boolean;
  centered?: boolean;
}

export function Btn({
  children,
  variant = "primary",
  size = "md",
  onClick,
  fullWidth = false,
  disabled = false,
  title,
  style,
  type = "button",
  icon,
  iconPosition = "left",
  loading = false,
  // Legacy
  color,
  small,
  full,
}: BtnProps) {
  // Handle legacy props
  if (small) size = "sm";
  if (full) fullWidth = true;
  if (variant === "solid") variant = "primary";
  if (variant === "colored") variant = "secondary";

  const cls = [
    "btn",
    `btn-${variant}`,
    `btn-${size}`,
    fullWidth && "btn-full",
    loading && "btn-loading",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      className={cls}
      style={{
        "--btn-color": color ?? "var(--primary)",
        ...style,
      } as CSSProperties}
      aria-busy={loading}
    >
      {loading && (
        <svg className="btn-spinner" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
          <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite" />
          </path>
        </svg>
      )}
      {icon && iconPosition === "left" && <span className="btn-icon-left">{icon}</span>}
      <span className="btn-text">{children}</span>
      {icon && iconPosition === "right" && <span className="btn-icon-right">{icon}</span>}
    </button>
  );
}