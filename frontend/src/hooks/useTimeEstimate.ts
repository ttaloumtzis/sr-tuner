import { useMemo } from "react";

export function useTimeEstimate(
  epochs: number,
  datasetPairs: number,
  batchSize: number,
  gpuVramGb: number
): number {
  return useMemo(() => {
    if (epochs <= 0 || datasetPairs <= 0 || batchSize <= 0) return 0;

    const itersPerEpoch = Math.ceil(datasetPairs / batchSize);
    const totalIters = itersPerEpoch * epochs;

    // Rough estimate: ~0.5-2 seconds per iteration depending on GPU
    // Base time on GPU VRAM as proxy for GPU tier
    let secPerIter = 1.0;
    if (gpuVramGb >= 24) secPerIter = 0.4;      // High-end (H100, A100, 4090)
    else if (gpuVramGb >= 16) secPerIter = 0.6; // Mid-high (3090, A6000)
    else if (gpuVramGb >= 12) secPerIter = 0.9; // Mid (3080, 4080)
    else if (gpuVramGb >= 8) secPerIter = 1.3;  // Entry (3060, 4060)
    else secPerIter = 2.0;                       // Low-end

    const totalSeconds = totalIters * secPerIter;
    return totalSeconds / 3600; // hours
  }, [epochs, datasetPairs, batchSize, gpuVramGb]);
}