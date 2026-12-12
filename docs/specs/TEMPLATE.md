# SPEC-XXX: [Title]

**Priority:** P0/P1/P2 (Critical/High/Medium)  
**Files:** `frontend/src/...`  
**Dependencies:** SPEC-XXX — for [reason]  
**Estimated Effort:** X-Y hours

---

## Problem

[Clear, concise problem statement. What is broken or missing? What user pain does this address?]

---

## Goals & Non-Goals

**Goals:**
- [Specific, measurable outcome 1]
- [Specific, measurable outcome 2]

**Non-Goals:**
- [Explicitly out of scope: e.g., "Backend changes", "Mobile redesign", "New API design"]
- [Another non-goal]

---

## Requirements

### 1. [Requirement Group Name]

[Detailed requirements with BEFORE/AFTER code snippets where applicable]

```tsx
// File.tsx - specific section
// BEFORE:
...

// AFTER:
...
```

### 2. [Requirement Group Name]

...

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| [Alternative 1] | [Brief description] | [Concrete technical reason: bundle size, browser support, complexity, server cost, etc.] |
| [Alternative 2] | [Brief description] | [Concrete technical reason] |
| **Chosen Approach** | [What we're doing] | [Why this wins] |

> **Note:** Must include ≥2 rejected alternatives with concrete rationale per Feature Spec Standard.

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| [Risk description] | High/Med/Low | High/Med/Low | [Specific mitigation action] |
| [Risk description] | High/Med/Low | High/Med/Low | [Specific mitigation action] |

> **Note:** Distinct from Rollback Plan — these are design/architecture risks, not implementation failures.

---

## Acceptance Criteria

- [ ] [Testable criterion 1]
- [ ] [Testable criterion 2]
- [ ] [Testable criterion 3]
- [ ] `npm test` passes (including new tests for this spec)
- [ ] `npm run typecheck` passes
- [ ] No regression in existing functionality

---

## Implementation Notes

### State Additions
```tsx
// New state variables needed
const [newState, setNewState] = useState(initialValue);
```

### Key Handlers
```tsx
// Handler signatures
const handleEvent = (params) => {
  // Implementation
};
```

### Render Changes
```tsx
// Component JSX changes
<div>...</div>
```

---

## Testing

### Unit Tests (Add to `*.test.tsx`)
- [ ] [Specific test case 1]
- [ ] [Specific test case 2]

### Integration Tests
- [ ] [Integration scenario 1]

### Manual Testing
- [ ] [Browser/device specific test]
- [ ] axe-core scan: 0 violations on [component]
- [ ] Screen reader: NVDA/VoiceOver announces [expected behavior]

---

## Rollback Plan

If issues arise:
1. Revert `[file.tsx]` to previous version
2. [Any dependent file reverts]
3. No breaking changes to shared interfaces

---

## Related Specs

- **SPEC-XXX** — [Relationship: depends on / enables / related to]
- **SPEC-YYY** — [Relationship]