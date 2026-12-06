import { CSSProperties, ReactNode } from "react";

export type CardVariant = "default" | "elevated" | "outlined";

interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  padding?: "none" | "sm" | "md" | "lg";
  header?: ReactNode;
  footer?: ReactNode;
  hoverable?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
  className?: string;
}

export function Card({
  children,
  variant = "default",
  padding = "md",
  header,
  footer,
  hoverable = false,
  onClick,
  style,
  className = "",
}: CardProps) {
  const cls = [
    "card",
    variant !== "default" && `card-${variant}`,
    hoverable && "card-hoverable",
    onClick && "card-clickable",
    className,
  ].filter(Boolean).join(" ");

  const paddingClasses: Record<string, string> = {
    none: "card-body-none",
    sm: "card-body-sm",
    md: "card-body",
    lg: "card-body", // same as md for now
  };

  return (
    <div className={cls} style={style} onClick={onClick} role={onClick ? "button" : undefined} tabIndex={onClick ? 0 : undefined}>
      {header && (
        <div className="card-header">
          <div className="card-header-inner">{header}</div>
        </div>
      )}
      <div className={paddingClasses[padding] || "card-body"}>
        {children}
      </div>
      {footer && (
        <div className="card-header" style={{ borderTop: "1px solid var(--border)", borderBottom: "none" }}>
          {footer}
        </div>
      )}
    </div>
  );
}

export interface CardHeaderProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}

export function CardHeader({ title, subtitle, icon, actions }: CardHeaderProps) {
  return (
    <div className="card-header-inner" style={{ flex: 1, minWidth: 0 }}>
      {icon && <span className="card-icon">{icon}</span>}
      <div style={{ minWidth: 0 }}>
        <span className="card-title">{title}</span>
        {subtitle && <span className="card-subtitle">{subtitle}</span>}
      </div>
      {actions && <div className="card-actions">{actions}</div>}
    </div>
  );
}