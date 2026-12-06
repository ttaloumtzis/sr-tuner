import { useState, useCallback, useRef, useEffect } from "react";
import { Panel } from "../../components/ui/Panel";
import { CollapsibleSection } from "../../components/ui/CollapsibleSection";
import { IconCpu, IconDatabase, IconSliders, IconSettings } from "../../components/ui/icons";
import { useRunConfigStore } from "../../store/runConfigStore";
import { useUiStore } from "../../store/uiStore";
import { useTrainingStore } from "../../store/trainingStore";
import { ModelDataSection, type InstanceOption, type DatasetOption } from "./ModelDataSection";
import { HyperparamsSection } from "./HyperparamsSection";
import { LossSection } from "./LossSection";
import { ScheduleSection } from "./ScheduleSection";
import { AdvancedSection } from "./AdvancedSection";
import { RunSummaryCard } from "./RunSummaryCard";
import { GPUMonitorCard } from "./GPUMonitorCard";
import { ResumeCard } from "./ResumeCard";
import { StartTrainingButton } from "./StartTrainingButton";
import { useVRAMEstimate } from "../../hooks/useVRAMEstimate";
import { useTimeEstimate } from "../../hooks/useTimeEstimate";
import { useConfigValidation } from "../../hooks/useConfigValidation";

