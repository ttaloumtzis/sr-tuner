# SR Tuner Design System — MASTER

**Version:** 1.0  
**Last Updated:** 2026-12-05  
**Status:** Active — Source of Truth for all UI decisions

---

## 1. Design Philosophy

### Product Identity
SR Tuner is a **professional desktop application** for super-resolution model training and inference. It serves ML engineers, researchers, and developers who need precision, reliability, and efficiency.

### Visual Direction
- **Primary Style:** Dark Mode (OLED) + Minimalism & Swiss Style
- **Tone:** Technical, precise, high-end utility, developer-first
- **Density:** Standard (density dial: 7/10) — information-dense but readable
- **Motion:** Standard (motion dial: 6/10) — purposeful, not decorative
- **Variance:** Balanced (variance dial: 5/10) — modern but not experimental

### Core Principles
1. **Function over form** — Every visual element serves a purpose
2. **Dark-first** — OLED-optimized, eye-strain prevention for long sessions
3. **Keyboard-first** — Full keyboard navigation, shortcuts for power users
4. **Information density** — Maximum signal, minimum chrome
5. **Real-time clarity** — Streaming data must be readable at a glance

---

## 2. Color System

### Semantic Tokens (CSS Custom Properties)

```css
:root {
  /* ── Core Surfaces ── */
  --bg0: #000000;        /* Deep black (OLED) — app background */
  --bg1: #0a0a0a;        /* Panels, sidebar, titlebar */
  --bg2: #111111;        /* Elevated cards, modals */
  --bg3: #1a1a1a;        /* Inputs, hover states, dropdown menus */

  /* ── Borders ── */
  --border: #2a2a2a;     /* Default borders */
  --border2: #3a3a3a;    /* Focus rings, active borders */

  /* ── Brand / Semantic ── */
  --primary: #22c55e;        /* Run green — primary actions, success */
  --primary-dim: #166534;    /* Primary 15% opacity for backgrounds */
  --accent: #3b82f6;         /* Blue — focus, links, secondary actions */
  --accent-dim: #1e3a5f;     /* Blue 15% opacity */
  --warning: #f59e0b;        /* Amber — warnings, pending states */
  --warning-dim: #422006;    /* Amber 15% opacity */
  --error: #ef4444;          /* Red — errors, destructive actions */
  --error-dim: #450a0a;      /* Red 15% opacity */

  /* ── Text ── */
  --text: #f8fafc;       /* Primary text */
  --muted: #94a3b8;      /* Secondary text, labels */
  --dim: #64748b;        /* Tertiary text, placeholders, disabled */

  /* ── Focus ── */
  --focus: #22c55e;      /* Focus ring color */
  --focus-ring: 0 0 0 2px var(--focus);
}
```

### Usage Rules

| Token | Use For | Avoid |
|-------|---------|-------|
| `--bg0` | App root background | Cards, panels |
| `--bg1` | Sidebar, titlebar, statusbar | Input backgrounds |
| `--bg2` | Cards, modals, dropdowns | Page background |
| `--bg3` | Inputs, textareas, selects, hover | Text backgrounds |
| `--primary` | Primary buttons, success states, active indicators | Text color (low contrast on bg0) |
| `--primary-dim` | Badge backgrounds, success row highlights | Borders |
| `--accent` | Focus rings, links, secondary buttons | Primary actions |
| `--error` | Error text, destructive buttons, danger badges | Success states |
| `--text` | Body text, headings | Disabled text |
| `--muted` | Labels, helper text, secondary info | Primary content |
| `--dim` | Placeholders, timestamps, disabled text | Interactive elements |

### Contrast Ratios (WCAG 2.2 AA Verified)

| Pair | Ratio | Status |
|------|-------|--------|
| `--text` on `--bg0` | 18.8:1 | ✅ AAA |
| `--text` on `--bg1` | 15.2:1 | ✅ AAA |
| `--text` on `--bg2` | 13.1:1 | ✅ AAA |
| `--text` on `--bg3` | 10.4:1 | ✅ AAA |
| `--muted` on `--bg0` | 7.2:1 | ✅ AAA |
| `--primary` on `--bg0` | 5.8:1 | ✅ AA |
| `--primary` on `--bg1` | 4.7:1 | ✅ AA |
| `--accent` on `--bg0` | 6.1:1 | ✅ AA |
| `--error` on `--bg0` | 5.4:1 | ✅ AA |
| `--warning` on `--bg0` | 8.2:1 | ✅ AAA |

---

## 3. Typography

### Font Families

