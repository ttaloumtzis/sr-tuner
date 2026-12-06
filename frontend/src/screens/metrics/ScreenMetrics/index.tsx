import { useState, useCallback, useMemo } from "react";
import { useTrainingStore } from "../../../store/trainingStore";
import { ValidationPanel } from "../../../components/metrics/ValidationPanel";
import { HardwarePanel } from "./HardwarePanel";
import { StreamingChart } from "./StreamingChart";
import { ResizableSplit } from "./ResizableSplit";
import { HeaderBand } from "./HeaderBand";
import { Btn } from "../../../components/ui";
import { Icons } from "../../../components/ui/icons";

interface StreamingData {
  lossHistory: number[];
  dLossHistory: (number | null)[];
  totalLossHistory: number[];
  psnrHistory: number[];
  ssimHistory: number[];
  valLossHistory: number[];
  metricEpochs: number[];
  gpuUtilHistory: number[];
  vramPctHistory: number[];
  tempHistory: number[];
  cpuUtilHistory: number[];
  ramPctHistory: number[];
  gpuUtil: number | null;
  vram: number | null;
  vramTotalGb: number | null;
  temp: number | null;
  cpuUtil: number | null;
  ramGb: number | null;
  ramTotalGb: number | null;
  liveLoss: number | null;
  fullPsnrHistory: number[];
  fullSsimHistory: number[];
  fullEpochs: number[];
}

function EmptyChartPlaceholder({ label }: { label: string }) {
  return (
    <div style={{
      flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: 8, color: "var(--dim)",
      background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)",
    }}>
      <Icons.IconActivity size={32} color="var(--border2)" />
      <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--muted)" }}>
        Waiting for {label}…
      </span>
    </div>
  );
}

