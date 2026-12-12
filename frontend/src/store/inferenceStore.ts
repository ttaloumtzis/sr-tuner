import { create } from "zustand";
import type { InferenceResult } from "../lib/api-types";

export type InferenceStatus = "idle" | "running" | "done" | "error";
export type InferenceMode = "single" | "batch" | "compare";

export interface QualityMetrics {
  psnr?: number;
  ssim?: number;
  lpips?: number;
  timeMs?: number;
  vramGb?: number;
}

export interface BatchItem {
  id: string;
  inputPath: string;
  outputPath: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  progress: number;
  metrics?: QualityMetrics;
  error?: string;
  startTime?: number;
  endTime?: number;
}

export interface CompareModelConfig {
  instance: string | null;
  version: string | null;
  modelPath: string | null;
  inputPath: string | null;
  outputPath: string | null;
  previewPath: string | null;  // NEW: for preview images in compare mode
  metrics?: QualityMetrics;
  label: string;
}

interface InferenceState {
  // Mode
  mode: InferenceMode;
  setMode: (mode: InferenceMode) => void;

  // Model (shared)
  instance: string | null;
  version: string | null;
  modelPath: string | null;
  preselectedInstance: string | null;
  preselectedCheckpointPath: string | null;
  checkpointRunId: string | null;
  checkpointRunLabel: string | null;

  // Single mode
  inputPath: string | null;
  gtPath: string | null;
  outputDir: string;
  outputFormat: "png" | "jpeg" | "webp" | "tiff";
  tileSize: number;
  overlap: number;
  device: "auto" | "cuda" | "cpu";
  fp16: boolean;

  // Batch mode
  batchInputDir: string | null;
  batchRecursive: boolean;
  batchPattern: string;
  batchItems: BatchItem[];
  batchRunning: boolean;

  // Compare mode
  modelA: CompareModelConfig;
  modelB: CompareModelConfig;
  compareViewMode: "side-by-side" | "slider" | "difference";
  setCompareViewMode: (mode: "side-by-side" | "slider" | "difference") => void;

  // Results
  activeJobId: string | null;
  activeJobIdB: string | null;
  status: InferenceStatus;
  resultImage: string | null;
  resultMetrics: QualityMetrics | null;
  result: InferenceResult | null;
  tileProgress: { current: number; total: number };
  errorMsg: string | null;

  // Actions
  setInputPath: (path: string | null) => void;
  setGtPath: (path: string | null) => void;
  setPreselectedCheckpointPath: (path: string | null) => void;
  setPreselectedInstance: (name: string | null) => void;
  setInstance: (name: string | null) => void;
  setVersion: (version: string | null) => void;
  setModelPath: (path: string | null) => void;
  setCheckpointContext: (runId: string | null, runLabel: string | null) => void;
  setOutputDir: (dir: string) => void;
  setOutputFormat: (fmt: "png" | "jpeg" | "webp" | "tiff") => void;
  setTileSize: (size: number) => void;
  setOverlap: (overlap: number) => void;
  setDevice: (device: "auto" | "cuda" | "cpu") => void;
  setFp16: (v: boolean) => void;
  setBatchInputDir: (dir: string | null) => void;
  setBatchRecursive: (v: boolean) => void;
  setBatchPattern: (pattern: string) => void;
  addBatchItems: (files: File[]) => void;
  removeBatchItem: (id: string) => void;
  clearBatch: () => void;
  updateBatchItem: (id: string, updates: Partial<BatchItem>) => void;
  setBatchRunning: (v: boolean) => void;
  setModelA: (config: Partial<CompareModelConfig>) => void;
  setModelB: (config: Partial<CompareModelConfig>) => void;
  setStatus: (status: InferenceStatus) => void;
  setActiveJobId: (jobId: string | null) => void;
  setErrorMsg: (msg: string | null) => void;
  setTileProgress: (done: number, total: number) => void;
  setResult: (result: InferenceResult | null) => void;
  setResultImage: (path: string | null) => void;
  setResultMetrics: (metrics: QualityMetrics | null) => void;
  resetRun: () => void;
}

const DEFAULT_COMPARE_MODEL: CompareModelConfig = {
  instance: null,
  version: null,
  modelPath: null,
  inputPath: null,
  outputPath: null,
  previewPath: null,
  metrics: undefined,
  label: "",
};

