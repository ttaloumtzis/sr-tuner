import { useRef, useCallback, useEffect } from "react";
import { CHECKERBOARD_BG } from "../../lib/checkerboardBg";
import { ImageViewer } from "../../components/ui/ImageViewer";
import { QualityMetrics } from "../../store/inferenceStore";
import { IconImage, IconCopy } from "../../components/ui/icons";

interface ComparisonPanelProps {
  mode: "single" | "compare";
  splitterPct: number;
  onSplitterPctChange: (pct: number) => void;
  // Single mode
  originalSrc?: string | null;
  resultSrc?: string | null;
  metrics?: QualityMetrics | null;
  // Compare mode
  modelA?: { inputPath: string | null; outputPath: string | null; metrics?: QualityMetrics; label: string };
  modelB?: { inputPath: string | null; outputPath: string | null; metrics?: QualityMetrics; label: string };
  viewMode?: "side-by-side" | "slider" | "difference";
  onViewModeChange?: (mode: "side-by-side" | "slider" | "difference") => void;
}

export function ComparisonPanel({
  mode,
  splitterPct,
  onSplitterPctChange,
  originalSrc,
  resultSrc,
  metrics,
  modelA,
  modelB,
  viewMode = "side-by-side",
  onViewModeChange,
}: ComparisonPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    onSplitterPctChange(Math.max(2, Math.min(98, (x / rect.width) * 100)));
  }, [onSplitterPctChange]);

  const handleMouseUp = useCallback(() => {
    if (!dragging.current) return;
    dragging.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  useEffect(() => {
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  const startDrag = () => {
    dragging.current = true;
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (mode !== "compare" || viewMode !== "slider") return;
      const step = e.shiftKey ? 10 : 1;
      if (e.key === "ArrowLeft") {
        onSplitterPctChange(Math.max(2, splitterPct - step));
        e.preventDefault();
      } else if (e.key === "ArrowRight") {
        onSplitterPctChange(Math.min(98, splitterPct + step));
        e.preventDefault();
      } else if (e.key === "Escape") {
        onSplitterPctChange(50);
      }
    },
    [mode, viewMode, splitterPct, onSplitterPctChange]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Single mode - slider comparison
  if (mode === "single") {
    const lrSrc = originalSrc;
    const srSrc = resultSrc;

    return (
      <div
        ref={containerRef}
        onMouseDown={startDrag}
        data-testid="si-compare"
        className="si-compare"
        style={{ ...CHECKERBOARD_BG, position: "relative", flex: 1, minHeight: 0 }}
      >
        {/* View mode tabs */}
        <div
          style={{
            position: "absolute",
            top: "var(--space-2)",
            left: "var(--space-2)",
            right: "var(--space-2)",
            display: "flex",
            justifyContent: "center",
            gap: 4,
            zIndex: 10,
            pointerEvents: "none",
          }}
        >
          <div style={{ pointerEvents: "auto", display: "flex", gap: 2, background: "rgba(10,10,10,0.8)", padding: 2, borderRadius: "var(--radius-sm)" }}>
            {["side-by-side", "slider", "difference"].map((mode) => (
              <button
                key={mode}
                onClick={() => {}}
                style={{
                  padding: "4px 10px",
                  fontSize: 10,
                  fontWeight: 500,
                  color: "var(--muted)",
                  background: "transparent",
                  border: "none",
                  borderRadius: "var(--radius-xs)",
                  cursor: "pointer",
                  opacity: 0.6,
                }}
                disabled
              >
                {mode === "side-by-side" ? "Side" : mode === "slider" ? "Slider" : "Diff"}
              </button>
            ))}
          </div>
        </div>

        {/* Base layer — SR */}
        <div className="si-layer" style={{ position: "absolute", inset: 0 }}>
          <ImageViewer
            src={srSrc ?? null}
            alt="Output (SR)"
            zoomable={false}
            downloadable={false}
            metrics={metrics ?? undefined}
          />
        </div>

        {/* Top layer — LR (upscaled to match SR scale), clipped at the handle */}
        <div
          className="si-layer"
          style={{
            position: "absolute",
            inset: 0,
            clipPath: `polygon(0 0, ${splitterPct}% 0, ${splitterPct}% 100%, 0 100%)`,
          }}
        >
          <ImageViewer
            src={lrSrc ?? null}
            alt="Input (LR)"
            zoomable={false}
            downloadable={false}
          />
        </div>

        {/* Badges */}
        {originalSrc && (
          <div
            className="si-badge"
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              background: "rgba(245,166,35,0.85)",
              color: "#000",
              padding: "4px 8px",
              borderRadius: "var(--radius-sm)",
              fontSize: 11,
              fontFamily: "var(--font-mono)",
              zIndex: 5,
            }}
          >
            LR
          </div>
        )}
        {resultSrc && (
          <div
            className="si-badge"
            style={{
              position: "absolute",
              right: 12,
              top: 12,
              background: "rgba(34,197,94,0.85)",
              color: "#000",
              padding: "4px 8px",
              borderRadius: "var(--radius-sm)",
              fontSize: 11,
              fontFamily: "var(--font-mono)",
              zIndex: 5,
            }}
          >
            SR
          </div>
        )}

        {/* Handle line + knob */}
        <div
          className="si-handle"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${splitterPct}%`,
            width: 2,
            background: "var(--primary)",
            transform: "translateX(-50%)",
            zIndex: 20,
            pointerEvents: "none",
          }}
        />
        <div
          className="si-knob"
          style={{
            position: "absolute",
            top: "50%",
            left: `${splitterPct}%`,
            transform: "translate(-50%, -50%)",
            width: 32,
            height: 32,
            background: "var(--bg0)",
            border: "2px solid var(--primary)",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 21,
            pointerEvents: "none",
            boxShadow: "var(--shadow-md)",
          }}
        >
          <span className="si-knob-icon" style={{ color: "var(--primary)", fontSize: 12 }}>◂▸</span>
        </div>

        {/* Placeholder */}
        {!resultSrc && (
          <div
            className="si-placeholder"
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "var(--space-3)",
              color: "var(--muted)",
              zIndex: 1,
            }}
          >
            {/* Per inference.md §7 "Single Mode — No Input" */}
            <IconImage size={48} color="var(--dim)" />
            <div style={{ textAlign: "center" }}>
              <span style={{ fontSize: 13, color: "var(--text)" }}>Drop an image or click to browse</span>
              <span style={{ fontSize: 11, color: "var(--dim)", fontFamily: "var(--font-mono)" }}>
                Supported: PNG, JPG, WebP  •  Max: 100 MP
              </span>
            </div>
          </div>
        )}

        {/* Hidden range input for accessibility */}
        <input
          type="range"
          min={2}
          max={98}
          value={splitterPct}
          onChange={(e) => onSplitterPctChange(Number(e.target.value))}
          className="si-range"
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0,
            pointerEvents: "none",
            zIndex: 30,
          }}
        />
      </div>
    );
  }

  // Compare mode
  return (
    <div
      ref={containerRef}
      data-testid="si-compare"
      className="si-compare"
      style={{ ...CHECKERBOARD_BG, position: "relative", flex: 1, minHeight: 0 }}
    >
      {/* View mode tabs */}
      <div
        style={{
          position: "absolute",
          top: "var(--space-2)",
          left: "var(--space-2)",
          right: "var(--space-2)",
          display: "flex",
          justifyContent: "center",
          gap: 4,
          zIndex: 10,
          pointerEvents: "none",
        }}
      >
        <div style={{ pointerEvents: "auto", display: "flex", gap: 2, background: "rgba(10,10,10,0.8)", padding: 2, borderRadius: "var(--radius-sm)" }}>
          {(["side-by-side", "slider", "difference"] as const).map((m) => (
            <button
              key={m}
              onClick={() => onViewModeChange?.(m)}
              style={{
                padding: "4px 10px",
                fontSize: 10,
                fontWeight: 500,
                color: viewMode === m ? "var(--bg0)" : "var(--muted)",
                background: viewMode === m ? "var(--primary)" : "transparent",
                border: "none",
                borderRadius: "var(--radius-xs)",
                cursor: "pointer",
                transition: "all 0.1s",
              }}
            >
              {m === "side-by-side" ? "Side" : m === "slider" ? "Slider" : "Diff"}
            </button>
          ))}
        </div>
      </div>

      {/* Metrics bar */}
      {(modelA?.metrics || modelB?.metrics) && (
        <div
          style={{
            position: "absolute",
            bottom: "var(--space-2)",
            left: "var(--space-2)",
            right: "var(--space-2)",
            display: "flex",
            justifyContent: "center",
            gap: "var(--space-4)",
            zIndex: 10,
            pointerEvents: "none",
          }}
        >
          <div style={{ pointerEvents: "auto", background: "rgba(10,10,10,0.85)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", fontSize: 11, fontFamily: "var(--font-mono)" }}>
            {modelA?.metrics && (
              <span style={{ display: "inline-flex", gap: "var(--space-3)", color: "var(--text)" }}>
                <span style={{ color: "var(--blue)" }}>Model A:</span>
                {modelA.metrics.psnr != null && <span style={{ color: "var(--green)" }}>PSNR: {modelA.metrics.psnr.toFixed(1)} dB</span>}
                {modelA.metrics.ssim != null && <span style={{ color: "var(--blue)" }}>SSIM: {modelA.metrics.ssim.toFixed(3)}</span>}
                {modelA.metrics.lpips != null && <span style={{ color: "var(--purple)" }}>LPIPS: {modelA.metrics.lpips.toFixed(3)}</span>}
                {modelA.metrics.timeMs != null && <span style={{ color: "var(--amber)" }}>{modelA.metrics.timeMs} ms</span>}
              </span>
            )}
            {modelB?.metrics && (
              <span style={{ display: "inline-flex", gap: "var(--space-3)", marginLeft: "var(--space-4)", color: "var(--text)" }}>
                <span style={{ color: "var(--purple)" }}>Model B:</span>
                {modelB.metrics.psnr != null && <span style={{ color: "var(--green)" }}>PSNR: {modelB.metrics.psnr.toFixed(1)} dB</span>}
                {modelB.metrics.ssim != null && <span style={{ color: "var(--blue)" }}>SSIM: {modelB.metrics.ssim.toFixed(3)}</span>}
                {modelB.metrics.lpips != null && <span style={{ color: "var(--purple)" }}>LPIPS: {modelB.metrics.lpips.toFixed(3)}</span>}
                {modelB.metrics.timeMs != null && <span style={{ color: "var(--amber)" }}>{modelB.metrics.timeMs} ms</span>}
              </span>
            )}
          </div>
        </div>
      )}

      {viewMode === "side-by-side" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", height: "100%", gap: "var(--space-3)" }}>
          <ImageViewer
            src={modelA?.outputPath ?? null}
            alt={`Model A result`}
            zoomable
            downloadable
            metrics={modelA?.metrics}
          />
          <ImageViewer
            src={modelB?.outputPath ?? null}
            alt={`Model B result`}
            zoomable
            downloadable
            metrics={modelB?.metrics}
          />
        </div>
      )}

      {viewMode === "slider" && (
        <div
          ref={containerRef}
          onMouseDown={startDrag}
          style={{ position: "relative", height: "100%" }}
        >
          {/* Model A - full */}
          <div className="si-layer" style={{ position: "absolute", inset: 0 }}>
            <ImageViewer
              src={modelA?.outputPath ?? null}
              alt={`Model A result`}
              zoomable={false}
              metrics={modelA?.metrics}
            />
          </div>

          {/* Model B - clipped */}
          <div
            className="si-layer"
            style={{
              position: "absolute",
              inset: 0,
              clipPath: `polygon(0 0, ${splitterPct}% 0, ${splitterPct}% 100%, 0 100%)`,
            }}
          >
            <ImageViewer
              src={modelB?.outputPath ?? null}
              alt={`Model B result`}
              zoomable={false}
              metrics={modelB?.metrics}
            />
          </div>

          {/* Handle */}
          <div
            className="si-handle"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${splitterPct}%`,
              width: 2,
              background: "var(--primary)",
              transform: "translateX(-50%)",
              zIndex: 20,
              pointerEvents: "none",
            }}
          />
          <div
            className="si-knob"
            style={{
              position: "absolute",
              top: "50%",
              left: `${splitterPct}%`,
              transform: "translate(-50%, -50%)",
              width: 32,
              height: 32,
              background: "var(--bg0)",
              border: "2px solid var(--primary)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 21,
              pointerEvents: "none",
              boxShadow: "var(--shadow-md)",
            }}
          >
            <span className="si-knob-icon" style={{ color: "var(--primary)", fontSize: 12 }}>◂▸</span>
          </div>

          {/* Labels */}
          <div
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              background: "rgba(34,197,94,0.85)",
              color: "#000",
              padding: "4px 8px",
              borderRadius: "var(--radius-sm)",
              fontSize: 11,
              fontFamily: "var(--font-mono)",
              zIndex: 5,
            }}
          >
            Model A
          </div>
          <div
            style={{
              position: "absolute",
              right: 12,
              top: 12,
              background: "rgba(168,85,247,0.85)",
              color: "#000",
              padding: "4px 8px",
              borderRadius: "var(--radius-sm)",
              fontSize: 11,
              fontFamily: "var(--font-mono)",
              zIndex: 5,
            }}
          >
            Model B
          </div>
        </div>
      )}

      {viewMode === "difference" && (
        <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 12, color: "var(--muted)", padding: "var(--space-2)", textAlign: "center" }}>
            Difference view (|A-B|) — requires both models to complete. Showing placeholder.
          </div>
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--dim)" }}>
            <ImageViewer
              src={modelA?.outputPath ?? modelB?.outputPath ?? null}
              alt="Difference preview"
              zoomable
            />
          </div>
        </div>
      )}

      {/* Placeholder when no results */}
      {!modelA?.outputPath && !modelB?.outputPath && (
        <div
          className="si-placeholder"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "var(--space-3)",
            color: "var(--muted)",
            zIndex: 1,
          }}
        >
          {/* Per inference.md §7 "Compare Mode — One Side Empty" */}
          <IconCopy size={48} color="var(--dim)" />
          <div style={{ textAlign: "center" }}>
            <span style={{ fontSize: 13, color: "var(--text)" }}>Drop images to compare both models</span>
            <span style={{ fontSize: 11, color: "var(--dim)", fontFamily: "var(--font-mono)" }}>
              Model A vs Model B — Side-by-side or Slider view
            </span>
          </div>
        </div>
      )}
    </div>
  );
}