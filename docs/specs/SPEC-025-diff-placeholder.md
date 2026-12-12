# SPEC-025: Diff View Misleading Image

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 507-511)  
**Dependencies:** SPEC-024 (Dual Job Tracking) — needs both outputs  
**Estimated Effort:** 15 minutes

---

## Problem

Difference view shows Model A or B image as placeholder:
```tsx
src={modelA?.outputPath ?? modelB?.outputPath ?? null}
```
Misleading — not a difference.

---

## Goals & Non-Goals

**Goals:**
- Difference view shows "requires both models" message
- No misleading single-model image
- Icon indicates comparison

**Non-Goals:**
- Implement actual diff computation (future backend work)
- Canvas-based client-side diff (OOM risk for 100MP)
- WebGL shader diff

---

## Requirements

### Show Clear Placeholder

```tsx
// ComparisonPanel.tsx lines 501-513:
{viewMode === "difference" && (
  <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column" }}>
    <div style={{ fontSize: 12, color: "var(--muted)", padding: "var(--space-2)", textAlign: "center" }}>
      Difference view (|A-B|) — requires both models to complete.
    </div>
    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--dim)" }}>
      {/* REMOVE ImageViewer — no image to show */}
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} style={{ opacity: 0.3 }}>
        <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
        <path d="M12 6v6l4 2" />
      </svg>
    </div>
  </div>
)}
```

### Future: Compute Diff

When both models done, backend could compute `|A-B|` or frontend could use canvas. For now: placeholder only.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Show Model A with overlay text** | "Waiting for Model B..." on Model A image | Misleading; user may think diff is partial |
| **Hide diff view until both done** | Disable diff tab until both complete | User can't select diff view; confusing |
| **Client-side canvas diff** | `|A-B|` on canvas | 100MP = 400MB RGBA buffer — OOM |
| **Chosen: Clear placeholder** | Text + icon, no image | Honest about state; no misleading image; future-ready |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| User confused why diff not available | Low | Low | Clear message explains requirement |
| Backend never implements diff | Medium | Low | Placeholder is acceptable long-term |
| User expects real diff now | Low | Low | Message says "requires both models to complete" |

---

## Acceptance Criteria

- [ ] Difference view shows "requires both models" message
- [ ] No misleading single-model image
- [ ] Icon indicates comparison
- [ ] TypeScript compiles

---

## Implementation

Replace lines 507-511 in `ComparisonPanel.tsx` with placeholder.

---

## Related Specs

- **SPEC-024** (Dual Job Tracking) — when both done, could enable diff
- **SPEC-LI-1** (Previews) — uses preview paths