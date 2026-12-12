import type { DatasetInfo, DatasetInspectInfo, DatasetFinalizeParams, HealthReport, JobAccepted, JobStatus, WorkspaceInfo, TrainParams, TrainLossConfig, InferParams, EnvInfo, VramProbeResult, DatasetBuildParams, DatasetValidateParams, DatasetHealthParams, DatasetMergeParams, ModelInstance, ModelVersion, ModelRuns, CheckpointEntry } from "./api-types";

let BASE_URL = "http://localhost:8765";

export async function initApiUrl(): Promise<void> {
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    BASE_URL = await invoke<string>("get_server_url");
  } catch {
    // Running in browser dev mode — Vite proxy handles /api/*
  }
}

export function getBaseUrl(): string {
  return BASE_URL;
}

let _recovering503 = false;

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    if (res.status === 503 && !_recovering503 && path !== "/api/workspace/init") {
      _recovering503 = true;
      try {
        const { parentFromProjFile } = await import("./path");
        const project = (await import("../store/projectStore")).useProjectStore.getState().project;
        if (project) {
          const projectDir = parentFromProjFile(project.filePath);
          const initRes = await fetch(`${BASE_URL}/api/workspace/init`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: projectDir }),
          });
          if (initRes.ok) {
            (await import("../store/uiStore")).useUiStore.getState().setWorkspaceReady(true);
            return request<T>(method, path, body);
          }
        }
      } catch {
        // re-init failed — fall through to original error
      } finally {
        _recovering503 = false;
      }
    }
    const text = await res.text();
    throw new Error(`API ${method} ${path} ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// ── Workspace ───────────────────────────────────────────────────────────

export const getWorkspace = () => request<WorkspaceInfo>("GET", "/api/workspace");
export const initWorkspace = (path?: string) => request<WorkspaceInfo>("POST", "/api/workspace/init", { path });

// ── Models ──────────────────────────────────────────────────────────────

export const listModels = () => request<{ name: string }[]>("GET", "/api/models");
export const listInstances = () => request<ModelInstance[]>("GET", "/api/models/instances");
export const getInstance = (name: string) => request<ModelInstance>("GET", `/api/models/instances/${name}`);
export const getInstanceVersions = (name: string) => request<ModelVersion[]>("GET", `/api/models/instances/${encodeURIComponent(name)}/versions`);
export const deleteInstance = (name: string) => request<{ deleted: string }>("DELETE", `/api/models/instances/${encodeURIComponent(name)}`);
export const deleteVersion = (instance: string, tag: string) =>
  request<{ deleted: string }>("DELETE", `/api/models/instances/${encodeURIComponent(instance)}/versions/${encodeURIComponent(tag)}`);
export const createInstance = (name: string, architecture: string, config: Record<string, unknown>) =>
  request<ModelInstance>("POST", "/api/models/instances", { name, architecture, config });

// ── Training ────────────────────────────────────────────────────────────

export const startTraining = (params: TrainParams) => request<JobAccepted>("POST", "/api/train/start", params);
export const validateDataset = (params: { dataset: string }) => request<{ valid: boolean; problems: string[] }>("POST", "/api/train/validate-dataset", params);
export const estimateTrainingVram = (params: {
  model_name: string;
  config?: Record<string, unknown>;
  batch_size: number;
  patch_size: number;
  dtype?: string;
  scale?: number;
  gradient_checkpointing?: string;
  loss_config?: TrainLossConfig;
  loss_bf16?: boolean;
}) => request<VramProbeResult>("POST", "/api/train/estimate-vram", params);
export const listDatasets = (scale?: number) => {
  const qs = scale !== undefined ? `?scale=${scale}` : "";
  return request<DatasetInfo[]>("GET", `/api/datasets${qs}`);
};

// ── Inference ───────────────────────────────────────────────────────────

export const startInference = (params: InferParams) => request<JobAccepted>("POST", "/api/infer/start", params);
export const startBatchInference = (params: InferParams & { input_dir: string; recursive?: boolean; pattern?: string }) => request<{ job_ids: string[] }>("POST", "/api/infer/batch", params);

/**
 * Platform Pictures directory (e.g. `~/Pictures` on Linux/macOS,
 * `C:\Users\<user>\Pictures` on Windows). Falls back to `""` in the
 * browser (non-Tauri) dev mode.
 */
export async function defaultOutputDir(): Promise<string> {
  try {
    const { pictureDir } = await import("@tauri-apps/api/path");
    return await pictureDir();
  } catch {
    return "";
  }
}

// ── Datasets ────────────────────────────────────────────────────────────

export const buildDataset = (params: DatasetBuildParams) => request<JobAccepted>("POST", "/api/datasets/build", params);
export const inspectDataset = (params: { path: string }) => request<DatasetInspectInfo>("POST", "/api/datasets/inspect", params);
export const finalizeDataset = (params: DatasetFinalizeParams) =>
  request<{ path: string; scale: number; num_pairs: number }>("POST", "/api/datasets/finalize", params);
export const validateDatasetPath = (params: DatasetValidateParams) => request<{ valid: boolean; problems: string[]; num_pairs: number }>("POST", "/api/datasets/validate", params);
export const startValidateDataset = (params: DatasetValidateParams) => request<JobAccepted>("POST", "/api/datasets/validate-async", params);
export const healthCheck = (params: DatasetHealthParams) => request<JobAccepted>("POST", "/api/datasets/health", params);
export const getDatasetHealth = (path: string) => request<HealthReport | null>("GET", `/api/datasets/health?path=${encodeURIComponent(path)}`);
export const mergeDatasets = (params: DatasetMergeParams) => request<JobAccepted>("POST", "/api/datasets/merge", params);
export const pruneDatasetFiles = (params: { path: string; files: string[] }) => request<JobAccepted>("POST", "/api/datasets/prune", params);
export const deleteDataset = (name: string) =>
  request<{ deleted: string }>("DELETE", `/api/datasets/${encodeURIComponent(name)}`);

export function getDatasetImageUrl(datasetName: string, kind: "hr" | "lr", index: number): string {
  return `${BASE_URL}/api/datasets/${encodeURIComponent(datasetName)}/image?kind=${kind}&index=${index}`;
}

// ── Jobs ────────────────────────────────────────────────────────────────

export const listJobs = () => request<{ jobs: JobStatus[] }>("GET", "/api/jobs");
export const getJobStatus = (jobId: string) => request<JobStatus>("GET", `/api/jobs/${jobId}`);
export const cancelJob = (jobId: string) => request<{ status: string }>("POST", `/api/jobs/${jobId}/cancel`);

// ── Runs ────────────────────────────────────────────────────────────────

export const listRuns = () => request<ModelRuns[]>("GET", "/api/runs");
export const listRunCheckpoints = (instance: string, runId: string) =>
  request<CheckpointEntry[]>("GET", `/api/runs/${encodeURIComponent(instance)}/${encodeURIComponent(runId)}/checkpoints`);
export const deleteRun = (instance: string, runId: string) =>
  request<{ deleted: string }>("DELETE", `/api/runs/${encodeURIComponent(instance)}/${encodeURIComponent(runId)}`);

// ── Env ─────────────────────────────────────────────────────────────────

export const getEnv = () => request<EnvInfo>("GET", "/api/env");