function ChartWrapper({
  children,
  title,
  seriesInfo,
}: {
  children: React.ReactNode;
  title: string;
  seriesInfo?: React.ReactNode;
}) {
  return (
    <div style={{
      background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)",
      overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0, height: "100%",
    }}>
      <div style={{
        padding: "var(--space-3) var(--space-4)",
        borderBottom: "1px solid var(--border)",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-sans)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          {title}
        </span>
        {seriesInfo && <div style={{ display: "flex", gap: 8, fontSize: 9.5, fontFamily: "var(--font-mono)" }}>{seriesInfo}</div>}
      </div>
      <div style={{ flex: 1, padding: "var(--space-3)", minHeight: 0, overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
}

function KPIRow() {
  const epoch = useTrainingStore((s) => s.epoch);
  const step = useTrainingStore((s) => s.step);
  const totalSteps = useTrainingStore((s) => s.totalSteps);
  const elapsedSec = useTrainingStore((s) => s.elapsedSec);
  const etaSec = useTrainingStore((s) => s.etaSec);
  const psnr = useTrainingStore((s) => s.lastPsnr);
  const ssim = useTrainingStore((s) => s.lastSsim);
  const lpips = useTrainingStore((s) => s.lastLpips);

  const formatTime = (sec: number | null) => {
    if (sec == null) return "—";
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
  };

  const cards = [
    { label: "Epoch", value: epoch != null ? `${epoch}` : "—", variant: "primary" as const },
    { label: "Step", value: step != null && totalSteps != null ? `${step}/${totalSteps}` : "—", variant: "primary" as const },
    { label: "Elapsed", value: formatTime(elapsedSec), variant: "primary" as const },
    { label: "ETA", value: formatTime(etaSec), variant: "primary" as const },
    { label: "PSNR", value: psnr != null ? `${psnr.toFixed(1)} dB` : "—", variant: "success" as const },
    { label: "SSIM", value: ssim != null ? ssim.toFixed(3) : "—", variant: "success" as const },
    { label: "LPIPS", value: lpips != null ? lpips.toFixed(3) : "—", variant: "success" as const },
  ];

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
      gap: "var(--space-3)",
      padding: "var(--space-3) var(--space-4)",
    }}>
      {cards.map((card, i) => (
        <div key={i} style={{
          background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)",
          padding: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-1)",
        }}>
          <span style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {card.label}
          </span>
          <span style={{
            fontSize: 16, fontWeight: 600, fontFamily: "var(--font-mono)",
            color: card.variant === "success" ? "var(--primary)" : "var(--text)",
          }}>
            {card.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ScreenMetrics() {
  const [chartsPaused, setChartsPaused] = useState(false);

  // Get all streaming data
  const streamingData: StreamingData = useTrainingStore((s) => ({
    lossHistory: s.lossHistory,
    dLossHistory: s.dLossHistory,
    totalLossHistory: s.totalLossHistory,
    psnrHistory: s.psnrHistory,
    ssimHistory: s.ssimHistory,
    valLossHistory: s.valLossHistory,
    metricEpochs: s.metricEpochs,
    gpuUtilHistory: s.gpuUtilHistory,
    vramPctHistory: s.vramPctHistory,
    tempHistory: s.tempHistory,
    cpuUtilHistory: s.cpuUtilHistory,
    ramPctHistory: s.ramPctHistory,
    gpuUtil: s.gpuUtil,
    vram: s.vram,
    vramTotalGb: s.vramTotalGb,
    temp: s.temp,
    cpuUtil: s.cpuUtil,
    ramGb: s.ramGb,
    ramTotalGb: s.ramTotalGb,
    liveLoss: s.liveLoss,
    fullPsnrHistory: s.fullPsnrHistory,
    fullSsimHistory: s.fullSsimHistory,
    fullEpochs: s.fullEpochs,
  }));

  // Build chart data points for StreamingChart
  const lossChartData = useMemo(() => {
    const points: { step: number; value: number; series: string }[] = [];
    const maxLen = Math.max(
      streamingData.lossHistory.length,
      streamingData.dLossHistory.length,
      streamingData.totalLossHistory.length
    );

    for (let i = 0; i < maxLen; i++) {
      if (streamingData.lossHistory[i] != null) {
        points.push({ step: i, value: streamingData.lossHistory[i], series: "gen" });
      }
      const dLoss = streamingData.dLossHistory[i];
      if (dLoss != null) {
        points.push({ step: i, value: dLoss, series: "disc" });
      }
      if (streamingData.totalLossHistory[i] != null) {
        points.push({ step: i, value: streamingData.totalLossHistory[i], series: "total" });
      }
    }
    return points;
  }, [streamingData.lossHistory, streamingData.dLossHistory, streamingData.totalLossHistory]);

  const qualityChartData = useMemo(() => {
    const points: { step: number; value: number; series: string }[] = [];
    const maxLen = Math.max(
      streamingData.psnrHistory.length,
      streamingData.ssimHistory.length
    );

    for (let i = 0; i < maxLen; i++) {
      if (streamingData.psnrHistory[i] != null) {
        points.push({ step: i, value: streamingData.psnrHistory[i], series: "psnr" });
      }
      if (streamingData.ssimHistory[i] != null) {
        points.push({ step: i, value: streamingData.ssimHistory[i], series: "ssim" });
      }
    }
    return points;
  }, [streamingData.psnrHistory, streamingData.ssimHistory]);

  const valChartData = useMemo(() => {
    const points: { step: number; value: number; series: string }[] = [];
    streamingData.valLossHistory.forEach((v, i) => {
      const epoch = streamingData.metricEpochs[i] ?? i + 1;
      if (v != null) points.push({ step: epoch, value: v, series: "val" });
    });
    return points;
  }, [streamingData.valLossHistory, streamingData.metricEpochs]);

  const allChartData = useMemo(() => [
    ...lossChartData,
    ...qualityChartData,
    ...valChartData,
  ], [lossChartData, qualityChartData, valChartData]);

  // Chart series definitions
  const lossSeries = [
    { key: "gen", label: "Generator", color: "#22c55e", visible: true },
    { key: "disc", label: "Discriminator", color: "#3b82f6", visible: true },
    { key: "total", label: "Total", color: "#f59e0b", visible: true },
    { key: "val", label: "Validation", color: "#06b6d4", visible: true },
  ];

  const qualitySeries = [
    { key: "psnr", label: "PSNR (dB)", color: "#22c55e", visible: true },
    { key: "ssim", label: "SSIM", color: "#3b82f6", visible: true },
  ];

  const handlePauseToggle = useCallback(() => {
    setChartsPaused(p => !p);
  }, []);

  const handleZoom = useCallback((_domain: [number, number]) => {
  }, []);

  return (
    <div style={{
      display: "flex", flexDirection: "column",
      width: "100%", height: "100%", overflow: "hidden", background: "var(--bg0)",
    }}>
      <HeaderBand />

      {/* KPI Row */}
      <KPIRow />

      {/* Main Charts Grid */}
      <div style={{
        flex: 1, display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gridTemplateRows: "1fr 1fr",
        gap: "var(--space-3)", minHeight: 0,
        padding: "0 var(--space-3) var(--space-3)",
      }}>
        {/* Loss Chart */}
        <ChartWrapper
          title="Loss"
          seriesInfo={
            <>
              <span style={{ color: "var(--green)" }}>● generator</span>
              <span style={{ color: "var(--blue)" }}>● discriminator</span>
              <span style={{ color: "var(--amber)" }}>● total</span>
              <span style={{ color: "var(--cyan)" }}>● val</span>
            </>
          }
        >
          {allChartData.length > 0 ? (
            <StreamingChart
              series={lossSeries}
              dataPoints={allChartData}
              width={600}
              height={300}
              paused={chartsPaused}
              onZoom={handleZoom}
            />
          ) : (
            <EmptyChartPlaceholder label="loss data" />
          )}
        </ChartWrapper>

        {/* Quality Chart */}
        <ChartWrapper
          title="Quality"
          seriesInfo={
            <>
              <span style={{ color: "var(--green)" }}>● PSNR</span>
              <span style={{ color: "var(--blue)" }}>● SSIM</span>
            </>
          }
        >
          {qualityChartData.length > 0 ? (
            <StreamingChart
              series={qualitySeries}
              dataPoints={qualityChartData}
              width={600}
              height={300}
              paused={chartsPaused}
              onZoom={handleZoom}
              yDomain={[0, 40]}
            />
          ) : (
            <EmptyChartPlaceholder label="quality metrics" />
          )}
        </ChartWrapper>

        {/* Hardware + Validation (spans both rows) */}
        <div style={{
          gridRow: "1 / 3", gridColumn: "2",
          display: "flex", flexDirection: "column", gap: "var(--space-3)",
          minHeight: 0, height: "100%",
        }}>
          <ResizableSplit
            top={<HardwarePanel />}
            bottom={<ValidationPanel />}
            defaultRatio={0.5}
            minTopPx={250}
          />
        </div>
      </div>

      {/* Chart Controls Bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "var(--space-2) var(--space-4)",
        borderTop: "1px solid var(--border)",
        background: "var(--bg1)",
      }}>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <Btn
            variant={chartsPaused ? "secondary" : "primary"}
            size="sm"
            onClick={handlePauseToggle}
            icon={chartsPaused ? <Icons.IconPlay size={14} /> : <Icons.IconActivity size={14} />}
          >
            {chartsPaused ? "Resume" : "Pause"}
          </Btn>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: 10, color: "var(--dim)", fontFamily: "var(--font-mono)" }}>
          <span>Auto-scroll: ON</span>
          <span style={{ color: chartsPaused ? "var(--amber)" : "var(--primary)" }}>
            {chartsPaused ? "● PAUSED" : "● LIVE"}
          </span>
        </div>
      </div>
    </div>
  );
}