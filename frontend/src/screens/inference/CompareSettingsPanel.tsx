import { useEffect, useState } from "react";
import { useInferenceStore } from "../../store/inferenceStore";
import { CompareModelPanel } from "./CompareModels";
import { Panel } from "../../components/ui/Panel";
import { Dropdown } from "../../components/ui/Dropdown";
import { Field } from "../../components/ui/Field";

interface CompareSettingsPanelProps {
  sharedConfig: {
    outputFormat: "png" | "jpeg" | "webp" | "tiff";
    tileSize: number;
    overlap: number;
    device: "auto" | "cuda" | "cpu";
    fp16: boolean;
  };
  onSharedChange: (key: string, value: any) => void;
  modelA: {
    instance: string | null;
    version: string | null;
    modelPath: string | null;
    inputPath: string | null;
    metrics?: { psnr?: number; ssim?: number; lpips?: number; timeMs?: number };
  };
  modelB: {
    instance: string | null;
    version: string | null;
    modelPath: string | null;
    inputPath: string | null;
    metrics?: { psnr?: number; ssim?: number; lpips?: number; timeMs?: number };
  };
  onModelAChange: (config: Partial<any>) => void;
  onModelBChange: (config: Partial<any>) => void;
  onRunA: () => void;
  onRunB: () => void;
  running: boolean;
  canRunA: boolean;
  canRunB: boolean;
}

const FORMAT_OPTIONS = ["png", "jpeg", "webp", "tiff"];
const TILE_OPTIONS = [
  { value: "0", label: "No tiling" },
  { value: "128", label: "128 px" },
  { value: "256", label: "256 px" },
  { value: "512", label: "512 px" },
];
const DEVICE_OPTIONS = ["auto", "cuda", "cpu"];

export function CompareSettingsPanel({
  sharedConfig,
  onSharedChange,
  modelA,
  modelB,
  onModelAChange,
  onModelBChange,
  onRunA,
  onRunB,
  running,
  canRunA,
  canRunB,
}: CompareSettingsPanelProps) {
  const store = useInferenceStore();
  const [instances, setInstances] = useState<{ value: string; label: string }[]>([]);
  const [versionsA, setVersionsA] = useState<{ tag: string }[]>([]);
  const [versionsB, setVersionsB] = useState<{ tag: string }[]>([]);

  // Fetch instances on mount
  useEffect(() => {
    (async () => {
      try {
        const { listInstances } = await import("../../lib/api");
        const list = await listInstances();
        setInstances(
          list.map((i: { name: string; architecture: string | null }) => ({
            value: i.name,
            label: `${i.name}${i.architecture ? ` (${i.architecture})` : ""}`,
          }))
        );
      } catch (e) {
        console.warn("Failed to load instances for compare:", e);
      }
    })();
  }, []);

  // Fetch versions when instance changes
  useEffect(() => {
    if (!modelA.instance) {
      setVersionsA([]);
      return;
    }
    (async () => {
      try {
        const { getInstanceVersions } = await import("../../lib/api");
        const versions = await getInstanceVersions(modelA.instance!);
        setVersionsA(versions.filter((v: { has_weights?: boolean }) => v.has_weights !== false));
      } catch (e) {
        setVersionsA([]);
      }
    })();
  }, [modelA.instance]);

  useEffect(() => {
    if (!modelB.instance) {
      setVersionsB([]);
      return;
    }
    (async () => {
      try {
        const { getInstanceVersions } = await import("../../lib/api");
        const versions = await getInstanceVersions(modelB.instance!);
        setVersionsB(versions.filter((v: { has_weights?: boolean }) => v.has_weights !== false));
      } catch (e) {
        setVersionsB([]);
      }
    })();
  }, [modelB.instance]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      {/* Model A */}
      <CompareModelPanel
        label="A"
        config={{
          instance: modelA.instance,
          version: modelA.version,
          modelPath: modelA.modelPath,
          inputPath: modelA.inputPath,
        }}
        instances={instances}
        versions={versionsA}
        onInstanceChange={(id) => onModelAChange({ instance: id || null, version: null })}
        onVersionChange={(id) => onModelAChange({ version: id || null })}
        onInputChange={(path) => onModelAChange({ inputPath: path })}
        onRun={onRunA}
        running={running}
        canRun={canRunA}
        metrics={modelA.metrics}
        active={true}
      />

      {/* Model B */}
      <CompareModelPanel
        label="B"
        config={{
          instance: modelB.instance,
          version: modelB.version,
          modelPath: modelB.modelPath,
          inputPath: modelB.inputPath,
        }}
        instances={instances}
        versions={versionsB}
        onInstanceChange={(id) => onModelBChange({ instance: id || null, version: null })}
        onVersionChange={(id) => onModelBChange({ version: id || null })}
        onInputChange={(path) => onModelBChange({ inputPath: path })}
        onRun={onRunB}
        running={running}
        canRun={canRunB}
        metrics={modelB.metrics}
        active={true}
      />

      {/* Shared Processing Settings */}
      <Panel title="Processing (Shared)" style={{ minWidth: 280 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <Field label="Output Format">
            <Dropdown
              value={sharedConfig.outputFormat}
              options={FORMAT_OPTIONS}
              onChange={(v) => onSharedChange("outputFormat", v)}
            />
          </Field>
          <Field label="Tile Size">
            <Dropdown
              value={String(sharedConfig.tileSize)}
              options={TILE_OPTIONS}
              onChange={(v) => onSharedChange("tileSize", Number(v))}
            />
          </Field>
          <Field label="Tile Overlap" hint="px">
            <input
              type="number"
              value={sharedConfig.overlap}
              min={0}
              max={sharedConfig.tileSize > 0 ? sharedConfig.tileSize - 1 : 512}
              onChange={(e) => onSharedChange("overlap", Number(e.target.value))}
              style={{
                width: "100%",
                padding: "6px 10px",
                fontSize: 12,
                fontFamily: "var(--font-mono)",
                background: "var(--bg3)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                color: "var(--text)",
              }}
              title="Overlap must be less than tile size"
            />
          </Field>
          <Field label="Device">
            <Dropdown
              value={sharedConfig.device}
              options={DEVICE_OPTIONS}
              onChange={(v) => onSharedChange("device", v)}
            />
          </Field>
          <Field label="FP16">
            <label style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={sharedConfig.fp16}
                onChange={(e) => onSharedChange("fp16", e.target.checked)}
                style={{ width: 16, height: 16, accentColor: "var(--primary)" }}
              />
              <span>Enable mixed precision</span>
            </label>
          </Field>
        </div>
      </Panel>

      {/* Output Directory */}
      <Panel title="Output" style={{ minWidth: 280 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <Field label="Save Directory">
            <input
              type="text"
              value={store.outputDir}
              onChange={(e) => store.setOutputDir(e.target.value)}
              placeholder="Select output directory..."
              style={{
                width: "100%",
                padding: "6px 10px",
                fontSize: 12,
                fontFamily: "var(--font-mono)",
                background: "var(--bg3)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                color: "var(--text)",
              }}
            />
            {!store.outputDir && (
              <div style={{ color: "var(--red)", fontSize: 11, marginTop: 4 }}>
                Select an output directory
              </div>
            )}
          </Field>
        </div>
      </Panel>
    </div>
  );
}