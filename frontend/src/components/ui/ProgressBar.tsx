import { CSSProperties } from "react";

export type ProgressVariant = "primary" | "warning" | "error" | "info";

interface ProgressBarProps {
  value: number; // 0-100
  max?: number;
  variant?: ProgressVariant;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  label?: string;
  style?: CSSProperties;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  variant = "primary",
  size = "md",
  showLabel = false,
  label,
  style,
  className = "",
}: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));

  const heights: Record<string, string> = {
    sm: "4px",
    md: "6px",
    lg: "10px",
  };

  const cls = [
    "progress-bar",
    className,
  ].filter(Boolean).join(" ");

  const fillCls = [
    "progress-fill",
    `progress-fill-${variant}`,
  ].filter(Boolean).join(" ");

  return (
    <div className="field" style={{ width: "100%" }}>
      {(label || showLabel) && (
        <div className="field-label">
          <span className="field-label-text">{label ?? `${Math.round(pct)}%`}</span>
        </div>
      )}
      <div className={cls} style={{ ...style, height: heights[size] }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={fillCls} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}