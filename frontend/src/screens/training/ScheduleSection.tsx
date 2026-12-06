import { Field } from "../../components/ui/Field";
import { NumberInput } from "../../components/ui/NumberInput";
import { GroupLabel } from "../../components/ui/GroupLabel";
import { LabelWithHint } from "../../components/ui/LabelWithHint";
import { useRunConfigStore } from "../../store/runConfigStore";

export function ScheduleSection() {
  const s = useRunConfigStore();

  return (
    <div className="ts-group">
      <GroupLabel>Training Schedule</GroupLabel>
      <div className="ts-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
        <Field label={<LabelWithHint label="Total Epochs" hint="Number of full passes over the training dataset." />}>
          <NumberInput compact value={s.schedule.totalEpochs} onChange={(v) => s.setSchedule({ totalEpochs: v })} min={1} max={10000} />
        </Field>
        <Field label={<LabelWithHint label="Validation Every" hint="Run validation every N epochs (0 disables periodic validation)." />}>
          <NumberInput compact value={s.schedule.saveEvery} onChange={(v) => s.setSchedule({ saveEvery: v })} min={0} max={100} />
        </Field>
        <Field label={<LabelWithHint label="Checkpoint Every" hint="Save a model checkpoint every N epochs." />}>
          <NumberInput compact value={s.schedule.saveEvery} onChange={(v) => s.setSchedule({ saveEvery: v })} min={1} max={100} />
        </Field>
        <Field label={<LabelWithHint label="Warmup Epochs" hint="Epochs with gradually increasing learning rate at start." />}>
          <NumberInput compact value={s.schedule.warmupSteps} onChange={(v) => s.setSchedule({ warmupSteps: v })} min={0} max={1000} />
        </Field>
      </div>
    </div>
  );
}