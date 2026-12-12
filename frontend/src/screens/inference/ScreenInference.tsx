// §14 Inference Screen — redesigned with three modes
// Tasks: 14.1–14.13

import { useState, useCallback, useEffect, useMemo } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./ScreenInference.css";
import { useInferenceStore, InferenceMode } from "../../store/inferenceStore";
import { useInferenceSSE } from "../../hooks/useInferenceSSE";
import { basename, join } from "../../lib/path";
import { SettingsRail } from "./SettingsRail";
import { ComparisonPanel } from "./ComparisonPanel";
import { BatchQueue } from "./BatchQueue";
import { CompareSettingsPanel } from "./CompareSettingsPanel";
import { Btn } from "../../components/ui/Btn";
import { IconCopy, IconImage, IconLayout, IconAlert } from "../../components/ui/icons";

export function ScreenInference() {
  const store = useInferenceStore();
  const [splitterPct, setSplitterPct] = useState(50);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  useInferenceSSE();

  // Default the save directory to the user's Pictures folder
  useEffect(() => {
    const s = useInferenceStore.getState();
    if (s.outputDir) return;
    (async () => {
      const { defaultOutputDir } = await import("../../lib/api");
      const dir = await defaultOutputDir();
      if (dir) s.setOutputDir(dir);
    })();
  }, []);

  // Mode-specific handlers
  const handleSingleRun = useCallback(async () => {
    const s = useInferenceStore.getState();
    if (!s.inputPath) return;
    if (!s.instance && !s.modelPath) return;

    const stem = basename(s.inputPath).replace(/\.[^.]+$/, "");
    const output = join(s.outputDir, `${stem}_sr.${s.outputFormat}`);

    store.resetRun();

    try {
      const { startInference } = await import("../../lib/api");
      const res = await startInference({
        input: s.inputPath,
        output,
        gt: s.gtPath ?? undefined,
        format: s.outputFormat,
        tile: s.tileSize,
        overlap: s.overlap,
        device: s.device,
        fp16: s.fp16,
        ...(s.version
          ? { instance: s.instance ?? undefined, version: s.version }
          : s.modelPath
            ? { model: s.modelPath, ...(s.instance ? { instance: s.instance } : {}) }
            : {}),
      });
      store.setActiveJobId(res.job_id);
      store.setStatus("running");
      store.setTileProgress(0, 0);
    } catch (err) {
      store.setErrorMsg(err instanceof Error ? err.message : String(err));
      store.setStatus("error");
    }
  }, [store]);

  const handleBatchRun = useCallback(async () => {
    const s = useInferenceStore.getState();
    if (!s.batchInputDir) return;
    if (!s.instance && !s.modelPath) return;
    if (!s.batchItems.length) return;

    store.resetRun();
    store.setBatchRunning(true);

    try {
      const { startBatchInference } = await import("../../lib/api");
      const res = await startBatchInference({
        input_dir: s.batchInputDir,
        output_dir: s.outputDir,
        format: s.outputFormat,
        recursive: s.batchRecursive,
        pattern: s.batchPattern,
        tile: s.tileSize,
        overlap: s.overlap,
        device: s.device,
        fp16: s.fp16,
        ...(s.version
          ? { instance: s.instance ?? undefined, version: s.version }
          : s.modelPath
            ? { model: s.modelPath, ...(s.instance ? { instance: s.instance } : {}) }
            : {}),
      } as any);
      // Backend returns job_ids array - update batch items with job IDs
      store.setActiveJobId(res.job_ids[0]);
      store.setStatus("running");
    } catch (err) {
      store.setErrorMsg(err instanceof Error ? err.message : String(err));
      store.setStatus("error");
      store.setBatchRunning(false);
    }
  }, [store]);

  const handleCompareRun = useCallback(async () => {
    const s = useInferenceStore.getState();
    // Run both models sequentially
    const runModel = async (model: "A" | "B") => {
      const m = model === "A" ? s.modelA : s.modelB;
      if (!m.inputPath) return;
      if (!m.instance && !m.modelPath) return;

      const stem = basename(m.inputPath).replace(/\.[^.]+$/, "");
      const output = join(s.outputDir, `${stem}_sr_${model.toLowerCase()}.${s.outputFormat}`);

      try {
        const { startInference } = await import("../../lib/api");
        const res = await startInference({
          input: m.inputPath,
          output,
          format: s.outputFormat,
          tile: s.tileSize,
          overlap: s.overlap,
          device: s.device,
          fp16: s.fp16,
          ...(m.version
            ? { instance: m.instance ?? undefined, version: m.version }
            : m.modelPath
              ? { model: m.modelPath, ...(m.instance ? { instance: m.instance } : {}) }
              : {}),
        });
        return { model, jobId: res.job_id, output };
      } catch (err) {
        throw err;
      }
    };

    store.resetRun();
    store.setStatus("running");

    try {
      const results = await Promise.all([runModel("A"), runModel("B")]);
      const resultA = results[0];
      if (resultA) store.setActiveJobId(resultA.jobId);
      // Store compare job IDs for tracking
    } catch (err) {
      store.setErrorMsg(err instanceof Error ? err.message : String(err));
      store.setStatus("error");
    }
  }, [store]);

  const handleCancel = useCallback(async () => {
    const s = useInferenceStore.getState();
    if (s.activeJobId) {
      try {
        const { cancelJob } = await import("../../lib/api");
        await cancelJob(s.activeJobId);
      } catch {
        // backend may have already finished
      }
    }
    store.resetRun();
    store.setBatchRunning(false);
  }, []);

  const handleBatchPause = useCallback(() => {
    const s = useInferenceStore.getState();
    if (s.batchRunning) {
      // TODO: implement pause
    } else {
      // TODO: implement resume
    }
  }, []);

  const handleBatchCancel = useCallback(() => {
    handleCancel();
  }, [handleCancel]);

  const handleBatchRetry = useCallback((index: number) => {
    const s = useInferenceStore.getState();
    const item = s.batchItems[index];
    if (!item) return;
    store.updateBatchItem(item.id, { status: "pending", progress: 0, error: undefined });
    // TODO: re-queue this item
  }, [store]);

  const handleBatchRemove = useCallback((index: number) => {
    const s = useInferenceStore.getState();
    const item = s.batchItems[index];
    if (!item) return;
    store.removeBatchItem(item.id);
  }, [store]);

  // Shared config for compare mode
  const sharedConfig = {
    outputFormat: store.outputFormat,
    tileSize: store.tileSize,
    overlap: store.overlap,
    device: store.device,
    fp16: store.fp16,
  };

  const handleSharedChange = useCallback((key: string, value: any) => {
    switch (key) {
      case "outputFormat": store.setOutputFormat(value); break;
      case "tileSize": store.setTileSize(value); break;
      case "overlap": store.setOverlap(value); break;
      case "device": store.setDevice(value); break;
      case "fp16": store.setFp16(value); break;
    }
  }, [store]);

  // ── Keyboard shortcuts (inference.md §5) ──
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const ctrlOrCmd = isMac ? e.metaKey : e.ctrlKey;

      // Ctrl/Cmd + O — Open input
      if (ctrlOrCmd && e.key === "o" && !e.shiftKey) {
        e.preventDefault();
        // Handled by DropZone browse buttons; no-op here
      }

      // Ctrl/Cmd + Shift + O — Open output folder
      if (ctrlOrCmd && e.key === "o" && e.shiftKey) {
        e.preventDefault();
        if (store.outputDir) {
          try {
            invoke("open_in_file_manager", { path: store.outputDir });
          } catch { /* browser mode */ }
        }
      }

      // Ctrl/Cmd + Enter — Run inference / Start batch / Run compare
      if (ctrlOrCmd && e.key === "Enter") {
        e.preventDefault();
        if (store.mode === "single") handleSingleRun();
        else if (store.mode === "batch") handleBatchRun();
        else if (store.mode === "compare") handleCompareRun();
      }

      // Ctrl/Cmd + Shift + C — Switch to Compare mode
      if (ctrlOrCmd && e.key === "c" && e.shiftKey) {
        e.preventDefault();
        store.setMode("compare");
      }

      // Escape — Cancel running job
      if (e.key === "Escape") {
        e.preventDefault();
        handleCancel();
      }

      // ? / Shift+? — Show keyboard shortcuts help
      if (e.key === "?") {
        e.preventDefault();
        setShowShortcutsHelp((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [store, handleSingleRun, handleBatchRun, handleCompareRun, handleCancel]);

  // Compute canRun for each mode
  const canRunSingle = useMemo(() =>
    !!store.inputPath && (!!store.instance || !!store.modelPath) && !!store.outputDir && store.status !== "running",
    [store.inputPath, store.instance, store.modelPath, store.outputDir, store.status]
  );

  const canRunBatch = useMemo(() =>
    !!store.batchInputDir && (!!store.instance || !!store.modelPath) && !!store.outputDir && store.batchItems.length > 0 && !store.batchRunning,
    [store.batchInputDir, store.instance, store.modelPath, store.outputDir, store.batchItems, store.batchRunning]
  );

  const canRunCompare = useMemo(() =>
    !!store.modelA.inputPath && !!store.modelB.inputPath &&
    ((!!store.modelA.instance || !!store.modelA.modelPath) && (!!store.modelB.instance || !!store.modelB.modelPath)) &&
    !!store.outputDir && store.status !== "running",
    [store.modelA, store.modelB, store.outputDir, store.status]
  );

  // Render mode-specific content
  const renderSettings = () => {
    switch (store.mode) {
      case "single":
        return (
          <SettingsRail
            onRun={handleSingleRun}
            onCancel={handleCancel}
            canRun={canRunSingle}
          />
        );
      case "batch":
        return (
          <SettingsRail
            onRun={handleBatchRun}
            onCancel={handleBatchCancel}
            canRun={canRunBatch}
            batchMode
          />
        );
      case "compare":
        return (
          <CompareSettingsPanel
            sharedConfig={sharedConfig}
            onSharedChange={handleSharedChange}
            modelA={store.modelA}
            modelB={store.modelB}
            onModelAChange={store.setModelA}
            onModelBChange={store.setModelB}
            onRunA={handleCompareRun}
            onRunB={handleCompareRun}
            running={store.status === "running"}
            canRunA={canRunCompare}
            canRunB={canRunCompare}
          />
        );
    }
  };

  const renderStage = () => {
    switch (store.mode) {
      case "single":
        return (
          <div className="si-stage">
            <ComparisonPanel
              mode="single"
              splitterPct={splitterPct}
              onSplitterPctChange={setSplitterPct}
              originalSrc={store.inputPath}
              resultSrc={store.resultImage}
              metrics={store.resultMetrics}
            />
          </div>
        );
      case "batch":
        return (
          <div className="si-stage">
            <BatchQueue
              running={store.batchRunning}
              onPause={handleBatchPause}
              onCancel={handleBatchCancel}
              onRetry={handleBatchRetry}
              onRemove={handleBatchRemove}
            />
          </div>
        );
      case "compare":
        return (
          <div className="si-stage">
            <ComparisonPanel
              mode="compare"
              splitterPct={splitterPct}
              onSplitterPctChange={setSplitterPct}
              viewMode={store.compareViewMode}
              onViewModeChange={store.setCompareViewMode}
              modelA={store.modelA}
              modelB={store.modelB}
            />
          </div>
        );
    }
  };

  // Mode selector
  const modes: { value: InferenceMode; label: string; icon: React.ReactNode }[] = [
    { value: "single", label: "Single", icon: <IconImage size={14} /> },
    { value: "batch", label: "Batch", icon: <IconLayout size={14} /> },
    { value: "compare", label: "Compare", icon: <IconCopy size={14} /> },
  ];

  return (
    <div className="si-layout">
      {/* Mode Selector */}
      <div className="si-mode-selector" style={{ display: "flex", gap: "var(--space-1)", padding: "var(--space-2) var(--space-3)", borderBottom: "1px solid var(--border)", background: "var(--bg1)" }}>
        {modes.map((mode) => (
          <button
            key={mode.value}
            onClick={() => store.setMode(mode.value)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 500,
              color: store.mode === mode.value ? "var(--primary)" : "var(--muted)",
              background: store.mode === mode.value ? "var(--primary-dim)" : "transparent",
              border: "none",
              borderRadius: "var(--radius-sm)",
              cursor: "pointer",
              transition: "all 0.1s",
            }}
          >
            {mode.icon}
            {mode.label}
          </button>
        ))}
      </div>

      {/* Main Grid */}
      <div className="si-grid" style={{
        display: "grid",
        gridTemplateColumns: store.mode === "compare" ? "280px 280px 1fr" : "320px 1fr",
        gap: "var(--space-3)",
        padding: "var(--space-3)",
        height: "calc(100% - 48px)",
        minHeight: 0,
      }}>
        <div className="si-settings" style={{ overflowY: "auto" }}>
          {renderSettings()}
        </div>
        <div className="si-stage" style={{ minWidth: 0 }}>
          {renderStage()}
        </div>
      </div>

      {/* Error banner */}
      {store.status === "error" && store.errorMsg && (
        <div className="si-error-bar">
          <span className="si-error-icon">
            <IconAlert size={14} color="var(--red)" />
          </span>
          <span className="si-error-msg">{store.errorMsg}</span>
          <Btn small color="var(--red)" onClick={() => store.resetRun()}>
            Dismiss
          </Btn>
        </div>
      )}

      {/* Keyboard shortcuts help dialog */}
      {showShortcutsHelp && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 700,
            padding: "var(--space-4)",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowShortcutsHelp(false);
          }}
        >
          <div
            style={{
              background: "var(--bg1)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              padding: "var(--space-5) var(--space-6)",
              maxWidth: 520,
              maxHeight: "85vh",
              overflow: "auto",
              boxShadow: "var(--shadow-xl)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-4)" }}>
              <IconAlert size={20} color="var(--accent)" />
              <span style={{ fontSize: 16, fontWeight: 600, color: "var(--text)" }}>Keyboard Shortcuts</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontFamily: "var(--font-sans)" }}>
              <thead>
                <tr style={{ textAlign: "left", color: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                  <th style={{ padding: "var(--space-2) 0", width: 120 }}>Shortcut</th>
                  <th style={{ padding: "var(--space-2) 0" }}>Action</th>
                  <th style={{ padding: "var(--space-2) 0", width: 100 }}>Mode</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>Ctrl/Cmd + O</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Open input file/folder</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>All</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>Ctrl/Cmd + Shift + O</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Open output folder</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>All</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>Ctrl/Cmd + Enter</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Run inference / Start batch / Run compare</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>Single/Batch/Compare</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>Ctrl/Cmd + Shift + C</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Switch to Compare mode</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>All</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>Escape</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Cancel running job</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>All</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>← / →</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Move comparison slider 1%</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>Compare</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>Shift + ← / →</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Move comparison slider 10%</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>Compare</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>Escape</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Reset slider to 50%</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>Compare</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>1 / 2 / 3</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Switch view mode (side/slider/diff)</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>Compare</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>+ / -</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Zoom image</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>All</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>0</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Reset zoom</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>All</td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--dim)", fontFamily: "var(--font-mono)" }}>?</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--text)" }}>Show this help dialog</td>
                  <td style={{ padding: "var(--space-2) 0", color: "var(--muted)", fontSize: 10 }}>All</td>
                </tr>
              </tbody>
            </table>
            <div style={{ marginTop: "var(--space-4)", textAlign: "right" }}>
              <Btn small onClick={() => setShowShortcutsHelp(false)}>Close</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
