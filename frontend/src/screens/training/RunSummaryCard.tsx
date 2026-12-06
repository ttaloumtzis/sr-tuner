import { CollapsibleSection } from "../../components/ui/CollapsibleSection";
import { IconAlertTriangle } from "../../components/ui/icons";

interface RunSummaryCardProps {
  config: {
    epochs: number;
    batchSize: number;
    learningRate: number;
    patchSize: number;
    fp16: boolean;
    architecture: string | null;
    datasetPairs: number | null;
  };
  gpuVramGb: number | null;
  estimatedVramGb: number;
  estimatedTimeHours: number;
  warnings: string[];
}

export function RunSummaryCard({
  config,
  gpuVramGb,
  estimatedVramGb,
  estimatedTimeHours,
  warnings,
}: RunSummaryCardProps) {
  const vramPct = gpuVramGb ? Math.min(100, (estimatedVramGb / gpuVramGb) * 100) : 0;

  return (
    <CollapsibleSection
      title="Run Summary"
      subtitle={gpuVramGb ? `${vramPct.toFixed(0)}% VRAM` : "—"}
      defaultOpen={true}
      contentStyle={{ padding: "var(--space-3)" }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "var(--space-2) var(--space-3)", fontSize: 12 }}>
          <span style={{ color: "var(--dim)" }}>Epochs:</span>
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{config.epochs}</span>

          <span style={{ color: "var(--dim)" }}>Batch Size:</span>
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{config.batchSize}</span>

          <span style={{ color: "var(--dim)" }}>Learning Rate:</span>
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{config.learningRate.toExponential(1)}</span>

          <span style={{ color: "var(--dim)" }}>Patch Size:</span>
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{config.patchSize}</span>

          <span style={{ color: "var(--dim)" }}>Precision:</span>
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{config.fp16 ? "fp16" : "fp32"}</span>

          <span style={{ color: "var(--dim)" }}>Architecture:</span>
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{config.architecture ?? "—"}</span>

          <span style={{ color: "var(--dim)" }}>Dataset Pairs:</span>
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{config.datasetPairs?.toLocaleString() ?? "—"}</span>
        </div>

        <div style={{ borderTop: "1px solid var(--border)", marginTop: "var(--space-2)", paddingTop: "var(--space-2)" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", fontSize: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--dim)" }}>Estimated Time:</span>
              <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{estimatedTimeHours.toFixed(1)} hours</span>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ color: "var(--dim)" }}>Estimated VRAM:</span>
                <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                  {estimatedVramGb.toFixed(1)} GB {gpuVramGb ? ` / ${gpuVramGb.toFixed(0)} GB` : ""}
                </span>
              </div>
              <div style={{ height: 6, background: "var(--bg2)", borderRadius: 3, overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${Math.min(100, vramPct)}%`,
                    background: vramPct > 90 ? "var(--red)" : vramPct > 70 ? "var(--amber)" : "var(--primary)",
                    borderRadius: 3,
                    transition: "width 0.2s ease",
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {warnings.length > 0 && (
          <div style={{ borderTop: "1px solid var(--border)", marginTop: "var(--space-2)", paddingTop: "var(--space-2)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: "var(--space-1)", color: "var(--amber)" }}>
              <IconAlertTriangle size={12} />
              <span style={{ fontWeight: 600, fontSize: 12 }}>Warnings ({warnings.length})</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11, color: "var(--muted)", lineHeight: 1.8 }}>
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}