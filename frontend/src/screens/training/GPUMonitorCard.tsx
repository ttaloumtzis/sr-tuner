import { CollapsibleSection } from "../../components/ui/CollapsibleSection";

interface GPUMonitorCardProps {
  vramTotal: number;
  vramUsed: number;
  gpuUtil: number;
  gpuTemp: number;
  gpuPower: number;
}

function MetricBar({ label, value, max, unit, color }: { label: string; value: number; max: number; unit: string; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span style={{ color: "var(--dim)", textTransform: "uppercase", letterSpacing: "0.06em", fontSize: 10 }}>{label}</span>
        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500, color: "var(--text)" }}>{value.toFixed(value < 10 ? 1 : 0)}{unit}</span>
      </div>
      <div style={{ height: 6, background: "var(--bg2)", borderRadius: 3, overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            width: `${pct}%`,
            background: color,
            borderRadius: 3,
            transition: "width 0.3s ease",
          }}
        />
      </div>
    </div>
  );
}

export function GPUMonitorCard({
  vramTotal,
  vramUsed,
  gpuUtil,
  gpuTemp,
  gpuPower,
}: GPUMonitorCardProps) {
  return (
    <CollapsibleSection
      title="GPU Monitor"
      defaultOpen={true}
      contentStyle={{ padding: "var(--space-3)" }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <MetricBar label="VRAM" value={vramUsed} max={vramTotal} unit=" GB" color="var(--blue)" />
        <MetricBar label="GPU" value={gpuUtil} max={100} unit="%" color="var(--green)" />
        <MetricBar label="TEMP" value={gpuTemp} max={100} unit="°C" color="var(--amber)" />
        <MetricBar label="PWR" value={gpuPower} max={300} unit="W" color="var(--pink)" />
      </div>
    </CollapsibleSection>
  );
}