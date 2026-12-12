import { Panel } from "../../components/ui/Panel";
import { Dropdown } from "../../components/ui/Dropdown";
import { Field } from "../../components/ui/Field";
import { Btn } from "../../components/ui/Btn";
import { DropZone } from "../../components/ui/DropZone";

interface CompareModelPanelProps {
  label: "A" | "B";
  config: {
    instance: string | null;
    version: string | null;
    modelPath: string | null;
    inputPath: string | null;
  };
  instances: { value: string; label: string }[];
  versions: { tag: string }[];
  onInstanceChange: (id: string) => void;
  onVersionChange: (id: string) => void;
  onInputChange: (path: string | null) => void;
  onRun: () => void;
  running: boolean;
  canRun: boolean;
  metrics?: { psnr?: number; ssim?: number; lpips?: number; timeMs?: number };
  active: boolean;
}

export function CompareModelPanel({
  label,
  config,
  instances,
  versions,
  onInstanceChange,
  onVersionChange,
  onInputChange,
  onRun,
  running,
  canRun,
  metrics,
  active,
}: CompareModelPanelProps) {
  const versionOptions = [{ value: "", label: "— Select Version —" }, ...versions.map((v) => ({ value: v.tag, label: v.tag }))];

  return (
    <Panel
      title={`Model ${label}`}
      style={{
        flex: 1,
        minWidth: 280,
        borderColor: active ? "var(--primary)" : "var(--border)",
        boxShadow: active ? "var(--shadow-md)" : "none",
        transition: "all 0.15s",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        {/* Model Selector */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <Field label="Instance">
            <Dropdown
              value={config.instance ?? ""}
              options={[{ value: "", label: "— Select Instance —" }, ...instances]}
              onChange={onInstanceChange}
            />
          </Field>
          <Field label="Version">
            <Dropdown
              value={config.version ?? ""}
              options={versionOptions}
              onChange={onVersionChange}
            />
          </Field>
        </div>

        {/* Input */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <Field label="Input Image">
            <DropZone
              compact
              label="Drop image here"
              path={config.inputPath}
              onSelect={onInputChange}
              browseTitle="Select Input Image"
            />
          </Field>
        </div>

        {/* Metrics if available */}
        {metrics && (
          <div
            style={{
              background: "var(--bg2)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              padding: "var(--space-3)",
              fontSize: 11,
              fontFamily: "var(--font-mono)",
            }}
          >
            <div style={{ color: "var(--dim)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "var(--space-2)" }}>
              Results
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)" }}>
              {metrics.psnr != null && <span style={{ color: "var(--green)" }}>PSNR: {metrics.psnr.toFixed(1)} dB</span>}
              {metrics.ssim != null && <span style={{ color: "var(--blue)" }}>SSIM: {metrics.ssim.toFixed(3)}</span>}
              {metrics.lpips != null && <span style={{ color: "var(--purple)" }}>LPIPS: {metrics.lpips.toFixed(3)}</span>}
              {metrics.timeMs != null && <span style={{ color: "var(--amber)" }}>{metrics.timeMs} ms</span>}
            </div>
          </div>
        )}

        {/* Run Button */}
        <Btn
          variant={running ? "solid" : "solid"}
          color={running ? "var(--red)" : "var(--primary)"}
          full
          centered
          onClick={onRun}
          disabled={!canRun || running}
          style={{ marginTop: "auto" }}
        >
          {running ? "Running…" : `Run Model ${label}`}
        </Btn>
      </div>
    </Panel>
  );
}

