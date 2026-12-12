# SPEC-LI-3: ImageViewer Hardening

**Priority:** P0 (Critical)  
**Files:** `frontend/src/components/ui/ImageViewer.tsx`  
**Dependencies:** SPEC-LI-1 (Previews), SPEC-LI-2 (downsample.ts)  
**Estimated Effort:** 1-2 hours

---

## Problem

`ImageViewer` has multiple issues:
1. **ObjectURL memory leak** — `URL.createObjectURL` never revoked
2. **No OOM handling** — large images crash tab silently
3. **Blocking decode** — `img.src` decodes on main thread
4. **No lazy loading** — images load immediately even if off-screen

---

## Goals & Non-Goals

**Goals:**
- No ObjectURL leaks (verified in DevTools Memory tab)
- 200MP image shows "Image too large" with Download button
- `img.decode()` used for async decode
- `loading="lazy"` on img
- `displaySrc` prop works (preview for slider, full-res for download)

**Non-Goals:**
- Progressive image loading (ImageDecoder API — future)
- Client-side diff computation (OOM for 100MP)
- Progressive image streaming

---

## Requirements

### 1. Fix ObjectURL Leak

```tsx
// ImageViewer.tsx
const objectUrlRef = useRef<string | null>(null);

// In handleImageLoad / when setting src:
useEffect(() => {
  if (!src) return;
  
  // Revoke previous
  if (objectUrlRef.current) {
    URL.revokeObjectURL(objectUrlRef.current);
  }
  
  // Create new if File
  if (src instanceof File) {
    objectUrlRef.current = URL.createObjectURL(src);
  }
  
  return () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };
}, [src]);

// In img src:
src={src instanceof File ? objectUrlRef.current : src}
```

### 2. Add OOM Error Handling

```tsx
const [oomError, setOomError] = useState(false);

const handleImageError = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
  // Check for OOM
  const err = e.currentTarget as HTMLImageElement & { error?: { message?: string } };
  if (err.error?.message?.includes('Out of memory') || err.error?.message?.includes('OOM')) {
    setOomError(true);
    setError(true);
    return;
  }
  
  setError(true);
  setLoading(false);
  onError?.();
}, [onError]);

// In render:
{oomError && (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-3)", color: "var(--muted)", padding: "var(--space-6)" }}>
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="10" stroke="currentColor" />
      <path d="M12 8v4M12 16h.01" stroke="currentColor" strokeWidth={1.5} />
    </svg>
    <span>Image too large to display in browser</span>
    <div style={{ display: "flex", gap: "var(--space-2)" }}>
      <button onClick={() => window.open(typeof src === "string" ? src : objectUrlRef.current || "", "_blank")} style={toolbarBtnStyle}>
        Download full-res
      </button>
      <button onClick={() => { setOomError(false); setError(false); }} style={toolbarBtnStyle}>
        Retry
      </button>
    </div>
  </div>
)}
```

### 3. Async Decode with `img.decode()`

```tsx
const handleImageLoad = useCallback(async (e: React.SyntheticEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  try {
    await img.decode(); // Async decode, off main thread
  } catch {
    // Ignore decode errors
  }
  setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
  onLoad?.(img.naturalWidth, img.naturalHeight);
  setLoading(false);
  resetView();
}, [onLoad, resetView]);
```

### 4. Add Lazy Loading

```tsx
// Add to img element:
loading="lazy"
```

### 5. Accept `displaySrc` Prop (SPEC-LI-1)

```tsx
interface ImageViewerProps {
  src: string | File | null;           // Full-res (download, fullscreen)
  displaySrc?: string | File | null;   // Preview for display
  // ...
}

// Use displaySrc for img src, src for download
const displaySource = displaySrc ?? src;
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **`createImageBitmap` + OffscreenCanvas** | Full decode off main thread | More complex; `img.decode()` is simpler and standard |
| **Progressive decode (ImageDecoder)** | Streaming decode | Chrome 94+ only; Safari not supported |
| **Server-side preview only** | Backend generates all previews | `ImageViewer` used for local files too; client decode needed |
| **Chosen: `img.decode()` + `objectUrlRef`** | Standard async decode + leak fix | Simple; standard API; solves both issues |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `img.decode()` Safari <15.4 fails | Medium | Medium | Try/catch fallback; Safari 15.4+ supports |
| OOM detection not reliable | Medium | High | Check `error.message` for "Out of memory"; fallback UI |
| `objectUrlRef` not cleaned on unmount | Low | Medium | `useEffect` cleanup handles; verified in DevTools |
| `displaySrc` conflicts with `src` | Low | Low | `displaySource = displaySrc ?? src` pattern |

---

## Acceptance Criteria

- [ ] No ObjectURL leaks (verified in DevTools Memory tab)
- [ ] 200MP image shows "Image too large" with Download button
- [ ] `img.decode()` used for async decode
- [ ] `loading="lazy"` on img
- [ ] `displaySrc` prop works (preview for slider, full-res for download)
- [ ] TypeScript compiles
- [ ] Existing tests pass

---

## Implementation Order

1. Add `objectUrlRef` + cleanup effect
2. Add `oomError` state + error UI
3. Add `img.decode()` in `handleImageLoad`
4. Add `loading="lazy"`
5. Add `displaySrc` prop + use for img src
6. Update toolbar download to use `src`

---

## Related Specs

- **SPEC-LI-1** (Previews) — provides `displaySrc`
- **SPEC-LI-2** (Validation) — uses `revokeObjectUrl`
- **SPEC-017** (Touch ImageViewer) — same component