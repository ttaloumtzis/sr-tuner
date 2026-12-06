import { useState, useMemo, useRef } from "react";
import { LOSS_TYPE_OPTIONS, type LossType } from "../../lib/api-types";
import { Field } from "../../components/ui/Field";
import { Dropdown } from "../../components/ui/Dropdown";
import { GroupLabel } from "../../components/ui/GroupLabel";
import { LabelWithHint } from "../../components/ui/LabelWithHint";
import { NumberInput } from "../../components/ui/NumberInput";
import { useRunConfigStore } from "../../store/runConfigStore";
import { IconInfo } from "../../components/ui/icons";

interface LossSectionProps {
  instanceArchitecture?: string | null;
}

const VGG_LAYERS = [
  "relu1_1","relu1_2","relu2_1","relu2_2",
  "relu3_1","relu3_2","relu3_3","relu3_4",
  "relu4_1","relu4_2","relu4_3","relu4_4",
  "relu5_1","relu5_2","relu5_3","relu5_4",
];

function WeightSlider({
  label,
  value,
  onChange,
  min = 0,
  max = 2,
  step = 0.01,
  color = "var(--primary)",
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  color?: string;
  hint?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (Number.isFinite(value) ? String(value) : "");
  const pct = ((value - min) / (max - min)) * 100;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span style={{ width: 140, fontSize: 12, color: "var(--text)" }}>{label}</span>
        {hint && (
          <span style={{ cursor: "help", color: "var(--dim)", fontSize: 10 }} title={hint}>
            <IconInfo size={10} />
          </span>
        )}
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <div
            style={{
              flex: 1,
              height: 6,
              background: "var(--bg2)",
              borderRadius: 3,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${Math.min(100, Math.max(0, pct))}%`,
                background: color,
                borderRadius: 3,
                transition: "width 0.1s ease",
              }}
            />
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(e) => {
                setDraft(null);
                onChange(Number(e.target.value));
              }}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                opacity: 0,
                cursor: "pointer",
                zIndex: 1,
              }}
            />
          </div>
          <NumberInput
            compact
            value={shown}
            min={min}
            max={max}
            step={step}
            onChange={(n, raw) => {
              setDraft(raw ?? String(n));
              if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
            }}
            onBlur={() => setDraft(null)}
            style={{ width: 70, flexShrink: 0 }}
          />
        </div>
      </div>
    </div>
  );
}

function LayerMultiSelect({ layers, onChange }: { layers: string[]; onChange: (layers: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Simplified version without portal for now
  const toggle = (layer: string) => {
    const next = layers.includes(layer)
      ? layers.filter((l) => l !== layer)
      : [...layers, layer];
    onChange(next.length > 0 ? next : layers);
  };

  return (
    <div style={{ position: "relative" }}>
      <div
        ref={triggerRef}
        onClick={() => setOpen(!open)}
        style={{
          background: "var(--bg3)",
          border: `1px solid ${open ? "var(--green)" : "var(--border)"}`,
          borderRadius: "var(--radius-sm)",
          padding: "5px 8px",
          fontSize: 12,
          color: layers.length > 0 ? "var(--text)" : "var(--dim)",
          width: "100%",
          outline: "none",
          cursor: "pointer",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          userSelect: "none",
          boxSizing: "border-box",
          transition: "border-color 0.15s",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
          {layers.length === 0 ? "Select layers…" : `${layers.length} layer${layers.length === 1 ? "" : "s"}`}
        </span>
        <span style={{ color: "var(--muted)", marginLeft: 8, fontSize: 10, transition: "transform 0.15s", transform: open ? "rotate(180deg)" : "none" }}>▾</span>
      </div>
      {open && (
        <div
          ref={menuRef}
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            background: "var(--bg2)",
            border: "1px solid var(--border2)",
            borderRadius: "var(--radius-sm)",
            boxShadow: "0 8px 28px rgba(0,0,0,0.5)",
            maxHeight: 220,
            overflowY: "auto",
            zIndex: 2000,
          }}
        >
          {VGG_LAYERS.map((layer) => {
            const active = layers.includes(layer);
            return (
              <div
                key={layer}
                onClick={() => toggle(layer)}
                style={{
                  padding: "6px 8px",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)",
                  color: active ? "var(--primary)" : "var(--text)",
                  background: active ? "var(--bg3)" : "transparent",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--bg3)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = active ? "var(--bg3)" : "transparent"; }}
              >
                <span style={{ color: active ? "var(--green)" : "var(--border2)", fontSize: 10 }}>
                  {active ? "✓" : "○"}
                </span>
                {layer}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function LossSection({ instanceArchitecture }: LossSectionProps) {
  const s = useRunConfigStore();

  const totalLossWeight = useMemo(() =>
    Object.values(s.lossConfig).reduce((sum, e) => sum + (e.weight || 0), 0),
    [s.lossConfig]
  );

  const isGanArch = instanceArchitecture?.toLowerCase().includes("rrdb") ?? false;
  const hasGanLoss = Object.values(s.lossConfig).some((e) => e.type === "gan");

  return (
    <div className="ts-group">
      <GroupLabel>Loss Function</GroupLabel>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <div style={{ fontSize: 11, color: "var(--dim)", marginBottom: "var(--space-1)" }}>
          Total weight: <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600, color: "var(--text)" }}>{totalLossWeight.toFixed(2)}</span>
        </div>

        <WeightSlider
          label="L1 (Pixel)"
          value={s.lossConfig.pixel?.weight ?? 1.0}
          onChange={(v) => s.setLossWeight("pixel", v)}
          min={0}
          max={2}
          step={0.01}
          color="var(--green)"
          hint="Pixel-wise L1 loss — directly penalizes pixel differences. Primary reconstruction loss."
        />

        <WeightSlider
          label="Perceptual (VGG)"
          value={s.lossConfig.perceptual?.weight ?? 0.1}
          onChange={(v) => s.setLossWeight("perceptual", v)}
          min={0}
          max={2}
          step={0.01}
          color="var(--blue)"
          hint="VGG feature-space loss — compares high-level features. Improves perceptual quality."
        />

        {isGanArch && (
          <>
            <WeightSlider
              label="Adversarial (GAN)"
              value={s.lossConfig.adversarial?.weight ?? 0.05}
              onChange={(v) => s.setLossWeight("adversarial", v)}
              min={0}
              max={1}
              step={0.01}
              color="var(--purple)"
              hint="GAN discriminator loss — adds realistic texture detail. Requires RRDB-ESRGAN architecture."
            />

            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginTop: "var(--space-1)" }}>
              <span style={{ width: 140, fontSize: 12, color: "var(--text)" }}>GAN Start Epoch</span>
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <div style={{ flex: 1, height: 4, background: "var(--bg2)", borderRadius: 2, position: "relative", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${Math.min(100, ((s.lossConfig.adversarial?.ganStartEpoch ?? 50) / 200) * 100)}%`,
                      background: "var(--purple)",
                      borderRadius: 2,
                    }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={1}
                    value={s.lossConfig.adversarial?.ganStartEpoch ?? 50}
                    onChange={(e) => {
                      const next = { ...s.lossConfig };
                      if (next.adversarial) {
                        next.adversarial = { ...next.adversarial, ganStartEpoch: Number(e.target.value) };
                        s.setLossConfig(next);
                      }
                    }}
                    style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }}
                  />
                </div>
                <NumberInput
                  compact
                  value={s.lossConfig.adversarial?.ganStartEpoch ?? 50}
                  min={0}
                  max={200}
                  step={1}
                  onChange={(v) => {
                    const next = { ...s.lossConfig };
                    if (next.adversarial) {
                      next.adversarial = { ...next.adversarial, ganStartEpoch: v };
                      s.setLossConfig(next);
                    }
                  }}
                  style={{ width: 60 }}
                />
              </div>
            </div>
          </>
        )}

        {!isGanArch && hasGanLoss && (
          <div style={{ padding: "var(--space-2)", background: "var(--bg2)", border: "1px solid var(--amber)", borderRadius: "var(--radius-sm)", fontSize: 11, color: "var(--amber)" }}>
            ⚠ Adversarial loss requires RRDB-ESRGAN architecture. Switch to RRDB or remove GAN loss.
          </div>
        )}

        {/* Additional loss types from original config */}
        {Object.entries(s.lossConfig).map(([name, entry]) => {
          if (["pixel", "perceptual", "adversarial"].includes(name)) return null;
          const typeOpt = LOSS_TYPE_OPTIONS.find((o) => o.value === entry.type);
          return (
            <div key={name} style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)", padding: "var(--space-3)", background: "var(--bg1)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-2)" }}>
                <span style={{ fontWeight: 600, fontSize: 12 }}>{name}</span>
                <button
                  onClick={() => s.removeLoss(name)}
                  style={{ background: "transparent", border: "none", color: "var(--red)", cursor: "pointer", fontSize: 14, lineHeight: 1 }}
                  title="Remove loss"
                >✕</button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <div style={{ display: "flex", gap: "var(--space-2)" }}>
                  <div style={{ flex: 1 }}>
                    <Field label="Type">
                      <Dropdown
                        value={entry.type}
                        options={LOSS_TYPE_OPTIONS.map(o => ({ value: o.value, label: o.label }))}
                        onChange={(newType) => {
                          const opt = LOSS_TYPE_OPTIONS.find((o) => o.value === newType);
                          const next = { ...s.lossConfig };
                          next[name] = { type: newType as LossType, weight: entry.weight };
                          if (opt?.needsLayers) {
                            next[name].layers = newType === "vgg"
                              ? ["relu5_4"]
                              : ["relu1_2", "relu2_2", "relu3_4", "relu4_4", "relu5_2"];
                          } else {
                            delete next[name].layers;
                          }
                          s.setLossConfig(next);
                        }}
                      />
                    </Field>
                  </div>
                  <div style={{ width: 140 }}>
                    <Field label="Weight">
                      <NumberInput compact value={entry.weight} onChange={(v) => s.setLossWeight(name, v)} min={0} max={2} step={0.01} />
                    </Field>
                  </div>
                </div>
                {typeOpt?.needsLayers && entry.layers && (
                  <Field label={<LabelWithHint label="Layers" hint={entry.type === "vgg" ? "VGG feature layers" : "Gram matrix layers" } />}>
                    <LayerMultiSelect
                      layers={entry.layers}
                      onChange={(layers) => {
                        const next = { ...s.lossConfig };
                        next[name] = { ...next[name], layers };
                        s.setLossConfig(next);
                      }}
                    />
                  </Field>
                )}
              </div>
            </div>
          );
        })}

        <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", marginTop: "var(--space-2)" }}>
          {LOSS_TYPE_OPTIONS
            .filter((opt) => !Object.values(s.lossConfig).some((e) => e.type === opt.value))
            .map((opt) => (
              <button
                key={opt.value}
                onClick={() => s.addLoss(opt.value)}
                style={{
                  padding: "var(--space-1) var(--space-3)",
                  fontSize: 11,
                  background: "var(--bg2)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                  color: "var(--text)",
                  cursor: "pointer",
                  transition: "all 0.1s",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--primary)"; e.currentTarget.style.color = "var(--bg0)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "var(--bg2)"; e.currentTarget.style.color = "var(--text)"; }}
              >
                + {opt.label}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}