# SPEC-LI-2: Client-Side 100MP Validation & Downsampling

**Priority:** P0 (Critical)  
**Files:** New `frontend/src/lib/downsample.ts`, `frontend/src/components/ui/DropZone.tsx`  
**Dependencies:** SPEC-019 (File.path) — same file  
**Estimated Effort:** 2-3 hours

---

## Problem

UI claims "Max: 100 MP" but has no enforcement. Users can drop 500MP images → backend processes slowly → browser crashes on display.

---

## Goals & Non-Goals

**Goals:**
- `downsample.ts` exports all functions
- DropZone checks dimensions before `onSelect`
- >100MP shows warning with "Continue anyway"/"Cancel"
- Preview generated instantly (1024px) for all images
- Object URLs revoked on unmount (no leaks)
- Works in Chrome, Firefox, Safari, Tauri
- TypeScript compiles

**Non-Goals:**
- Server-side preview generation (already done in backend)
- Progressive image loading (ImageDecoder API — future)
- Client-side diff computation (OOM for 100MP)

---

## Requirements

### 1. Create `frontend/src/lib/downsample.ts`

```typescript
// frontend/src/lib/downsample.ts
"use client";

export const MAX_MEGAPIXELS = 100;

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface DownsampleResult {
  blob: Blob;
  width: number;
  height: number;
  objectUrl: string;
}

/**
 * Get image dimensions without fully decoding.
 * Uses createImageBitmap (off-main-thread, fast).
 */
export async function getImageDimensions(file: File): Promise<ImageDimensions> {
  const bitmap = await createImageBitmap(file);
  const dims = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return dims;
}

/**
 * Check if image exceeds MAX_MEGAPIXELS.
 */
export function exceedsMaxMP(width: number, height: number): boolean {
  return (width * height) / 1_000_000 > MAX_MEGAPIXELS;
}

/**
 * Downsample image to maxDim using OffscreenCanvas.
 * Returns blob + object URL for immediate preview.
 */
export async function downsampleImage(
  file: File,
  maxDim: number = 1024
): Promise<DownsampleResult> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const objectUrl = URL.createObjectURL(blob);
  
  return { blob, width, height, objectUrl };
}

/**
 * Revoke object URL to prevent memory leaks.
 */
export function revokeObjectUrl(url: string): void {
  URL.revokeObjectURL(url);
}

/**
 * Format megapixels for display.
 */
export function formatMP(width: number, height: number): string {
  return ((width * height) / 1_000_000).toFixed(1);
}
```

### 2. Integrate in DropZone

```tsx
// DropZone.tsx - add to handleDrop and handleBrowse
import { getImageDimensions, downsampleImage, exceedsMaxMP, formatMP, revokeObjectUrl } from "../../lib/downsample";

const [localPreview, setLocalPreview] = useState<string | null>(null);
const [showSizeWarning, setShowSizeWarning] = useState(false);
const [pendingFile, setPendingFile] = useState<File | null>(null);

// In handleDrop / handleBrowse:
const handleFileSelect = async (file: File) => {
  // 1. Check dimensions
  const dims = await getImageDimensions(file);
  const mp = formatMP(dims.width, dims.height);
  
  if (exceedsMaxMP(dims.width, dims.height)) {
    // 2. Show warning, require confirmation
    setPendingFile(file);
    setShowSizeWarning(true);
    return;
  }
  
  // 3. Generate preview for instant feedback
  const preview = await downsampleImage(file);
  setLocalPreview(preview.objectUrl);
  
  // 4. Call onSelect with file (backend gets full path)
  onSelect(file);
};

// Warning UI (render in DropZone):
{showSizeWarning && (
  <div className="inline-alert inline-alert-warning" style={{ marginTop: "var(--space-2)" }}>
    <span>Image is {mp} MP (max 100 MP). Large images may cause browser crashes.</span>
    <div style={{ display: "flex", gap: "var(--space-2)", marginTop: "var(--space-2)" }}>
      <button onClick={() => confirmLargeFile()}>Continue anyway</button>
      <button onClick={() => cancelLargeFile()}>Cancel</button>
    </div>
  </div>
)}

const confirmLargeFile = async () => {
  if (!pendingFile) return;
  const preview = await downsampleImage(pendingFile);
  setLocalPreview(preview.objectUrl);
  onSelect(pendingFile);
  setShowSizeWarning(false);
  setPendingFile(null);
};

const cancelLargeFile = () => {
  setShowSizeWarning(false);
  setPendingFile(null);
};

// Cleanup on unmount:
useEffect(() => {
  return () => {
    if (localPreview) revokeObjectUrl(localPreview);
  };
}, [localPreview]);
```

### 3. Update Placeholder Text

```tsx
// ComparisonPanel.tsx line 266:
<span style={{ fontSize: 11, color: "var(--dim)", fontFamily: "var(--font-mono)" }}>
  Supported: PNG, JPG, WebP  •  Max: 100 MP (larger requires confirmation)
</span>
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Server-side only validation** | Backend rejects >100MP | User feedback delayed; browser may crash before response |
| **File System Access API** | `file.getFile()` for web | Requires user gesture; not all browsers; overkill |
| **ImageDecoder API** | Progressive decode | Chrome 94+ only; Safari not supported |
| **Chosen: createImageBitmap + OffscreenCanvas** | Native APIs; off-main-thread; all modern browsers | Safari 14+ support confirmed; fallback path documented |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `createImageBitmap` Safari <14 fails | High | High | Add try/catch fallback: `new Image()` + `canvas` for Safari <14 |
| `OffscreenCanvas` not in Safari <16 | Medium | Medium | Safari 16.4+ supports; fallback to `canvas` + `drawImage` |
| >500MP image OOM before downsample | Medium | High | `createImageBitmap` decodes full; add size check via HEAD request? |
| Object URL leak on error | Low | Medium | `finally` block + `useEffect` cleanup |

---

## Acceptance Criteria

- [ ] `downsample.ts` exports all functions
- [ ] DropZone checks dimensions before `onSelect`
- [ ] >100MP shows warning with "Continue anyway"/"Cancel"
- [ ] Preview generated instantly (1024px) for all images
- [ ] Object URLs revoked on unmount (no leaks)
- [ ] Works in Chrome, Firefox, Safari, Tauri
- [ ] TypeScript compiles
- [ ] `npm test` passes (add tests for downsample.ts)

---

## Implementation Notes

- `createImageBitmap` supported in all modern browsers (including Safari 14+)
- `OffscreenCanvas` supported in all modern browsers (Safari 16.4+)
- Fallback for older browsers: use `Image` + `canvas` (if needed)
- Preview blob is PNG — small, fast to decode
- Backend still receives original file/path for full-res processing

---

## Related Specs

- **SPEC-019** (File.path) — same file, integrate together
- **SPEC-LI-1** (Previews) — uses same preview concept
- **SPEC-LI-3** (ImageViewer Hardening) — uses revokeObjectUrl
- **SPEC-LI-4** (Batch Validation) — reuses downsample.ts