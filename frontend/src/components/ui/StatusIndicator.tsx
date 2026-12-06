import { CSSProperties } from "react";

export type StatusKind = "running" | "paused" | "complete" | "error" | "idle";

interface StatusIndicatorProps {
  status: StatusKind;
  label?: string;
  style?: CSSProperties;
  className?: string;
}

export function StatusIndicator({
  status,
  label,
  style,
  className = "",
}: StatusIndicatorProps) {
  const cls = [
    "status-indicator",
    className,
  ].filter(Boolean).join(" ");

  const statusLabels: Record<StatusKind, string> = {
    running: "Running",
    paused: "Paused",
    complete: "Complete",
    error: "Error",
    idle: "Idle",
  };

  return (
    <span className={cls} style={style}>
      <span className={`status-dot status-dot-${status}`} aria-hidden="true" />
      {label ?? statusLabels[status]}
    </span>
  );
}