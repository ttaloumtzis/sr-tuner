## Summary
Single mode uses previews for slider display; compare mode stores preview paths for both models.

## Spec
See: `docs/specs/SPEC-LI-1-previews.md`

## Requirements
1. **ScreenInference**: Pass `previewSrc={store.result?.preview_output_path}` to ComparisonPanel
2. **ComparisonPanel single mode**: Use `previewSrc` for slider display, `resultSrc` for download/fullscreen
3. **ImageViewer**: Add `displaySrc` prop (for preview), keep `src` for download/zoom
   - `const displaySource = displaySrc ?? src`
4. **Toolbar "Open fullscreen"**: Uses `src` (full-res), slider uses `displaySrc`
5. **Compare mode**: In `handleCompareRun`, store preview paths:
   ```tsx
   if (resultA) store.setModelA({ ...s.modelA, outputPath: resultA.output, previewPath: resultA.preview_output_path });
   if (resultB) store.setModelB({ ...s.modelB, outputPath: resultB.output, previewPath: resultB.preview_output_path });
   ```
6. **ComparisonPanel compare mode**: Use `previewPath` for slider, `outputPath` for download

## Acceptance Criteria
- [ ] Single mode: slider uses 1024px preview (no OOM on 100MP)
- [ ] Single mode: download button gets full-res
- [ ] Single mode: "Open fullscreen" opens full-res
- [ ] Compare mode: slider uses previews for both models
- [ ] Compare mode: download gets full-res for both
- [ ] No regression: small images still work (preview = full-res if <1024px)
- [ ] TypeScript compiles

## Dependencies
- **SPEC-LI-2** (Validation) — provides preview generation
- **SPEC-024** (Dual Job Tracking) — provides `preview_output_path` for compare mode

## Critical Path
Depends on SPEC-LI-2 and SPEC-024. Must complete before Phase 2 complete.

## Implementation Order
1. Add `previewSrc` prop to `ComparisonPanel` interface
2. Update `ScreenInference` to pass `previewSrc`
3. Update `ComparisonPanel` single mode to use `previewSrc`
4. Update `ImageViewer` to accept `displaySrc`
5. Update `handleCompareRun` to store preview paths
6. Update `ComparisonPanel` compare mode to use preview paths

## Labels
`spec`, `priority:P0`, `frontend`, `large-image`, `previews`