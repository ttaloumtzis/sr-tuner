import { useState, useCallback, useRef, useEffect } from "react";
import { IconDownload, IconZoomIn, IconZoomOut, IconMaximize, IconRotateCcw } from "./icons";

interface ImageViewerProps {
  src: string | File | null;
  alt: string;
  zoomable?: boolean;
  downloadable?: boolean;
  metrics?: { psnr?: number; ssim?: number; lpips?: number; timeMs?: number; vramGb?: number };
  onLoad?: (width: number, height: number) => void;
  onError?: () => void;
}

export function ImageViewer({
  src,
  alt,
  zoomable = true,
  downloadable = true,
  metrics,
  onLoad,
  onError,
}: ImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const resetView = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  const zoomIn = useCallback(() => {
    setScale((s) => Math.min(s * 1.25, 10));
  }, []);

  const zoomOut = useCallback(() => {
    setScale((s) => Math.max(s / 1.25, 0.1));
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (!zoomable) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setScale((s) => Math.min(Math.max(s * delta, 0.1), 10));
    },
    [zoomable]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!zoomable || scale <= 1) return;
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
      e.preventDefault();
    },
    [zoomable, scale, position]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;
      setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
    },
    [isDragging, dragStart]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove as any);
    window.addEventListener("mouseup", handleMouseUp as any);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove as any);
      window.removeEventListener("mouseup", handleMouseUp as any);
    };
  }, [handleMouseMove, handleMouseUp]);

  useEffect(() => {
    if (!src) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
  }, [src]);

  const handleImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
    onLoad?.(img.naturalWidth, img.naturalHeight);
    setLoading(false);
    resetView();
  }, [onLoad, resetView]);

  const handleImageError = useCallback(() => {
    setError(true);
    setLoading(false);
    onError?.();
  }, [onError]);

  const downloadImage = useCallback(() => {
    if (!src || typeof src !== "string") return;
    const a = document.createElement("a");
    a.href = src;
    a.download = alt || "image.png";
    a.click();
  }, [src, alt]);

  const transform = `translate(${position.x}px, ${position.y}px) scale(${scale})`;

  return (
    <div
      ref={containerRef}
      className="image-viewer"
      style={{
        position: "relative",
        overflow: "hidden",
        background: "var(--bg1)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        minHeight: 200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onWheel={handleWheel}
    >
      {error && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-3)", color: "var(--muted)", padding: "var(--space-6)" }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
            <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" />
            <path d="M21 21l-6-6M17 17l-4-4M3 3l6 6M7 7l4 4" stroke="currentColor" strokeWidth={1.5} />
          </svg>
          <span>Failed to load image</span>
          <button onClick={() => setError(false)} style={{ padding: "var(--space-1) var(--space-3)", background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", cursor: "pointer" }}>
            Retry
          </button>
        </div>
      )}

      {loading && !error && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-3)", color: "var(--muted)" }}>
          <div className="spinner" style={{ width: 32, height: 32, border: "3px solid var(--border)", borderTopColor: "var(--primary)", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
          <span>Loading…</span>
        </div>
      )}

      {src && !error && !loading && (
        <>
          <img
            ref={imgRef}
            src={typeof src === "string" ? src : URL.createObjectURL(src)}
            alt={alt}
            style={{
              transform,
              transformOrigin: "0 0",
              userSelect: "none",
              pointerEvents: zoomable && scale > 1 ? "auto" : "none",
              cursor: zoomable && scale > 1 ? "grab" : "default",
              transition: "transform 0.1s ease-out",
            }}
            onLoad={handleImageLoad}
            onError={handleImageError}
            onMouseDown={handleMouseDown}
            onDoubleClick={resetView}
          />

          {zoomable && scale > 1 && (
            <div
              onMouseDown={handleMouseDown}
              style={{
                position: "absolute",
                inset: 0,
                cursor: isDragging ? "grabbing" : "grab",
              }}
            />
          )}

          {/* Toolbar */}
          {(zoomable || downloadable) && (
            <div
              style={{
                position: "absolute",
                top: "var(--space-2)",
                right: "var(--space-2)",
                display: "flex",
                gap: 4,
                opacity: 0,
                transition: "opacity 0.2s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "0")}
            >
              {zoomable && (
                <>
                  <button onClick={zoomOut} title="Zoom out" style={toolbarBtnStyle}>
                    <IconZoomOut size={16} />
                  </button>
                  <button onClick={zoomIn} title="Zoom in" style={toolbarBtnStyle}>
                    <IconZoomIn size={16} />
                  </button>
                  <button onClick={resetView} title="Reset zoom" style={toolbarBtnStyle}>
                    <IconRotateCcw size={16} />
                  </button>
                </>
              )}
              {downloadable && (
                <button onClick={downloadImage} title="Download" style={toolbarBtnStyle}>
                  <IconDownload size={16} />
                </button>
              )}
              <button onClick={() => window.open(typeof src === "string" ? src : URL.createObjectURL(src), "_blank")} title="Open fullscreen" style={toolbarBtnStyle}>
                <IconMaximize size={16} />
              </button>
            </div>
          )}

          {/* Metrics overlay */}
          {metrics && (
            <div
              style={{
                position: "absolute",
                bottom: "var(--space-2)",
                left: "var(--space-2)",
                display: "flex",
                gap: "var(--space-2)",
                background: "rgba(10,10,10,0.85)",
                padding: "var(--space-1) var(--space-2)",
                borderRadius: "var(--radius-sm)",
                fontSize: 11,
                fontFamily: "var(--font-mono)",
              }}
            >
              {metrics.psnr != null && <span style={{ color: "var(--green)" }}>PSNR: {metrics.psnr.toFixed(1)} dB</span>}
              {metrics.ssim != null && <span style={{ color: "var(--blue)" }}>SSIM: {metrics.ssim.toFixed(3)}</span>}
              {metrics.lpips != null && <span style={{ color: "var(--purple)" }}>LPIPS: {metrics.lpips.toFixed(3)}</span>}
              {metrics.timeMs != null && <span style={{ color: "var(--amber)" }}>{metrics.timeMs} ms</span>}
              {metrics.vramGb != null && <span style={{ color: "var(--cyan)" }}>{metrics.vramGb.toFixed(1)} GB</span>}
            </div>
          )}

          {/* Dimensions */}
          {naturalSize.width > 0 && (
            <div
              style={{
                position: "absolute",
                bottom: "var(--space-2)",
                right: "var(--space-2)",
                fontSize: 10,
                color: "var(--muted)",
                fontFamily: "var(--font-mono)",
                background: "rgba(10,10,10,0.7)",
                padding: "2px 6px",
                borderRadius: "var(--radius-sm)",
              }}
            >
              {naturalSize.width} × {naturalSize.height}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const toolbarBtnStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(10,10,10,0.9)",
  border: "1px solid var(--border2)",
  borderRadius: "var(--radius-sm)",
  color: "var(--text)",
  cursor: "pointer",
  transition: "all 0.1s",
};

if (typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = `
    @keyframes spin { to { transform: rotate(360deg); } }
    .image-viewer:hover button { opacity: 1 !important; }
  `;
  document.head.appendChild(style);
}