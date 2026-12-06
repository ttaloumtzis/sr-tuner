import { useRef, useEffect, useState, useCallback, useMemo } from "react";

interface ChartDataPoint {
  step: number;
  value: number;
  series: string;
}

interface ChartSeries {
  key: string;
  label: string;
  color: string;
  visible: boolean;
  invertTrend?: boolean;
}

interface AnomalyPoint {
  step: number;
  series: string;
  severity: "warning" | "error";
  message: string;
}

interface StreamingChartProps {
  series: ChartSeries[];
  dataPoints: ChartDataPoint[];
  anomalies?: AnomalyPoint[];
  width: number;
  height: number;
  paused: boolean;
  onZoom: (domain: [number, number]) => void;
  showGrid?: boolean;
  showLegend?: boolean;
  showTooltip?: boolean;
  yDomain?: [number, number];
  xDomain?: [number, number];
  maxPoints?: number;
}

export function StreamingChart({
  series,
  dataPoints,
  anomalies = [],
  width,
  height,
  paused,
  onZoom,
  showGrid = true,
  showLegend = true,
  showTooltip = true,
  yDomain,
  xDomain,
  maxPoints = 1000,
}: StreamingChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredPoint, setHoveredPoint] = useState<{ x: number; y: number; data: ChartDataPoint[] } | null>(null);
  const [zoomDomain, setZoomDomain] = useState<[number, number] | null>(xDomain ?? null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{ x: number; domain: [number, number] } | null>(null);
  const animationRef = useRef<number>();

  // Separate visible series
  const visibleSeries = useMemo(() => series.filter(s => s.visible), [series]);

  // Group data by series
  const seriesData = useMemo(() => {
    const map = new Map<string, ChartDataPoint[]>();
    visibleSeries.forEach(s => map.set(s.key, []));

    dataPoints.forEach(point => {
      if (map.has(point.series)) {
        map.get(point.series)!.push(point);
      }
    });
    return map;
  }, [dataPoints, visibleSeries]);

  // Downsample data for rendering
  const renderData = useMemo(() => {
    const result = new Map<string, ChartDataPoint[]>();

    seriesData.forEach((points, key) => {
      if (points.length <= maxPoints) {
        result.set(key, points);
        return;
      }

      // LTTB downsampling
      const sampled = downsampleLTTB(points, maxPoints);
      result.set(key, sampled);
    });

    return result;
  }, [seriesData, maxPoints]);

  // Compute domains
  const computedXDomain = useMemo(() => {
    if (xDomain) return xDomain;
    let minX = Infinity, maxX = -Infinity;
    renderData.forEach(points => {
      points.forEach(p => {
        minX = Math.min(minX, p.step);
        maxX = Math.max(maxX, p.step);
      });
    });
    if (minX === Infinity) return [0, 100];
    return [minX, maxX];
  }, [renderData, xDomain]);

  const computedYDomain = useMemo(() => {
    if (yDomain) return yDomain;
    let minY = Infinity, maxY = -Infinity;
    renderData.forEach(points => {
      points.forEach(p => {
        minY = Math.min(minY, p.value);
        maxY = Math.max(maxY, p.value);
      });
    });
    if (minY === Infinity) return [0, 1];
    const padding = (maxY - minY) * 0.1 || 0.1;
    return [minY - padding, maxY + padding];
  }, [renderData, yDomain]);

  const effectiveXDomain = zoomDomain ?? computedXDomain;
  const effectiveYDomain = computedYDomain;

  // Canvas drawing
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const padding = { top: 20, right: 10, bottom: 30, left: 50 };
    const plotW = w - padding.left - padding.right;
    const plotH = h - padding.top - padding.bottom;

    // Clear
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bg1").trim() || "#0a0a0a";
    ctx.fillRect(0, 0, w, h);

    // Grid
    if (showGrid) {
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--border").trim() || "#2a2a2a";
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.2;

      // Horizontal grid lines
      const yTicks = 5;
      for (let i = 0; i <= yTicks; i++) {
        const y = padding.top + (i / yTicks) * plotH;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(w - padding.right, y);
        ctx.stroke();
      }

      // Vertical grid lines
      const xTicks = 6;
      for (let i = 0; i <= xTicks; i++) {
        const x = padding.left + (i / xTicks) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, padding.top);
        ctx.lineTo(x, h - padding.bottom);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Axes
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--border").trim() || "#2a2a2a";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, h - padding.bottom);
    ctx.lineTo(w - padding.right, h - padding.bottom);
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--dim").trim() || "#64748b";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    const yTickCount = 5;
    for (let i = 0; i <= yTickCount; i++) {
      const value = effectiveYDomain[1] - (i / yTickCount) * (effectiveYDomain[1] - effectiveYDomain[0]);
      const y = padding.top + (i / yTickCount) * plotH;
      ctx.fillText(formatValue(value), padding.left - 8, y + 1);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const xTickCount = 6;
    for (let i = 0; i <= xTickCount; i++) {
      const value = effectiveXDomain[0] + (i / xTickCount) * (effectiveXDomain[1] - effectiveXDomain[0]);
      const x = padding.left + (i / xTickCount) * plotW;
      ctx.fillText(formatStep(value), x, h - padding.bottom + 8);
    }

    // Series lines
    visibleSeries.forEach((s, _idx) => {
      const points = renderData.get(s.key);
      if (!points || points.length < 2) return;

      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Area fill
      const gradient = ctx.createLinearGradient(0, padding.top, 0, h - padding.bottom);
      gradient.addColorStop(0, hexToRgba(s.color, 0.15));
      gradient.addColorStop(1, hexToRgba(s.color, 0));
      ctx.fillStyle = gradient;

      ctx.beginPath();
      points.forEach((p, i) => {
        const x = padding.left + ((p.step - effectiveXDomain[0]) / (effectiveXDomain[1] - effectiveXDomain[0])) * plotW;
        const y = padding.top + plotH - ((p.value - effectiveYDomain[0]) / (effectiveYDomain[1] - effectiveYDomain[0])) * plotH;
        if (i === 0) {
          ctx.moveTo(x, h - padding.bottom);
          ctx.lineTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.lineTo(
        padding.left + ((points[points.length - 1].step - effectiveXDomain[0]) / (effectiveXDomain[1] - effectiveXDomain[0])) * plotW,
        h - padding.bottom
      );
      ctx.closePath();
      ctx.fill();

      // Line
      ctx.beginPath();
      points.forEach((p, i) => {
        const x = padding.left + ((p.step - effectiveXDomain[0]) / (effectiveXDomain[1] - effectiveXDomain[0])) * plotW;
        const y = padding.top + plotH - ((p.value - effectiveYDomain[0]) / (effectiveYDomain[1] - effectiveYDomain[0])) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });

    // Anomaly markers
    anomalies.forEach(a => {
      const x = padding.left + ((a.step - effectiveXDomain[0]) / (effectiveXDomain[1] - effectiveXDomain[0])) * plotW;
      if (x < padding.left || x > w - padding.right) return;

      ctx.fillStyle = a.severity === "error" ? "#ef4444" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(x, padding.top + 10, 6, 0, Math.PI * 2);
      ctx.fill();

      // Pulse animation
      const time = Date.now() / 1000;
      const pulse = Math.sin(time * 4) * 0.5 + 0.5;
      ctx.strokeStyle = a.severity === "error" ? "#ef4444" : "#f59e0b";
      ctx.globalAlpha = 0.3 + pulse * 0.3;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, padding.top + 10, 8 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    // Hover crosshair & tooltip
    if (hoveredPoint && showTooltip) {
      const { x, y, data } = hoveredPoint;

      // Crosshair
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--border2").trim() || "#3a3a3a";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(x, padding.top);
      ctx.lineTo(x, h - padding.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Data points
      data.forEach((d) => {
        const pointX = padding.left + ((d.step - effectiveXDomain[0]) / (effectiveXDomain[1] - effectiveXDomain[0])) * plotW;
        const pointY = padding.top + plotH - ((d.value - effectiveYDomain[0]) / (effectiveYDomain[1] - effectiveYDomain[0])) * plotH;

        const seriesColor = series.find(s => s.key === d.series)?.color || "#22c55e";

        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bg0").trim() || "#000000";
        ctx.strokeStyle = seriesColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pointX, pointY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Tooltip box
      const lines = data.map(d => {
        const s = series.find(s => s.key === d.series);
        return { text: `${s?.label || d.series}: ${formatValue(d.value)}`, color: s?.color || "#22c55e" };
      });

      const boxW = 140;
      const boxH = lines.length * 16 + 12;
      const boxX = Math.min(x + 12, w - padding.right - boxW - 4);
      const boxY = Math.max(padding.top + 4, Math.min(y - boxH / 2, h - padding.bottom - boxH - 4));

      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bg2").trim() || "#111111";
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--border2").trim() || "#3a3a3a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.font = "11px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      lines.forEach((l, _i) => {
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, boxX + 8, boxY + 6 + _i * 16);
      });
    }

    // Legend
    if (showLegend && visibleSeries.length > 1) {
      ctx.font = "11px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      const legendX = w - padding.right - 120;
      let legendY = padding.top + 10;

      visibleSeries.forEach(s => {
        // Color swatch
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.roundRect(legendX, legendY - 4, 10, 8, 2);
        ctx.fill();

        // Label
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--text").trim() || "#f8fafc";
        ctx.fillText(s.label, legendX + 16, legendY);
        legendY += 18;
      });
    }

    // Paused indicator
    if (paused) {
      ctx.fillStyle = "rgba(255, 158, 0, 0.9)";
      ctx.font = "bold 11px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⏸ PAUSED", w / 2, padding.top + 14);
    }
  }, [
    width, height, paused, series, renderData, anomalies, effectiveXDomain, effectiveYDomain,
    showGrid, showLegend, showTooltip, hoveredPoint
  ]);

  // Animation loop
  useEffect(() => {
    const animate = () => {
      draw();
      if (!paused) {
        animationRef.current = requestAnimationFrame(animate);
      }
    };
    animate();
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [draw, paused]);

  // Mouse events
  const handleMouseLeave = useCallback(() => {
    setHoveredPoint(null);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padding = { left: 50, right: 10 };
    const plotW = rect.width - padding.left - padding.right;

    const zoomFactor = e.deltaY > 0 ? 1.2 : 1/1.2;
    const currentX = effectiveXDomain[0] + ((x - padding.left) / plotW) * (effectiveXDomain[1] - effectiveXDomain[0]);
    const newMin = currentX - (currentX - effectiveXDomain[0]) * zoomFactor;
    const newMax = currentX + (effectiveXDomain[1] - currentX) * zoomFactor;

    const newDomain: [number, number] = [newMin, newMax];
    setZoomDomain(newDomain);
    onZoom(newDomain);
  }, [effectiveXDomain, onZoom]);

  const handleDoubleClick = useCallback(() => {
    setZoomDomain(null);
    onZoom([computedXDomain[0], computedXDomain[1]]);
  }, [computedXDomain, onZoom]);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsPanning(true);
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padding = { left: 50, right: 10 };
    const plotW = rect.width - padding.left - padding.right;
    const startX = effectiveXDomain[0] + ((x - padding.left) / plotW) * (effectiveXDomain[1] - effectiveXDomain[0]);
    setPanStart({ x: startX, domain: [effectiveXDomain[0], effectiveXDomain[1]] });
  }, [effectiveXDomain]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setPanStart(null);
  }, []);

  const handleMouseMovePan = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPanning || !panStart) return;

    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padding = { left: 50, right: 10 };
    const plotW = rect.width - padding.left - padding.right;
    const currentX = effectiveXDomain[0] + ((x - padding.left) / plotW) * (effectiveXDomain[1] - effectiveXDomain[0]);
    const delta = panStart.x - currentX;

    const newDomain: [number, number] = [
      panStart.domain[0] + delta,
      panStart.domain[1] + delta
    ];
    setZoomDomain(newDomain);
    onZoom(newDomain);
  }, [isPanning, panStart, effectiveXDomain, onZoom]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{ width: "100%", height: "100%", display: "block", cursor: isPanning ? "grabbing" : "crosshair" }}
      onMouseMove={handleMouseMovePan}
      onMouseLeave={handleMouseLeave}
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      aria-label="Streaming chart"
      role="img"
    />
  );
}

