## Summary
DropZone uses non-standard `File.path` property (Chrome-only, deprecated). Breaks in Firefox, Safari, and web view.

## Spec
See: `docs/specs/SPEC-019-file-path.md`

## Requirements
1. **Replace with Cross-Browser Solution**:
   ```tsx
   function getFilePath(file: File): string {
     if ('path' in file && (file as any).path) return (file as any).path; // Tauri
     if ('webkitRelativePath' in file && file.webkitRelativePath) return file.webkitRelativePath; // Web
     return file.name; // Fallback
   }
   ```

2. **Tauri Enhancement** (optional):
   - Use `@tauri-apps/plugin-dialog` `open()` for file browse
   - Returns full path in Tauri, falls back to web behavior

3. **Update TypeScript**: Remove `File & { path?: string }` cast

## Acceptance Criteria
- [ ] File drag-drop works in Chrome
- [ ] File drag-drop works in Firefox
- [ ] File drag-drop works in Safari
- [ ] File browse works in Tauri (full path)
- [ ] File browse works in web (name only, backend resolves)
- [ ] No TypeScript errors
- [ ] No console warnings

## Labels
`spec`, `priority:P0`, `frontend`, `file-handling`, `cross-browser`