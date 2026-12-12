import { useMemo, useCallback } from "react";
import { useInferenceStore } from "../../store/inferenceStore";
import { Btn } from "../../components/ui/Btn";
import { PBar } from "../../components/ui/PBar";
import { IconPlay, IconPause, IconX, IconEye, IconRotateCcw, IconCheck, IconAlert } from "../../components/ui/icons";

interface BatchQueueProps {
  running: boolean;
  onPause: () => void;
  onCancel: () => void;
  onRetry: (index: number) => void;
  onRemove: (index: number) => void;
}

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <span style={{ color: "var(--dim)" }}>⏳</span>,
  running: <span style={{ color: "var(--primary)", animation: "pulse 1.5s ease-in-out infinite" }}>⏳</span>,
  completed: <IconCheck size={14} color="var(--green)" />,
  failed: <IconAlert size={14} color="var(--red)" />,
  cancelled: <IconAlert size={14} color="var(--amber)" />,
};

export function BatchQueue({ running, onPause, onCancel, onRetry, onRemove }: BatchQueueProps) {
  const { batchItems, updateBatchItem } = useInferenceStore();

  const completedCount = useMemo(() =>
    batchItems.filter((i) => i.status === "completed").length, [batchItems]);
  const failedCount = useMemo(() =>
    batchItems.filter((i) => i.status === "failed").length, [batchItems]);
  const avgTime = useMemo(() => {
    const done = batchItems.filter((i) => i.status === "completed" && i.metrics?.timeMs);
    if (!done.length) return 0;
    return done.reduce((s, i) => s + (i.metrics?.timeMs ?? 0), 0) / done.length;
  }, [batchItems]);

  const Row = useCallback(
    ({ index, style }: { index: number; style: React.CSSProperties }) => {
      const item = batchItems[index];
      if (!item) return null;

      const canRetry = item.status === "failed";
      const canCancel = item.status === "running" || item.status === "pending";

      return (
        <div
          style={{
            ...style,
            display: "grid",
            gridTemplateColumns: "1fr 120px 100px",
            gap: "var(--space-3)",
            alignItems: "center",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--bg1)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            fontSize: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", minWidth: 0 }}>
            {STATUS_ICONS[item.status]}
            <div style={{ minWidth: 0 }}>
              <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 500 }}>
                {item.inputPath}
              </div>
              <PBar value={item.progress} max={100} />
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", justifyContent: "flex-end" }}>
            {item.metrics && (
              <>
                {item.metrics.psnr != null && (
                  <span style={{ color: "var(--green)", fontFamily: "var(--font-mono)" }}>
                    {item.metrics.psnr.toFixed(1)} dB
                  </span>
                )}
                {item.metrics.timeMs != null && (
                  <span style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
                    {item.metrics.timeMs} ms
                  </span>
                )}
              </>
            )}
            {!item.metrics && item.status !== "failed" && (
              <div style={{ display: "flex", gap: "var(--space-2)", alignItems: "center" }}>
                <div className="skeleton skeleton-text-sm" />
                <div className="skeleton skeleton-text-md" />
              </div>
            )}
            {item.status === "running" && (
              <span style={{ color: "var(--primary)", fontFamily: "var(--font-mono)" }}>
                {item.progress}%
              </span>
            )}
            {item.status === "pending" && (
              <span style={{ color: "var(--dim)", fontFamily: "var(--font-mono)" }}>--</span>
            )}
          </div>

          <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
            {item.status === "completed" && (
              <button onClick={() => window.open(item.outputPath, "_blank")} title="Open result" style={iconBtnStyle}>
                <IconEye size={14} />
              </button>
            )}
            {canRetry && (
              <button onClick={() => onRetry(index)} title="Retry" style={iconBtnStyle}>
                <IconRotateCcw size={14} />
              </button>
            )}
            {canCancel && (
              <button onClick={() => updateBatchItem(item.id, { status: "cancelled" })} title="Cancel" style={iconBtnStyle}>
                <IconX size={14} color="var(--amber)" />
              </button>
            )}
            {item.status !== "running" && item.status !== "pending" && (
              <button onClick={() => onRemove(index)} title="Remove" style={iconBtnStyle}>
                <IconX size={14} color="var(--red)" />
              </button>
            )}
          </div>
        </div>
      );
    },
    [batchItems, updateBatchItem, onRetry, onRemove]
  );

  if (batchItems.length === 0) {
    return (
      <div style={{
        flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", gap: "var(--space-3)", color: "var(--dim)",
        background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)",
        padding: "var(--space-8)"
      }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M3 3h18v18H3z" stroke="currentColor" />
          <path d="M3 9h18" stroke="currentColor" />
          <path d="M9 21V9" stroke="currentColor" />
        </svg>
        <span>No files in queue. Select a folder in Batch mode to add images.</span>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", flex: 1, minHeight: 0 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span style={{ fontWeight: 600, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--dim)" }}>
            Batch Queue
          </span>
          <span style={{ background: "var(--bg2)", padding: "2px 8px", borderRadius: "var(--radius-full)", fontSize: 11, fontFamily: "var(--font-mono)" }}>
            {batchItems.length} item{batchItems.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <Btn variant={running ? "solid" : "ghost"} size="sm" onClick={running ? onPause : onPause} icon={running ? <IconPause size={12} /> : <IconPlay size={12} />}>
            {running ? "Pause" : "Resume"}
          </Btn>
          <Btn variant="solid" color="var(--red)" size="sm" onClick={onCancel}>
            Cancel All
          </Btn>
        </div>
      </div>

      {/* List */}
      <div style={{ flex: 1, minHeight: 0, background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", overflow: "auto" }}>
        {batchItems.map((item, index) => (
          <div key={item.id} style={{ position: "relative" }}>
            {Row({ index, style: {} })}
          </div>
        ))}
      </div>

      {/* Summary */}
      <div style={{ display: "flex", gap: "var(--space-4)", fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
        <span style={{ color: "var(--green)" }}>✓ Completed: {completedCount}</span>
        <span style={{ color: "var(--red)" }}>✗ Failed: {failedCount}</span>
        <span>Avg: {avgTime.toFixed(0)} ms</span>
      </div>
    </div>
  );
}

const iconBtnStyle: React.CSSProperties = {
  width: 24,
  height: 24,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "transparent",
  border: "none",
  borderRadius: "var(--radius-sm)",
  cursor: "pointer",
  color: "var(--muted)",
  transition: "all 0.1s",
};