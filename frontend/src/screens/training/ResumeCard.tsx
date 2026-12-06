import { CollapsibleSection } from "../../components/ui/CollapsibleSection";
import { Dropdown, type DropdownOption } from "../../components/ui/Dropdown";
import { NumberInput } from "../../components/ui/NumberInput";
import { Field } from "../../components/ui/Field";

interface ResumeCardProps {
  resumeFrom: string | null;
  checkpoints: string[];
  onChange: (path: string | null) => void;
  precision: "fp32" | "fp16" | "bf16";
  onPrecisionChange: (v: string) => void;
  workers: number;
  onWorkersChange: (v: number) => void;
}

export function ResumeCard({
  resumeFrom,
  checkpoints,
  onChange,
  precision,
  onPrecisionChange,
  workers,
  onWorkersChange,
}: ResumeCardProps) {
  const checkpointOptions: DropdownOption[] = [
    { value: "", label: "Don't resume (fresh start)" },
    { value: "latest", label: "Latest checkpoint" },
    ...checkpoints.map((tag) => ({ value: tag, label: tag })),
  ];

  const precisionOptions: DropdownOption[] = [
    { value: "fp32", label: "fp32" },
    { value: "fp16", label: "fp16" },
    { value: "bf16", label: "bf16" },
  ];

  return (
    <CollapsibleSection
      title="Resume & Runtime"
      defaultOpen={true}
      contentStyle={{ padding: "var(--space-3)" }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <Field label="Resume From">
          <Dropdown
            value={resumeFrom ?? ""}
            options={checkpointOptions}
            onChange={(v) => onChange(v || null)}
          />
        </Field>

        <Field label="Precision">
          <Dropdown
            value={precision}
            options={precisionOptions}
            onChange={onPrecisionChange}
          />
        </Field>

        <Field label="Workers">
          <NumberInput compact value={workers} onChange={onWorkersChange} min={0} max={16} step={1} />
        </Field>
      </div>
    </CollapsibleSection>
  );
}