import { CSSProperties, ReactNode, useState } from "react";

interface SectionProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  actions?: ReactNode;
  style?: CSSProperties;
  className?: string;
}

export function Section({
  title,
  subtitle,
  icon,
  children,
  defaultOpen = true,
  actions,
  style,
  className = "",
}: SectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  const cls = [
    "section",
    className,
  ].filter(Boolean).join(" ");

  return (
    <div className={cls} style={style}>
      <button
        className="section-header"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={`${title.toLowerCase().replace(/\s+/g, "-")}-body`}
      >
        {icon && <span className="section-icon">{icon}</span>}
        <div style={{ minWidth: 0 }}>
          <span className="section-title">{title}</span>
          {subtitle && <span className="section-subtitle">{subtitle}</span>}
        </div>
        {actions && <div className="section-actions">{actions}</div>}
        <span className={`section-chevron ${open ? "section-chevron-open" : ""}`} aria-hidden="true">
          ▾
        </span>
      </button>
      <div
        id={`${title.toLowerCase().replace(/\s+/g, "-")}-body`}
        className="section-body"
        style={{ display: open ? "block" : "none" }}
        role="region"
        aria-label={title}
      >
        {children}
      </div>
    </div>
  );
}