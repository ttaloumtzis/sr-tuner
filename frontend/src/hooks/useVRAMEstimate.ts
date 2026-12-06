import { useMemo } from "react";
import { estimateVramBreakdown, type VramEstimateOptions } from "../lib/vramEstimate";

export function useVRAMEstimate(
  architecture: string,
  batchSize: number,
  patchSize: number,
  precision: "fp32" | "fp16" | "bf16",
  scale: number,
  config?: Record<string, unknown>,
  gradientCheckpointing: boolean = false
): number {
  return useMemo(() => {
    if (!architecture || batchSize <= 0 || patchSize <= 0) return 0;

    const options: VramEstimateOptions = {
      arch: architecture,
      batchSize,
      patchSize,
      fp16: precision !== "fp32",
      scale,
      config,
      gradientCheckpointing,
    };

    const breakdown = estimateVramBreakdown(options);
    return breakdown.totalGb;
  }, [architecture, batchSize, patchSize, precision, scale, config, gradientCheckpointing]);
}