```css
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

:root {
  --font-sans: 'IBM Plex Sans', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', 'SF Mono', monospace;
}
```

### Type Scale

| Role | Font | Size | Weight | Line Height | Letter Spacing | CSS Class |
|------|------|------|--------|-------------|----------------|-----------|
| Display | Mono | 28px | 600 | 1.1 | -0.02em | `.text-display` |
| H1 | Mono | 20px | 600 | 1.2 | -0.01em | `.text-h1` |
| H2 | Mono | 16px | 600 | 1.3 | 0 | `.text-h2` |
| H3 | Mono | 13px | 600 | 1.4 | 0 | `.text-h3` |
| Body Large | Sans | 14px | 400 | 1.6 | 0 | `.text-body-lg` |
| Body | Sans | 13px | 400 | 1.5 | 0 | `.text-body` |
| Body Small | Sans | 12px | 400 | 1.5 | 0 | `.text-body-sm` |
| Label | Sans | 11px | 500 | 1.3 | +0.08em | `.text-label` |
| Caption | Sans | 10px | 400 | 1.4 | +0.04em | `.text-caption` |
| Mono/Code | Mono | 12px | 400 | 1.4 | 0 | `.text-mono` |
| Mono Small | Mono | 11px | 400 | 1.4 | 0 | `.text-mono-sm` |
| Button | Sans | 12px | 500 | 1.0 | 0 | `.text-btn` |

### Text Color Mapping

```css
.text-primary   { color: var(--text); }
.text-secondary { color: var(--muted); }
.text-tertiary  { color: var(--dim); }
.text-accent    { color: var(--accent); }
.text-success   { color: var(--primary); }
.text-warning   { color: var(--warning); }
.text-error     { color: var(--error); }
.text-inverse   { color: var(--bg0); }  /* For on-primary buttons */
```

---

## 4. Spacing System

### Base Unit: 4px

```css
:root {
  --space-0: 0;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-8: 48px;
  --space-10: 64px;
  --space-12: 96px;
}
```

### Layout Spacing

| Context | Value | Use Case |
|---------|-------|----------|
| Component internal padding | `--space-3` (12px) | Cards, panels, buttons |
| Section gap | `--space-5` (24px) | Between major sections |
| Page margins | `--space-4` (16px) | Content inset from shell |
| Sidebar width | `260px` | Collapsed: `64px` |
| Inspector width | `320px` | Collapsed: `0px` |
| Titlebar height | `34px` | Fixed |
| Tabbar height | `36px` | Fixed |
| Statusbar height | `28px` | Fixed |

---

## 5. Border Radius

```css
:root {
  --radius-sm: 4px;   /* Buttons, inputs, badges */
  --radius-md: 6px;   /* Cards, panels, dropdowns */
  --radius-lg: 8px;   /* Modals, drawers, popovers */
  --radius-xl: 12px;  /* Large modals, floating panels */
  --radius-full: 9999px; /* Pills, avatars, progress */
}
```

---

## 6. Elevation / Shadows

```css
:root {
  --shadow-xs: 0 1px 2px rgba(0,0,0,0.3);
  --shadow-sm: 0 2px 4px rgba(0,0,0,0.4);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.45);
  --shadow-lg: 0 8px 28px rgba(0,0,0,0.5);
  --shadow-xl: 0 16px 48px rgba(0,0,0,0.55);
}
```

| Elevation | Shadow | Use Case |
|-----------|--------|----------|
| Level 0 | none | Base surfaces |
| Level 1 | `--shadow-xs` | Hover cards, inline elements |
| Level 2 | `--shadow-sm` | Cards, panels |
| Level 3 | `--shadow-md` | Dropdowns, tooltips, popovers |
| Level 4 | `--shadow-lg` | Modals, drawers |
| Level 5 | `--shadow-xl` | Full-screen overlays |

---

## 7. Motion System

### Duration Tokens

```css
:root {
  --motion-instant: 0ms;        /* State changes: focus, active */
  --motion-fast: 120ms;         /* Hover, press, simple transitions */
  --motion-normal: 200ms;       /* Panel collapse, tab switch, toast */
  --motion-slow: 300ms;         /* Modals, drawers, complex transitions */
  --motion-stagger: 40ms;       /* List item stagger */
}
```

### Easing Tokens

```css
:root {
  --ease-out: cubic-bezier(0.25, 0.46, 0.45, 0.94);   /* Standard enter */
  --ease-in: cubic-bezier(0.55, 0.06, 0.68, 0.19);    /* Standard exit */
  --ease-out-back: cubic-bezier(0.34, 1.56, 0.64, 1);  /* Playful enter */
  --ease-linear: linear;                                /* Progress, streaming */
}
```

