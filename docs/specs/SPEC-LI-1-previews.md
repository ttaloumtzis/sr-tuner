# SPEC-LI-1: Single Mode Uses Previews

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ScreenInference.tsx`, `frontend/src/screens/inference/ComparisonPanel.tsx`, `frontend/src/components/ui/ImageViewer.tsx`  
**Dependencies:** SPEC-024 (Dual Job Tracking) — for compare mode  
**Estimated Effort:** 1-2 hours

---

## Problem

Single mode passes full-res `resultImage` to `ComparisonPanel` → `ImageViewer`, causing browser OOM on large images (100MP+). Backend generates 1024px previews (`preview_output_path`) but frontend ignores them in single mode.

---

## Goals & Non-Goals

**Goals:**
- Single mode slider uses 1024px preview (no OOM on 100MP+ images)
- Download button gets full-res image
- "Open fullscreen" opens full-res image
- Compare mode slider uses previews for both models
- Compare mode download gets full-res for both models

**Non-Goals:**
- Server-side preview generation (already done in backend)
- Progressive image loading / streaming decode (handled by SPEC-LI-3)
- Client-side downsampling for single mode (handled by SPEC-LI-2)

---

## Requirements

### 1. ScreenInference: Pass Preview to ComparisonPanel

```tsx
// ScreenInference.tsx renderStage() single mode case:
return (
  <div className="si-stage">
    <ComparisonPanel
      mode="single"
      splitterPct={splitterPct}
      onSplitterPctChange={setSplitterPct}
      originalSrc={store.inputPath}
      resultSrc={store.resultImage}           // Full-res for download
      previewSrc={store.result?.preview_output_path}  // NEW: preview for slider
      metrics={store.resultMetrics}
    />
  </div>
);
```

### 2. ComparisonPanel: Use Preview for Slider Display

```tsx
// ComparisonPanel.tsx single mode (lines 90-92):
if (mode === "single") {
  const lrSrc = originalSrc;
  const srSrc = resultSrc;           // Full-res (for download)
  const srPreviewSrc = previewSrc;   // NEW: 1024px preview
  
  return (
    <div ...>
      {/* Base layer — SR Preview (for slider) */}
      <div className="si-layer" style={{ position: "absolute", inset: 0 }}>
        <ImageViewer
          src={srPreviewSrc ?? srSrc ?? null}  // Prefer preview
          alt="Output (SR)"
          zoomable={false}
          downloadable={false}
          metrics={metrics ?? undefined}
        />
      </div>
      
      {/* Top layer — LR (upscaled), clipped at handle */}
      // ... unchanged
      
      {/* Download button uses full-res srSrc */}
    </div>
  );
}
```

### 3. ImageViewer: Add `displaySrc` Prop

```tsx
// ImageViewer.tsx interface:
interface ImageViewerProps {
  src: string | File | null;           // Full-res (download, open fullscreen)
  displaySrc?: string | File | null;   // NEW: Preview for display
  alt: string;
  // ...
}

// In component:
const displaySrc = displaySrc ?? src; // Fallback to src

<img
  src={typeof displaySrc === "string" ? displaySrc : URL.createObjectURL(displaySrc)}
  // ...
/>

// Toolbar "Open fullscreen" uses `src` (full-res)
<button onClick={() => window.open(typeof src === "string" ? src : URL.createObjectURL(src), "_blank")}>
```

### 4. Compare Mode: Store Preview Paths

Backend sends `preview_output_path` for each model in compare mode. `ComparisonPanel` compare mode uses `modelA.outputPath` / `modelB.outputPath` — these must be preview paths.

From `workers.py` lines 535-536: `preview_output_path` sent in SSE `done` event.
From `ScreenInference.tsx` line 146-147: `setModelA({ ... output: resultA.output })` — this is full-res `output`, not preview.

**Fix:** In `handleCompareRun`, store preview paths:
```tsx
if (resultA) store.setModelA({ ...s.modelA, outputPath: resultA.output, previewPath: resultA.preview_output_path });
if (resultB) store.setModelB({ ...s.modelB, outputPath: resultB.output, previewPath: resultB.preview_output_path });
```

Then `ComparisonPanel` compare mode uses `previewPath` for slider, `outputPath` for download.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Server-side preview only** | Backend returns only preview, no full-res until requested | Download/fullscreen needs full-res; would require extra round-trip |
| **Client-side downsampling** | Use `createImageBitmap` + `OffscreenCanvas` to downsample in browser | SPEC-LI-2 handles this for validation; single mode preview already exists from backend |
| **Single `src` prop with `displaySrc` fallback** | ImageViewer uses single `src`, falls back to preview internally | Separation of concerns: `src` = full-res (download), `displaySrc` = preview (slider) |
| **Chosen Approach** | Add `previewSrc`/`displaySrc` props; prefer preview for display | Reuses existing backend preview; minimal component changes; clear separation |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Compare mode preview paths not stored | High | Blocker | SPEC-024 must complete first; store `previewPath` in `CompareModelConfig` (added) |
| Preview path missing for small images | Low | Medium | Fallback: `displaySrc ?? src` handles missing preview gracefully |
| Compare mode slider uses wrong path | Medium | High | Verify `ComparisonPanel` compare mode reads `previewPath` after SPEC-024 |
| TypeScript errors from new props | Low | Medium | Update `ComparisonPanelProps` and `ImageViewerProps` interfaces |

---

## Acceptance Criteria

- [ ] Single mode: slider uses 1024px preview (no OOM on 100MP)
- [ ] Single mode: download button gets full-res
- [ ] Single mode: "Open fullscreen" opens full-res
- [ ] Compare mode: slider uses previews for both models
- [ ] Compare mode: download gets full-res for both
- [ ] No regression: small images still work (preview = full-res if <1024px)
- [ ] TypeScript compiles

---

## Implementation Order

1. Add `previewSrc` prop to `ComparisonPanel` interface
2. Update `ScreenInference` to pass `previewSrc`
3. Update `ComparisonPanel` single mode to use `previewSrc`
4. Update `ImageViewer` to accept `displaySrc`
5. Update `handleCompareRun` to store preview paths
6. Update `ComparisonPanel` compare mode to use preview paths

---

## Related Specs

- **SPEC-LI-2** (Client Validation) — prevents large images
- **SPEC-LI-3** (ImageViewer Hardening) — same component
- **SPEC-024** (Dual Job Tracking) — stores both job results