# SPEC-019: File.path Deprecation in DropZone

**Priority:** P0 (Critical)  
**Files:** `frontend/src/components/ui/DropZone.tsx` (lines 83, 108)  
**Dependencies:** None  
**Estimated Effort:** 30 minutes

---

## Problem

`DropZone` uses non-standard `File.path` property (Chrome-only, deprecated):
```tsx
const filePath = (file as File & { path?: string }).path || file.name;
```

Breaks in Firefox, Safari, and web view.

---

## Goals & Non-Goals

**Goals:**
- File drag-drop works in Chrome
- File drag-drop works in Firefox
- File drag-drop works in Safari
- File browse works in Tauri (full path)
- File browse works in web (name only, backend resolves)
- No TypeScript errors
- No console warnings

**Non-Goals:**
- Add new file handling library
- Change backend path resolution
- Add new Tauri commands

---

## Requirements

### 1. Replace with Cross-Browser Solution

```tsx
// In handleDrop and handleBrowse
function getFilePath(file: File): string {
  // Tauri: file has .path when dragged from OS
  if ('path' in file && (file as any).path) {
    return (file as any).path;
  }
  // Web standard: webkitRelativePath for directory drag
  if ('webkitRelativePath' in file && file.webkitRelativePath) {
    return file.webkitRelativePath;
  }
  // Fallback: name only (backend resolves)
  return file.name;
}

// Usage:
const filePath = getFilePath(file);
```

### 2. Tauri-Specific Enhancement (Optional)

If Tauri provides file path via invoke:
```tsx
// In handleBrowse (Tauri path)
try {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const selected = await open({ ... });
  if (selected) {
    // selected is already full path in Tauri
    onSelect(selected);
  }
} catch {
  // Web fallback uses file.name
}
```

### 3. Update TypeScript Types

Remove `File & { path?: string }` cast — use `any` or proper type guard.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **File System Access API** | `file.getFile()` for web | Requires user gesture; not supported in all browsers; overkill |
| **Tauri `read_file_path` command** | Custom Tauri command for path | Over-engineering; `File.path` works in Tauri; `open` dialog returns path |
| **Polyfill `File.prototype.path`** | Polyfill on File prototype | Modifies global prototype; risky |
| **Chosen: Feature detection helper** | `getFilePath` with feature checks | Zero deps; covers all cases; minimal code |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Tauri `File.path` not available | Medium | High | Test in Tauri dev mode; `open` dialog returns full path as fallback |
| Firefox `webkitRelativePath` not set | Medium | Medium | Falls back to `file.name`; backend resolves |
| TypeScript errors from `(file as any)` | Low | Low | Use proper type guard: `('path' in file && typeof file.path === 'string')` |
| Drag-drop directory vs file | Low | Low | `webkitRelativePath` handles both; file.name fallback works |

---

## Acceptance Criteria

- [ ] File drag-drop works in Chrome
- [ ] File drag-drop works in Firefox
- [ ] File drag-drop works in Safari
- [ ] File browse works in Tauri (full path)
- [ ] File browse works in web (name only, backend resolves)
- [ ] No TypeScript errors
- [ ] No console warnings

---

## Implementation

Edit `DropZone.tsx`:
- Lines 83, 108: replace path extraction
- Add `getFilePath` helper function
- Remove cast

---

## Related Specs

- **SPEC-LI-2** (Client Validation) — uses same file handling
- **SPEC-LI-4** (Batch Validation) — same