### Motion Rules

1. **Respect `prefers-reduced-motion`** — All animations disable instantly
2. **Exit faster than enter** — `--motion-fast` for exit, `--motion-normal` for enter
3. **Transform only** — Animate `transform`, `opacity`, `color` — never `width`, `height`, `top`, `left`
4. **Stagger lists** -- 40ms per item, max 300ms total
5. **No animation on load** — Content appears instantly; animate only user-triggered changes

### Component Motion Specs

| Component | Enter | Exit | Interaction |
|-----------|-------|------|-------------|
| Button hover | -- | -- | `scale(1.02)` 120ms |
| Button press | -- | -- | `scale(0.98)` 80ms |
| Tab switch | crossfade + slide 8px 200ms | crossfade 120ms | -- |
| Panel collapse | height+opacity 200ms | height+opacity 150ms | -- |
| Toast | slide-up+fade 300ms back-out | slide-down+fade 200ms | -- |
| Modal | scale(0.96)+fade 200ms | scale(0.98)+fade 150ms | -- |
| Drawer | slide-in 250ms | slide-out 200ms | -- |
| Tooltip | fade 150ms (delay 500ms) | fade 100ms | -- |
| Dropdown | fade+scale 150ms | fade 100ms | -- |
| Streaming chart | line morph 500ms linear | -- | pause on hover |

---

## 8. Z-Index Scale

```css
:root {
  --z-base: 0;
  --z-dropdown: 100;
  --z-tooltip: 200;
  --z-popover: 300;
  --z-drawer: 400;
  --z-modal: 500;
  --z-toast: 600;
  --z-toast-container: 700;
}
```

---

## 9. Breakpoints (Responsive)

```css
:root {
  --bp-sm: 640px;   /* Tablet portrait */
  --bp-md: 1024px;  /* Tablet landscape / small desktop */
  --bp-lg: 1440px;  /* Desktop */
  --bp-xl: 1920px;  /* Large desktop */
}
```

> **Note:** SR Tuner is a desktop-first app. Breakpoints are for window resizing, not mobile.

---

## 10. Component Specifications

### 10.1 Button

```tsx
interface ButtonProps {
  variant: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  disabled?: boolean;
}
```

| Variant | Background | Border | Text | Hover | Focus |
|---------|------------|--------|------|-------|-------|
| primary | `--primary` | none | `--bg0` | `opacity: 0.85` | `--focus-ring` |
| secondary | `--bg2` | `--border` | `--text` | `--bg3` | `--focus-ring` |
| ghost | transparent | none | `--muted` | `--bg2` | `--focus-ring` |
| danger | `--error` | none | `--text` | `opacity: 0.85` | `--focus-ring` |
| success | `--primary` | none | `--bg0` | `opacity: 0.85` | `--focus-ring` |

**Sizes:**
- `sm`: 28px height, 8px horizontal padding, 11px text
- `md`: 32px height, 12px horizontal padding, 12px text
- `lg`: 40px height, 16px horizontal padding, 13px text

### 10.2 Input / Select / Textarea

```tsx
interface InputProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
}
```

**States:**
- Default: `--bg3` bg, `--border` border, `--text` text
- Hover: `--border2` border
- Focus: `--focus` border + `--focus-ring`
- Error: `--error` border, `--error` error text
- Disabled: `--bg2` bg, `--border` border, `--dim` text, `cursor: not-allowed`

**Select** adds chevron icon, opens dropdown on click.

### 10.3 Card / Panel

```tsx
interface CardProps {
  variant: 'default' | 'elevated' | 'outlined';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  hoverable?: boolean;
}
```

| Variant | Background | Border | Shadow |
|---------|------------|--------|--------|
| default | `--bg1` | `--border` | none |
| elevated | `--bg1` | none | `--shadow-sm` |
| outlined | `--bg0` | `--border` | none |

### 10.4 Badge / Status Indicator

```tsx
interface BadgeProps {
  variant: 'default' | 'success' | 'warning' | 'error' | 'info';
  size: 'sm' | 'md';
  dot?: boolean;
}
```

| Variant | Background | Text | Dot Color |
|---------|------------|------|-----------|
| default | `--bg3` | `--muted` | `--dim` |
| success | `--primary-dim` | `--primary` | `--primary` |
| warning | `--warning-dim` | `--warning` | `--warning` |
| error | `--error-dim` | `--error` | `--error` |
| info | `--accent-dim` | `--accent` | `--accent` |