export function ScreenTrainingSetup() {
  const workspaceReady = useUiStore((s) => s.workspaceReady);
  const gpuTotalVramGb = useUiStore((s) => s.gpuTotalVramGb);

  const [instances, setInstances] = useState<InstanceOption[]>([]);
  const [datasets, setDatasets] = useState<DatasetOption[]>([]);
  const [instancesError, setInstancesError] = useState<string | null>(null);
  const [datasetsError, setDatasetsError] = useState<string | null>(null);
  const [fetchKey, setFetchKey] = useState(0);

  const s = useRunConfigStore();
  const trainingStatus = useTrainingStore((st) => st.status);

  // Derived values
  const instCfg = s.instanceConfig as Record<string, unknown> | undefined;
  const vramEstimateGb = useVRAMEstimate(
    s.instanceArchitecture ?? "",
    s.batchSize,
    s.patchSize,
    s.fp16 ? "fp16" : "fp32",
    s.instanceScale ?? 4,
    instCfg,
    s.gradientCheckpointing === "auto" ? s.instanceArchitecture === "swinir" : s.gradientCheckpointing === "true"
  );
  const timeEstimateHours = useTimeEstimate(
    s.schedule.totalEpochs,
    s.selectedDatasetPairs ?? 0,
    s.batchSize,
    gpuTotalVramGb ?? 0
  );
  const { errors, warnings } = useConfigValidation(
    {
      instance: s.selectedInstance,
      dataset: s.selectedDataset,
      architecture: s.instanceArchitecture,
      scale: s.instanceScale,
      batchSize: s.batchSize,
      patchSize: s.patchSize,
      fp16: s.fp16,
      learningRate: s.learningRate,
      totalEpochs: s.schedule.totalEpochs,
      lossConfig: s.lossConfig,
      validationEnabled: s.validationEnabled,
    },
    gpuTotalVramGb,
    vramEstimateGb
  );

  const refreshLists = useCallback(() => setFetchKey((k) => k + 1), []);

  // Fetch GPU VRAM on mount
  useEffect(() => {
    (async () => {
      try {
        const { getEnv } = await import("../../lib/api");
        const env = await getEnv();
        if (env.vram_total_mb) {
          useUiStore.getState().setGpuTotalVramGb(env.vram_total_mb / 1024);
        }
      } catch { console.warn("getEnv failed in training setup"); }
    })();
  }, []);

  // Fetch instances
  useEffect(() => {
    (async () => {
      try {
        const { listInstances } = await import("../../lib/api");
        const list = await listInstances();
        setInstances(list.map((i: { name: string; architecture: string | null }) => ({
          value: i.name,
          label: `${i.name}${i.architecture ? ` (${i.architecture})` : ""}`,
          architecture: i.architecture,
        })));
        setInstancesError(null);
        const storedInstance = useRunConfigStore.getState().selectedInstance;
        if (storedInstance && !list.some((i: { name: string }) => i.name === storedInstance)) {
          useRunConfigStore.getState().setSelectedInstance(null);
        }
      } catch (e) {
        setInstances([]);
        setInstancesError(e instanceof Error ? e.message : String(e));
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceReady, fetchKey]);

  // Fetch datasets
  useEffect(() => {
    (async () => {
      try {
        const { listDatasets } = await import("../../lib/api");
        const list = await listDatasets();
        setDatasets(list.map((d: { name: string; path: string; num_pairs: number; scale: number }) => ({
          value: d.name,
          label: `${d.name} (${d.scale}× · ${d.num_pairs} pairs)`,
          path: d.path,
          pairs: d.num_pairs,
          scale: d.scale,
        })));
        setDatasetsError(null);
        const storedDataset = useRunConfigStore.getState().selectedDataset;
        if (storedDataset) {
          const match = list.find((d: { name: string }) => d.name === storedDataset);
          if (match) {
            useRunConfigStore.getState().setSelectedDatasetPath(match.path);
            useRunConfigStore.getState().setSelectedDatasetPairs(match.num_pairs);
          } else {
            useRunConfigStore.getState().setSelectedDataset(null);
            useRunConfigStore.getState().setSelectedDatasetPath(null);
            useRunConfigStore.getState().setSelectedDatasetPairs(null);
          }
        }
      } catch (e) {
        setDatasets([]);
        setDatasetsError(e instanceof Error ? e.message : String(e));
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceReady, fetchKey]);

  // Re-hydrate instance details when selectedInstance changes
  const prevInstanceRef = useRef(useRunConfigStore.getState().selectedInstance);
  const selInst = useRunConfigStore((st) => st.selectedInstance);
  useEffect(() => {
    const name = selInst;
    const changed = name !== prevInstanceRef.current;
    prevInstanceRef.current = name;
    const st = useRunConfigStore.getState();
    if (!name) {
      st.setInstanceArchitecture(null);
      st.setInstanceScale(null);
      st.setInstanceConfig(null);
      st.setInstanceVersions([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { getInstance, getInstanceVersions } = await import("../../lib/api");
        const inst = await getInstance(name);
        if (cancelled) return;
        const cur = useRunConfigStore.getState();
        cur.setInstanceArchitecture(inst.architecture);
        cur.setInstanceScale(inst.scale ?? null);
        cur.setInstanceConfig(inst.config ?? null);
        const versions = await getInstanceVersions(name);
        if (cancelled) return;
        const available = versions.filter((v: { has_weights?: boolean }) => v.has_weights !== false);
        const versionList = available.map((v: { tag: string }) => ({ tag: v.tag, path: "" }));
        const cur2 = useRunConfigStore.getState();
        cur2.setInstanceVersions(versionList);
        if (changed && cur2.resumeFrom === null && versionList.length > 0) {
          cur2.setResumeFrom("latest");
        }
      } catch {
        if (cancelled) return;
        const cur = useRunConfigStore.getState();
        cur.setInstanceArchitecture(null);
        cur.setInstanceScale(null);
        cur.setInstanceConfig(null);
        cur.setInstanceVersions([]);
        cur.setSelectedInstance(null);
      }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selInst]);

  const selectedInstanceMeta = instances.find((i) => i.value === s.selectedInstance);
  const selectedDatasetMeta = datasets.find((d) => d.value === s.selectedDataset);
  const scaleMismatch = !!(s.instanceScale && selectedDatasetMeta && selectedDatasetMeta.scale !== s.instanceScale);

  const canStart = !!s.selectedInstance && !!s.selectedDataset;

  return (
    <div className="training-layout">
      {/* MAIN CONTENT */}
      <div className="training-main">
        {/* Model & Data — always open, not collapsible */}
        <Panel title="Model & Data" icon={<><IconCpu size={13} /><IconDatabase size={13} /></>}>
          <ModelDataSection
            instances={instances}
            instancesError={instancesError}
            datasets={datasets}
            datasetsError={datasetsError}
            onRefresh={refreshLists}
            gpuVramGb={gpuTotalVramGb}
            selectedInstanceMeta={selectedInstanceMeta}
            selectedDatasetMeta={selectedDatasetMeta}
            scaleMismatch={scaleMismatch}
          />
        </Panel>

        {/* Hyperparameters */}
        <Panel title="Hyperparameters" icon={<IconSliders size={13} />}>
          <HyperparamsSection
            gpuVramGb={gpuTotalVramGb}
            vramEstimateGb={vramEstimateGb}
          />
        </Panel>

        {/* Loss Function — visual builder */}
        <Panel title="Loss Function" icon={<IconSliders size={13} />}>
          <LossSection
            instanceArchitecture={s.instanceArchitecture}
          />
        </Panel>

        {/* Schedule */}
        <Panel title="Schedule" icon={<IconSliders size={13} />}>
          <ScheduleSection />
        </Panel>

        {/* Advanced — collapsed by default */}
        <CollapsibleSection
          title="Advanced"
          icon={<IconSettings size={13} />}
          defaultOpen={false}
        >
          <AdvancedSection
            customConfigPath={""}
            onCustomConfigPath={() => {}}
          />
        </CollapsibleSection>
      </div>

      {/* INSPECTOR (320px) */}
      <div className="training-inspector">
        <RunSummaryCard
          config={{
            epochs: s.schedule.totalEpochs,
            batchSize: s.batchSize,
            learningRate: s.learningRate,
            patchSize: s.patchSize,
            fp16: s.fp16,
            architecture: s.instanceArchitecture,
            datasetPairs: s.selectedDatasetPairs,
          }}
          gpuVramGb={gpuTotalVramGb}
          estimatedVramGb={vramEstimateGb}
          estimatedTimeHours={timeEstimateHours}
          warnings={warnings}
        />

        <GPUMonitorCard
          vramTotal={gpuTotalVramGb ?? 0}
          vramUsed={0}
          gpuUtil={0}
          gpuTemp={0}
          gpuPower={0}
        />

        <ResumeCard
          resumeFrom={s.resumeFrom}
          checkpoints={s.instanceVersions.map(v => v.tag)}
          onChange={(v) => s.setResumeFrom(v)}
          precision={s.fp16 ? "fp16" : "fp32"}
          onPrecisionChange={(v) => s.setFp16(v === "fp16")}
          workers={s.numWorkers}
          onWorkersChange={(v) => s.setNumWorkers(v)}
        />

        <StartTrainingButton
          disabled={!canStart}
          loading={trainingStatus !== "idle"}
          warnings={warnings}
          onClick={async () => {
            // Launch training - handled by TrainingSidebar logic
            const { startTraining } = await import("../../lib/api");
            const res = await startTraining({
              model_name: s.instanceArchitecture ?? "",
              instance: s.selectedInstance ?? "",
              dataset: s.selectedDataset ?? "",
              resume: s.resumeFrom ?? undefined,
              config: undefined,
              device: s.device === "auto" ? undefined : s.device,
              batch_size: s.batchSize,
              learning_rate: s.learningRate,
              max_epochs: s.schedule.totalEpochs,
              patch_size: s.patchSize,
              fp16: s.fp16 || undefined,
              seed: s.seed,
              weight_decay: s.weightDecay,
              betas: s.betas,
              num_workers: s.numWorkers,
              save_per_epoch: s.schedule.saveEvery,
              validation_enabled: s.validationEnabled,
              validation_split: s.validationSplit,
              validation_split_seed: s.validationSplitSeed,
              validation_full_image_limit: s.validationFullImageLimit,
              validation_dataset: s.selectedValidationDataset ?? undefined,
              metrics_frequency: s.metricsFrequency,
              write_metrics_file: s.writeMetricsFile,
              benchmark_warmup: s.benchmarkWarmup,
              losses: s.lossConfig,
              warmup_steps: s.schedule.warmupSteps,
              gradient_checkpointing: s.gradientCheckpointing,
            });

            useTrainingStore.getState().reset();
            useTrainingStore.getState().setActiveRun(res.job_id);
            useTrainingStore.getState().setActiveRunDir(res.run_id ?? null);
            useTrainingStore.getState().setStatus("running");
            useTrainingStore.getState().setStage("starting");
            useTrainingStore.getState().setLaunchConfig({
              totalEpochs: s.schedule.totalEpochs,
              batchSize: s.batchSize,
              learningRate: s.learningRate,
              fp16: s.fp16,
              patchSize: s.patchSize,
              validationEnabled: s.validationEnabled,
            });
            useUiStore.getState().setActiveTab("metrics");
          }}
          onValidate={() => ({ errors, warnings })}
        />
      </div>
    </div>
  );
}