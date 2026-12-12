import { useInferenceStore } from "../../store/inferenceStore";
import { Btn } from "../../components/ui/Btn";
import { Field } from "../../components/ui/Field";
import { PathInput } from "../../components/ui/PathInput";
import { Dropdown } from "../../components/ui/Dropdown";
import { PBar } from "../../components/ui/PBar";
import { DropZone } from "../../components/ui/DropZone";
import { NumberInput } from "../../components/ui/NumberInput";
import { ModelPanel } from "./ModelPanel";
import { CollapsibleSection } from "../../components/ui/CollapsibleSection";
import { IconFolder, IconImage } from "../../components/ui/icons";

const TILE_OPTIONS = [
  { value: "0", label: "No tiling" },
  { value: "128", label: "128 px" },
  { value: "256", label: "256 px" },
  { value: "512", label: "512 px" },
];

const FORMAT_OPTIONS = ["png", "jpeg", "webp", "tiff"];
const DEVICE_OPTIONS = ["auto", "cuda", "cpu"];

interface SettingsRailProps {
  onRun: () => void;
  onCancel: () => void;
  canRun: boolean;
  batchMode?: boolean;
}

export function SettingsRail({
  onRun,
  onCancel,
  canRun,
  batchMode = false,
}: SettingsRailProps) {
  const store = useInferenceStore();

  const outputDirError = store.outputDir ? null : "Select an output directory";

  if (batchMode) {
    return renderBatchMode();
  }

  return (
    <div className="si-rail">
      {/* Input image */}
      <CollapsibleSection title="Input Image" defaultOpen={true} icon={<IconImage size={13} />}>
        <DropZone
          compact
          label="Drop image here"
          path={store.inputPath}
          onSelect={store.setInputPath}
          browseTitle="Select Input Image"
        />
        {store.gtPath && (
          <div style={{ marginTop: "var(--space-2)" }}>
            <label style={{ fontSize: 11, color: "var(--dim)", display: "block", marginBottom: 4 }}>
              Ground Truth (optional)
            </label>
            <DropZone
              compact
              label="Drop GT image here"
              path={store.gtPath}
              accent="var(--blue)"
              onSelect={store.setGtPath}
              onClear={() => store.setGtPath(null)}
              browseTitle="Select Ground Truth Image"
            />
          </div>
        )}
      </CollapsibleSection>

      {/* Model */}
      <CollapsibleSection title="Model" defaultOpen={true} icon={<IconFolder size={13} />}>
        <ModelPanel />
      </CollapsibleSection>

      {/* Output */}
      <CollapsibleSection title="Output" defaultOpen={true} icon={<IconFolder size={13} />}>
        <div className="si-stack" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <Field label="Save Directory">
            <PathInput
              value={store.outputDir}
              onChange={store.setOutputDir}
              browseTitle="Select Output Directory"
              compact
            />
            {outputDirError && (
              <div style={{ color: "var(--red)", fontSize: 11, marginTop: 4 }}>
                {outputDirError}
              </div>
            )}
          </Field>
          <Field label="Format">
            <Dropdown
              value={store.outputFormat}
              options={FORMAT_OPTIONS}
              onChange={(v) => store.setOutputFormat(v as "png" | "jpeg" | "webp" | "tiff")}
            />
          </Field>
        </div>
      </CollapsibleSection>

      {/* Processing */}
      <CollapsibleSection title="Processing" defaultOpen={true} icon={<IconImage size={13} />}>
        <div className="si-stack" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <Field label="Tile Size">
            <Dropdown
              value={String(store.tileSize)}
              options={TILE_OPTIONS}
              onChange={(v) => store.setTileSize(Number(v))}
            />
          </Field>
          <Field label="Tile Overlap" hint="px">
            <NumberInput
              value={store.overlap}
              min={0}
              max={store.tileSize > 0 ? store.tileSize - 1 : 512}
              onChange={store.setOverlap}
              title="Overlap must be less than tile size"
            />
          </Field>
          <Field label="Device">
            <Dropdown
              value={store.device}
              options={DEVICE_OPTIONS}
              onChange={(v) => store.setDevice(v as "auto" | "cuda" | "cpu")}
            />
          </Field>
          <Field label="FP16">
            <label style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={store.fp16}
                onChange={(e) => store.setFp16(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: "var(--primary)" }}
              />
              <span>Enable mixed precision</span>
            </label>
          </Field>
        </div>
      </CollapsibleSection>

      {/* Advanced */}
      <CollapsibleSection title="Advanced" defaultOpen={false}>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>
          Custom model path and advanced options coming soon
        </div>
      </CollapsibleSection>

      {/* Run / cancel + progress */}
      <div className="si-actions" style={{ marginTop: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        {store.status === "running" ? (
          <Btn variant="solid" color="var(--red)" full onClick={onCancel}>
            Cancel
          </Btn>
        ) : (
          <Btn variant="solid" full disabled={!canRun} onClick={onRun}>
            Run Inference
          </Btn>
        )}

        {store.status === "running" && (
          <div className="si-progress" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <PBar value={store.tileProgress.current} max={Math.max(store.tileProgress.total, 1)} />
            <span style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
              {store.tileProgress.total > 1
                ? `${store.tileProgress.current} / ${store.tileProgress.total} tiles`
                : "Processing…"}
            </span>
          </div>
        )}
      </div>
    </div>
  );

  function renderBatchMode() {
    return (
      <div className="si-rail">
        {/* Model (shared) */}
        <CollapsibleSection title="Model" defaultOpen={true} icon={<IconFolder size={13} />}>
          <ModelPanel />
        </CollapsibleSection>

        {/* Input/Output */}
        <CollapsibleSection title="Input / Output" defaultOpen={true} icon={<IconFolder size={13} />}>
          <div className="si-stack" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <Field label="Input Folder">
              <PathInput
                value={store.batchInputDir ?? ""}
                onChange={store.setBatchInputDir}
                browseTitle="Select Input Folder"
                compact
                placeholder="Select folder containing images"
              />
            </Field>
            <Field label="Output Directory">
              <PathInput
                value={store.outputDir}
                onChange={store.setOutputDir}
                browseTitle="Select Output Directory"
                compact
              />
              {outputDirError && (
                <div style={{ color: "var(--red)", fontSize: 11, marginTop: 4 }}>
                  {outputDirError}
                </div>
              )}
            </Field>
            <Field label="Format">
              <Dropdown
                value={store.outputFormat}
                options={FORMAT_OPTIONS}
                onChange={(v) => store.setOutputFormat(v as "png" | "jpeg" | "webp" | "tiff")}
              />
            </Field>
            <Field label="Recursive">
              <label style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={store.batchRecursive}
                  onChange={(e) => store.setBatchRecursive(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: "var(--primary)" }}
                />
                <span>Include subfolders</span>
              </label>
            </Field>
            <Field label="Pattern">
              <input
                type="text"
                value={store.batchPattern}
                onChange={(e) => store.setBatchPattern(e.target.value)}
                placeholder="*.png,*.jpg,*.jpeg,*.webp"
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
            </Field>
          </div>
        </CollapsibleSection>

        {/* Processing */}
        <CollapsibleSection title="Processing" defaultOpen={true} icon={<IconImage size={13} />}>
          <div className="si-stack" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <Field label="Tile Size">
              <Dropdown
                value={String(store.tileSize)}
                options={TILE_OPTIONS}
                onChange={(v) => store.setTileSize(Number(v))}
              />
            </Field>
            <Field label="Tile Overlap" hint="px">
              <NumberInput
                value={store.overlap}
                min={0}
                max={store.tileSize > 0 ? store.tileSize - 1 : 512}
                onChange={store.setOverlap}
                title="Overlap must be less than tile size"
              />
            </Field>
            <Field label="Device">
              <Dropdown
                value={store.device}
                options={DEVICE_OPTIONS}
                onChange={(v) => store.setDevice(v as "auto" | "cuda" | "cpu")}
              />
            </Field>
            <Field label="FP16">
              <label style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={store.fp16}
                  onChange={(e) => store.setFp16(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: "var(--primary)" }}
                />
                <span>Enable mixed precision</span>
              </label>
            </Field>
          </div>
        </CollapsibleSection>

        {/* Run / cancel */}
        <div className="si-actions" style={{ marginTop: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          {store.batchRunning ? (
            <Btn variant="solid" color="var(--red)" full onClick={onCancel}>
              Cancel Batch
            </Btn>
          ) : (
            <Btn variant="solid" full disabled={!canRun} onClick={onRun}>
              Start Batch
            </Btn>
          )}
        </div>
      </div>
    );
  }
}