import { useState } from "react";
import { Field } from "../../components/ui/Field";
import { NumberInput } from "../../components/ui/NumberInput";
import { Dropdown, type DropdownOption } from "../../components/ui/Dropdown";
import { GroupLabel } from "../../components/ui/GroupLabel";
import { LabelWithHint } from "../../components/ui/LabelWithHint";
import { useRunConfigStore } from "../../store/runConfigStore";

interface HyperparamsSectionProps {
  gpuVramGb?: number | null;
  vramEstimateGb: number;
}

const LR_PRESETS = [1e-3, 1e-4, 5e-5, 1e-5];
const SCHEDULER_OPTIONS: DropdownOption[] = [
  { value: "cosine", label: "Cosine Annealing" },
  { value: "step", label: "Step Decay" },
  { value: "plateau", label: "Reduce on Plateau" },
  { value: "onecycle", label: "OneCycle" },
];
const OPTIMIZER_OPTIONS: DropdownOption[] = [
  { value: "adamw", label: "AdamW (β₁=0.9, β₂=0.999)" },
  { value: "adam", label: "Adam (β₁=0.9, β₂=0.999)" },
  { value: "sgd", label: "SGD (momentum=0.9)" },
];

export function HyperparamsSection({
  gpuVramGb,
  vramEstimateGb,
}: HyperparamsSectionProps) {
  const s = useRunConfigStore();
  const [lrDraft, setLrDraft] = useState<string | null>(null);

  const vramPct = gpuVramGb ? Math.min(100, (vramEstimateGb / gpuVramGb) * 100) : 0;
  const vramExceeds = gpuVramGb && vramEstimateGb > gpuVramGb - 1.0;

  return (
    <div className="ts-group">
      <GroupLabel>Hyperparameters</GroupLabel>
      <div className="ts-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
        {/* Learning Rate with presets */}
        <Field label={<LabelWithHint label="Learning Rate" hint="Step size the optimizer takes each update. Too high can destabilize training; too low slows convergence." />}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
            <NumberInput
              compact
              value={lrDraft ?? s.learningRate}
              onChange={(n, raw) => {
                setLrDraft(raw ?? String(n));
                if (Number.isFinite(n)) s.setLearningRate(n);
              }}
              onBlur={() => setLrDraft(null)}
              min={0}
              max={1}
              step={1e-5}
              style={{ width: "100%" }}
            />
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {LR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => {
                    s.setLearningRate(preset);
                    setLrDraft(null);
                  }}
                  style={{
                    padding: "2px 8px",
                    fontSize: 10,
                    fontFamily: "var(--font-mono)",
                    background: s.learningRate === preset ? "var(--primary)" : "var(--bg2)",
                    color: s.learningRate === preset ? "var(--bg0)" : "var(--text)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    transition: "all 0.1s",
                  }}
                >
                  {preset === 1e-3 ? "1e-3" : preset === 1e-4 ? "1e-4" : preset === 5e-5 ? "5e-5" : "1e-5"}
                </button>
              ))}
            </div>
          </div>
        </Field>

        {/* Scheduler */}
        <Field label="Scheduler">
          <Dropdown
            value={s.schedule.scheduler ?? "cosine"}
            options={SCHEDULER_OPTIONS}
            onChange={(v) => s.setSchedule({ scheduler: v })}
          />
        </Field>

        {/* Optimizer */}
        <Field label="Optimizer">
          <Dropdown
            value={s.optimizer ?? "adamw"}
            options={OPTIMIZER_OPTIONS}
            onChange={(v) => s.setOptimizer(v)}
          />
        </Field>

        {/* Weight Decay */}
        <Field label={<LabelWithHint label="Weight Decay" hint="L2 regularization strength applied by the Adam optimizer." />}>
          <NumberInput compact value={s.weightDecay} onChange={s.setWeightDecay} min={0} max={1} step={0.01} />
        </Field>

        {/* Grad Clip */}
        <Field label={<LabelWithHint label="Grad Clip" hint="Max gradient norm (0 = disabled). Prevents exploding gradients." />}>
          <NumberInput compact value={s.gradClip ?? 1.0} onChange={(v) => s.setGradClip(v)} min={0} max={10} step={0.1} />
        </Field>

        {/* EMA Decay */}
        <Field label={<LabelWithHint label="EMA Decay" hint="Exponential moving average decay for model weights (0 = disabled)." />}>
          <NumberInput compact value={s.emaDecay ?? 0.999} onChange={(v) => s.setEmaDecay(v)} min={0} max={1} step={0.001} />
        </Field>

        {/* Batch Size & Patch Size */}
        <Field label="Batch Size">
          <NumberInput compact value={s.batchSize} onChange={s.setBatchSize} min={1} max={128} />
        </Field>

        <Field label={<LabelWithHint label="Patch Size" hint="Crop size (px) fed to the model each step. Larger patches use more VRAM." />}>
          <NumberInput compact value={s.patchSize} onChange={s.setPatchSize} min={16} max={512} step={8} />
        </Field>
      </div>

      {/* VRAM Estimate */}
      {vramEstimateGb > 0 && (
        <div
          style={{
            marginTop: "var(--space-3)",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--bg2)",
            border: `1px solid ${vramExceeds ? "var(--red)" : "var(--border)"}`,
            borderRadius: "var(--radius-md)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-2)",
            fontSize: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "var(--dim)", fontWeight: 500 }}>VRAM Estimate:</span>
            <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600, color: vramExceeds ? "var(--red)" : "var(--text)" }}>
              {vramEstimateGb.toFixed(1)} GB {gpuVramGb ? ` / ${gpuVramGb.toFixed(0)} GB` : ""}
            </span>
          </div>
          <div style={{ height: 6, background: "var(--bg1)", borderRadius: 3, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: `${vramPct}%`,
                background: vramExceeds ? "var(--red)" : vramPct > 70 ? "var(--amber)" : "var(--primary)",
                borderRadius: 3,
                transition: "width 0.2s ease",
              }}
            />
          </div>
          {vramExceeds && (
            <span style={{ color: "var(--red)", fontSize: 11 }}>⚠ Estimated VRAM exceeds GPU capacity — may OOM</span>
          )}
        </div>
      )}
    </div>
  );
}