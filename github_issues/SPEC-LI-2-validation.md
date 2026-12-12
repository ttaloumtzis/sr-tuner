## Summary
Create `frontend/src/lib/downsample.ts` with client-side 100MP validation and preview generation. Integrate into `DropZone.tsx`.

## Spec
See: `docs/specs/SPEC-LI-2-validation.md`

## Requirements
1. **Create `downsample.ts`** with:
   - `getImageDimensions(file)` → `{width, height}` via `createImageBitmap`
   - `downsampleImage(file, maxDim)` → `{blob, width, height, objectUrl}` via OffscreenCanvas
   - `exceedsMaxMP(width, height)` → boolean (100MP limit)
   - `revokeObjectUrl(url)` cleanup
   - `formatMP(width, height)` formatting

2. **Integrate in DropZone**:
   - Check dimensions before `onSelect`
   - If >100MP: show warning "Image is X MP (max 100 MP). Continue anyway?" with Confirm/Cancel
   - Generate preview blob instantly for all images
   - Cleanup ObjectURLs on unmount

3. **Update placeholder text**: "Supported: PNG, JPG, WebP • Max: 100 MP (larger requires confirmation)"

## Acceptance Criteria
- `downsample.ts` exports all functions
- DropZone checks dimensions before `onSelect`
- >100MP shows warning with "Continue anyway"/"Cancel"
- Preview generated instantly (1024px) for all images
- Object URLs revoked on unmount (no leaks)
- Works in Chrome, Firefox, Safari, Tauri
- TypeScript compiles
- `npm test` passes (add tests for downsample.ts)

## Critical Path
Core for LI-1, LI-3, LI-4. Must complete before LI-1 preview integration.

## Implementation Notes
- `createImageBitmap` supported in all modern browsers (Safari 14+)
- `OffscreenCanvas` supported in all modern browsers (Safari 16.4+)
- Fallback for older browsers: `Image` + `canvas`
- Preview blob is PNG — small, fast to decode
- Backend still receives original file/path for full-res processing

## Labels
`spec`, `priority:P0`, `frontend`, `large-image`, `validation`