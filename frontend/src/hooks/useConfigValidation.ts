import { useMemo } from "react";
import type { TrainLossConfig } from "../lib/api-types";

interface Config {
  instance: string | null;
  dataset: string | null;
  architecture: string | null;
  scale: number | null;
  batchSize: number;
  patchSize: number;
  fp16: boolean;
  learningRate: number;
  totalEpochs: number;
  lossConfig: TrainLossConfig;
  validationEnabled: boolean;
}

export function useConfigValidation(
  config: Config,
  gpuVramGb: number | null,
  estimatedVramGb: number
): { errors: string[]; warnings: string[] } {
  return useMemo(() => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Required fields
    if (!config.instance) errors.push("Select a model instance");
    if (!config.dataset) errors.push("Select a training dataset");

    // VRAM validation
    if (gpuVramGb && estimatedVramGb > gpuVramGb - 1.0) {
      warnings.push(`Estimated VRAM (${estimatedVramGb.toFixed(1)} GB) exceeds GPU capacity (${gpuVramGb.toFixed(0)} GB) — may OOM`);
    }

    // Batch * patch^2 heuristic
    const pixelBudget = config.batchSize * config.patchSize * config.patchSize;
    if (pixelBudget > 16 * 128 * 128) { // ~26M pixels baseline
      warnings.push(`Batch ${config.batchSize} × Patch ${config.patchSize}² (${(pixelBudget / 1e6).toFixed(1)}M px) may exceed VRAM`);
    }

    // GAN loss + non-RRDB architecture
    const hasAdversarial = Object.values(config.lossConfig).some((e) => e.type === "gan");
    if (hasAdversarial && config.architecture && !config.architecture.toLowerCase().includes("rrdb")) {
      warnings.push("Adversarial (GAN) loss requires RRDB-ESRGAN architecture");
    }

    // Learning rate check
    if (config.learningRate > 1e-3) {
      warnings.push("Learning rate > 1e-3 may cause divergence");
    }

    // Epochs check
    if (config.totalEpochs < 10) {
      warnings.push("Fewer than 10 epochs may underfit");
    }

    // Validation schedule
    if (config.validationEnabled && config.totalEpochs > 20) {
      // This would be better checked against saveEvery but we don't have it here
      // Just a general info
    }

    return { errors, warnings };
  }, [config, gpuVramGb, estimatedVramGb]);
}