export const useInferenceStore = create<InferenceState>((set) => ({
  // Mode
  mode: "single",
  setMode: (mode) => set({ mode }),

  // Model (shared)
  instance: null,
  version: null,
  modelPath: null,
  preselectedCheckpointPath: null,
  preselectedInstance: null,
  checkpointRunId: null,
  checkpointRunLabel: null,

  // Single mode
  inputPath: null,
  gtPath: null,
  outputDir: "",
  outputFormat: "png",
  tileSize: 0,
  overlap: 64,
  device: "auto",
  fp16: true,

  // Batch mode
  batchInputDir: null,
  batchRecursive: true,
  batchPattern: "*.png,*.jpg,*.jpeg,*.webp",
  batchItems: [],
  batchRunning: false,
  batchPaused: false,

  // Compare mode
  modelA: { ...DEFAULT_COMPARE_MODEL, label: "Model A" },
  modelB: { ...DEFAULT_COMPARE_MODEL, label: "Model B" },
  compareViewMode: "side-by-side",
  setCompareViewMode: (mode) => set({ compareViewMode: mode }),

  // Results
  activeJobId: null,
  activeJobIdB: null,
  status: "idle",
  resultImage: null,
  resultMetrics: null,
  result: null,
  tileProgress: { current: 0, total: 0 },
  errorMsg: null,

  // Actions
  setInputPath: (inputPath) => set({ inputPath }),
  setGtPath: (gtPath) => set({ gtPath }),
  setPreselectedCheckpointPath: (path) => set({ preselectedCheckpointPath: path }),
  setPreselectedInstance: (name) => set({ preselectedInstance: name }),
  setInstance: (instance) => set({ instance, version: null }),
  setVersion: (version) => set({ version }),
  setModelPath: (modelPath) => set({ modelPath }),
  setCheckpointContext: (checkpointRunId, checkpointRunLabel) =>
    set({ checkpointRunId, checkpointRunLabel }),
  setOutputDir: (outputDir) => set({ outputDir }),
  setOutputFormat: (outputFormat) => set({ outputFormat }),
  setTileSize: (tileSize) => set({ tileSize }),
  setOverlap: (overlap) => set({ overlap }),
  setDevice: (device) => set({ device }),
  setFp16: (fp16) => set({ fp16 }),
  setBatchInputDir: (batchInputDir) => set({ batchInputDir }),
  setBatchRecursive: (batchRecursive) => set({ batchRecursive }),
  setBatchPattern: (batchPattern) => set({ batchPattern }),
  addBatchItems: (files) =>
    set((state) => {
      const newItems: BatchItem[] = files.map((file) => ({
        id: crypto.randomUUID(),
        inputPath: file.name, // Will be resolved to full path by backend
        outputPath: "",
        status: "pending",
        progress: 0,
      }));
      return { batchItems: [...state.batchItems, ...newItems] };
    }),
  removeBatchItem: (id) =>
    set((state) => ({
      batchItems: state.batchItems.filter((item) => item.id !== id),
    })),
  clearBatch: () => set({ batchItems: [] }),
  updateBatchItem: (id, updates) =>
    set((state) => ({
      batchItems: state.batchItems.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      ),
    })),
  setBatchRunning: (batchRunning) => set({ batchRunning }),
  setModelA: (config) =>
    set((state) => ({ modelA: { ...state.modelA, ...config } })),
  setModelB: (config) =>
    set((state) => ({ modelB: { ...state.modelB, ...config } })),
  setStatus: (status) => set({ status }),
  setActiveJobId: (activeJobId) => set({ activeJobId }),
  setActiveJobIdB: (activeJobIdB) => set({ activeJobIdB }),
  setErrorMsg: (errorMsg) => set({ errorMsg }),
  setTileProgress: (tilesDone, tilesTotal) =>
    set({ tileProgress: { current: tilesDone, total: tilesTotal } }),
  setResultImage: (resultImage) => set({ resultImage }),
  setResultMetrics: (resultMetrics) => set({ resultMetrics }),
  setResult: (result) =>
    set({
      result,
      resultImage: result?.output ?? null,
      resultMetrics: result?.metrics || result?.inference_time_ms != null
        ? {
            psnr: result.metrics?.psnr ?? undefined,
            ssim: result.metrics?.ssim ?? undefined,
            lpips: result.metrics?.lpips ?? undefined,
            timeMs: result.inference_time_ms ?? undefined,
            vramGb: undefined,
          }
        : null,
    }),
  resetRun: () =>
    set({
      status: "idle",
      activeJobId: null,
      activeJobIdB: null,
      errorMsg: null,
      tileProgress: { current: 0, total: 0 },
      resultImage: null,
      resultMetrics: null,
      result: null,
    }),
}));