function formatValue(v: number): string {
  if (v >= 1000) return (v / 1000).toFixed(1) + "k";
  if (v >= 100) return v.toFixed(0);
  if (v >= 10) return v.toFixed(1);
  if (v >= 1) return v.toFixed(2);
  if (v >= 0.01) return v.toFixed(4);
  return v.toExponential(1);
}

function formatStep(v: number): string {
  if (v >= 1000000) return (v / 1000000).toFixed(1) + "M";
  if (v >= 1000) return (v / 1000).toFixed(1) + "k";
  return v.toFixed(0);
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// LTTB (Largest-Triangle-Three-Buckets) downsampling
function downsampleLTTB(data: ChartDataPoint[], threshold: number): ChartDataPoint[] {
  if (data.length <= threshold) return data;

  const sampled: ChartDataPoint[] = [];
  const every = (data.length - 2) / (threshold - 2);

  sampled.push(data[0]);

  for (let i = 1; i < threshold - 1; i++) {
    const start = Math.floor((i - 1) * every) + 1;
    const end = Math.floor(i * every) + 1;
    const nextStart = Math.floor(i * every) + 1;
    const nextEnd = Math.floor((i + 1) * every) + 1;

    // Average point in next bucket
    let avgX = 0, avgY = 0;
    let count = 0;
    for (let j = nextStart; j < Math.min(nextEnd, data.length); j++) {
      avgX += data[j].step;
      avgY += data[j].value;
      count++;
    }
    avgX /= count;
    avgY /= count;

    // Find point in current bucket that forms largest triangle
    let maxArea = -1;
    let maxIdx = start;
    for (let j = start; j < Math.min(end, data.length); j++) {
      const area = Math.abs(
        (data[start - 1].step - avgX) * (data[j].value - data[start - 1].value) -
        (data[start - 1].step - data[j].step) * (avgY - data[start - 1].value)
      ) * 0.5;
      if (area > maxArea) {
        maxArea = area;
        maxIdx = j;
      }
    }

    sampled.push(data[maxIdx]);
  }

  sampled.push(data[data.length - 1]);
  return sampled;
}