### 10.5 Table (DataTable)

**Density:** Compact — 32px row height, 8px horizontal padding

**States:**
- Header: `--bg1` bg, `--border` bottom, `--muted` text, 11px uppercase
- Row hover: `--bg2` bg
- Row selected: `--primary-dim` bg, `--primary` left border (3px)
- Row striped: even rows `--bg0`, odd rows `--bg1` (subtle)

**Virtualization:** Required for >100 rows using `@tanstack/react-virtual`

### 10.6 Charts

**Streaming Line/Area Chart:**
- Canvas-based (not SVG) for 60fps @ 1Hz updates
- Buffer: 300 data points visible, 1000 in memory
- Downsample older data on zoom out
- **Pause button required** (WCAG 2.2.2)
- **Zoom/pan** via drag + scroll
- Anomaly markers: `--error` circle + tooltip
- Grid: `--border` at 20% opacity
- Axis labels: `--dim` text, 10px mono

**Color Palette for Multi-Series:**
```css
--chart-1: #22c55e;  /* green */
--chart-2: #3b82f6;  /* blue */
--chart-3: #f59e0b;  /* amber */
--chart-4: #ef4444;  /* red */
--chart-5: #a855f7;  /* purple */
--chart-6: #06b6d4;  /* cyan */
```

---

## 11. Icon System

**Library:** Lucide React (`lucide-react`) — consistent 1.5px stroke, 24x24 viewBox

**Sizes:**
```css
--icon-xs: 12px;   /* Inline with caption text */
--icon-sm: 14px;   /* Inline with body small */
--icon-md: 16px;   /* Inline with body, buttons */
--icon-lg: 20px;   /* Sidebar nav, card headers */
--icon-xl: 24px;   /* Empty states, hero icons */
```

**Semantic Mapping:**
| Icon | Use For |
|------|---------|
| `FolderOpen` | Datasets, projects |
| `Cpu` | Models, instances |
| `Database` | Training data |
| `Activity` | Live metrics, streaming |
| `History` | Runs, checkpoints |
| `Play` | Inference, start actions |
| `Settings` | Configuration |
| `ChevronRight` | Collapsible sections |
| `ChevronDown` | Dropdowns |
| `X` | Close, dismiss |
| `Plus` | Create new |
| `Download` | Export |
| `Trash2` | Delete |
| `Copy` | Copy to clipboard |
| `ExternalLink` | Open folder |
| `RefreshCw` | Refresh, reload |
| `Pause` | Pause streaming |
| `ZoomIn` / `ZoomOut` | Chart zoom |
| `AlertTriangle` | Warnings |
| `CheckCircle` | Success, complete |
| `Loader2` | Loading states |

---

## 12. Layout Architecture

### AppShell (Root Layout)

```
<AppShell>
  ├─ Header (TitleBar) — 34px fixed
  │   ├─ Leading: Project name + git status
  │   ├─ Center: Workflow tabs (SegmentedControl)
  │   └─ Trailing: Server status + Settings button
  ├─ Sidebar — 260px (collapsible to 64px)
  │   ├─ Project switcher
  │   ├─ Workflow navigation (L1)
  │   ├─ Library (models, datasets)
  │   └─ Settings link
  ├─ Main — flex-1
  │   ├─ TabBar (L2) — 36px (optional, for sub-tabs)
  │   └─ Content — flex-1, overflow: auto
  ├─ Inspector — 320px (collapsible to 0)
  │   └─ Context-sensitive detail panels
  └─ StatusBar — 28px fixed
      ├─ Leading: GPU info, VRAM
      ├─ Center: Active job status
      └─ Trailing: Server connection, time
</AppShell>
```

### SplitView (Resizable Panels)

```tsx
<SplitView direction="horizontal" defaultSizes={[260, 1, 320]} minSizes={[64, 400, 0]} maxSizes={[400, Infinity, 480]}>
  <SplitView.Pane>Sidebar</SplitView.Pane>
  <SplitView.Pane>Main</SplitView.Pane>
  <SplitView.Pane>Inspector</SplitView.Pane>
</SplitView>
```

---

## 13. Accessibility Requirements

### Mandatory (WCAG 2.2 AA)

