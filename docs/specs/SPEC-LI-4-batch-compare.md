# SPEC-LI-4: Batch/Compare Mode Validation

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/SettingsRail.tsx`, `frontend/src/screens/inference/CompareSettingsPanel.tsx`  
**Dependencies:** SPEC-LI-2 (downsample.ts), SPEC-019 (File.path)  
**Estimated Effort:** 1 hour

---

## Problem

Batch and Compare modes lack the 100MP validation added in SPEC-LI-2 for Single mode.

---

## Goals & Non-Goals

**Goals:**
- Batch mode: each file validated on add
- Batch mode: >100MP shows confirm dialog
- Compare mode: Model A/B input validated on select
- Compare mode: >100MP shows warning, disables Run until confirmed
- Previews generated for batch/compare items
- Reuses `downsample.ts` functions

**Non-Goals:**
- Change backend upload API
- Add new validation endpoints
- Modify batch processing logic

---

## Requirements

### 1. SettingsRail (Batch Mode) — Validate Batch Items

```tsx
// SettingsRail.tsx - in addBatchItems handler (store action)
import { getImageDimensions, exceedsMaxMP, formatMP } from "../../lib/downsample";

// Better: Validate in SettingsRail before calling store
// In SettingsRail batch mode DropZone onSelect:
const handleBatchFileSelect = async (files: File[]) => {
  for (const file of files) {
    const dims = await getImageDimensions(file);
    if (exceedsMaxMP(dims.width, dims.height)) {
      // Show warning per file
      const confirm = window.confirm(`${file.name} (${formatMP(dims.width, dims.height)} MP) exceeds 100 MP. Add anyway?`);
      if (!confirm) continue;
    }
    store.addBatchItems([file]);
  }
};
```

### 2. CompareSettingsPanel — Validate Model A/B Inputs

```tsx
// CompareSettingsPanel.tsx - in onInputChange handlers
import { getImageDimensions, exceedsMaxMP, downsampleImage, revokeObjectUrl } from "../../lib/downsample";

const [modelAPreview, setModelAPreview] = useState<string | null>(null);
const [modelBPreview, setModelBPreview] = useState<string | null>(null);
const [modelAWarning, setModelAWarning] = useState(false);
const [modelBWarning, setModelBWarning] = useState(false);

// In onModelAInputSelect / onModelBInputSelect:
const handleModelAInputSelect = async (file: File) => {
  const dims = await getImageDimensions(file);
  if (exceedsMaxMP(dims.width, dims.height)) {
    setModelAWarning(true);
    // Show warning, require confirm
    return;
  }
  const preview = await downsampleImage(file);
  setModelAPreview(preview.objectUrl);
  onModelAChange({ inputPath: file.name, inputFile: file }); // Store File for backend
};
```

### 3. Disable Run Buttons for Unconfirmed Large Images

```tsx
// In CompareSettingsPanel, disable Run if warning unconfirmed:
const canRun = canRun && !modelAWarning && !modelBWarning;
// Or add confirmed flag
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Server-side validation only** | Backend rejects >100MP | User feedback delayed; browser may crash |
| **Shared config disables Run** | Single validation for both models | Model A/B independent; one valid shouldn't block other |
| **Chosen: Per-model validation** | Separate validation per model | Independent; clear feedback per model |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| DropZone needs to pass File to onSelect | Medium | High | Modify DropZone to call `onSelect(file)` with File object |
| Batch items store File vs path | Low | Medium | Batch stores name; backend resolves; compare stores File for upload |
| TypeScript errors from File type | Low | Low | Add `inputFile?: File` to CompareModelConfig |

---

## Acceptance Criteria

- [ ] Batch mode: each file validated on add
- [ ] Batch mode: >100MP shows confirm dialog
- [ ] Compare mode: Model A/B input validated on select
- [ ] Compare mode: >100MP shows warning, disables Run until confirmed
- [ ] Previews generated for batch/compare items
- [ ] Reuses `downsample.ts` functions
- [ ] TypeScript compiles

---

## Implementation Notes

- May need to modify `DropZone` to pass `File` object to `onSelect` (currently passes path string)
- Store `File` in compare model config for backend upload
- Batch items already store `inputPath` as name — backend resolves full path

---

## Related Specs

- **SPEC-LI-2** (Validation) — core logic
- **SPEC-019** (File.path) — DropZone changes
- **SPEC-024** (Dual Job Tracking) — compare mode jobs