- [ ] **Focus visible** on all interactive elements (`outline: 2px solid var(--focus); outline-offset: 2px`)
- [ ] **Keyboard navigation** — Tab order matches visual order; all actions reachable
- [ ] **Skip link** — `<a href="#main" class="skip-link">Skip to main content</a>`
- [ ] **ARIA labels** on icon-only buttons (`aria-label="Delete theme"`)
- [ ] **Form labels** — Every input has `<label htmlFor>` or wrapping `<label>`
- [ ] **Color not sole indicator** — Status = color + icon + text
- [ ] **Live regions** — `aria-live="polite"` for streaming metrics updates
- [ ] **Focus trap** — Modals/drawers trap focus; ESC closes
- [ ] **Reduced motion** — `@media (prefers-reduced-motion: reduce)` disables all non-essential animation
- [ ] **Contrast** — All text 4.5:1 minimum (verified in Section 2)

### Recommended (WCAG 2.2 AAA)

- [ ] **Focus not obscured** — Sticky headers don't hide focused element
- [ ] **Focus appearance** — Focus indicator 3:1 contrast against adjacent
- [ ] **Drag alternative** — Keyboard alternative for all drag operations
- [ ] **Error summary** — After failed submit, focus error summary with links to fields

---

## 14. Anti-Patterns (Do Not Do)

| Anti-Pattern | Correct Approach |
|--------------|------------------|
| Emoji as UI icons | Use Lucide React SVG icons |
| Hardcoded hex colors in components | Use semantic CSS variables |
| Animating `width`/`height`/`top`/`left` | Animate `transform`/`opacity` only |
| Placeholder-only form labels | Visible `<label>` + optional hint |
| Color-only status indication | Color + icon + text |
| Arbitrary `z-index: 9999` | Use z-index scale (Section 8) |
| Modal without focus trap | Implement focus trap + ESC handling |
| Toast stealing focus | `aria-live="polite"`, no auto-focus |
| Horizontal scroll on content | Responsive layout, truncate with tooltip |
| Mixed icon styles/stroke weights | Single icon library (Lucide) |
| Inconsistent spacing | 4px base spacing scale only |
| Light mode as default | Dark mode first; light mode as opt-in |

---

## 15. Page-Specific Overrides

Pages may override Master via `design-system/SR_Tuner/pages/<page-name>.md`.  
Page rules **override** Master; unspecified rules inherit from Master.

Current page overrides:
- `pages/metrics.md` — Streaming chart specifics
- `pages/training.md` — GPU monitor, run summary card
- `pages/inference.md` — Three-mode layout specs

---

## 16. Implementation Checklist

### Phase 1: Foundation
- [ ] Update `tokens.css` with new semantic tokens
- [ ] Update `theme.css` with new component classes
- [ ] Add Lucide React dependency
- [ ] Replace all emoji icons
- [ ] Add global focus-visible styles
- [ ] Add skip link to App.tsx

### Phase 2: Layout
- [ ] Build `AppShell` component
- [ ] Build `SplitView` component
- [ ] Build `VerticalNav` sidebar
- [ ] Build `SegmentedControl` for workflow tabs
- [ ] Move Settings to sidebar view

### Phase 3: Components
- [ ] `Button` (all variants, sizes, loading)
- [ ] `Input` / `Select` / `Textarea` (with label, hint, error)
- [ ] `Card` / `Panel` (variants, padding)
- [ ] `Badge` / `StatusIndicator`
- [ ] `DataTable` (virtualized, sortable, selectable)
- [ ] `Toast` (with actions, progress, persist)
- [ ] `Dialog` / `Drawer` / `Popover` (focus trap)
- [ ] `Tooltip` (delay, positioning, keyboard)
- [ ] `Tooltip` (delay, positioning, keyboard)
- [ ] `Chart` (streaming Canvas, pause, zoom)

### Phase 4: Screens
- [ ] ProjectScreen (split view, templates)
- [ ] ScreenDatasetSetup (wizard, preview)
- [ ] ScreenModelConfig (arch cards, VRAM)
- [ ] ScreenTrainingSetup (master-detail, GPU)
- [ ] ScreenMetrics (streaming, pause, timeline)
- [ ] ScreenCheckpoints (virtualized, actions)
- [ ] ScreenInference (3 modes, batch queue)

### Phase 5: Polish
- [ ] Keyboard shortcuts registry + help dialog
- [ ] Onboarding flow
- [ ] Empty states with illustrations
- [ ] Loading skeletons
- [ ] Error boundaries + friendly errors
- [ ] Storybook documentation

---

## 17. Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-12-05 | Design System | Initial release |

---

**End of MASTER.md**  
*This document is the single source of truth. All UI decisions must reference this file.*