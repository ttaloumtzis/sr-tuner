# ScreenMetrics — Detailed Component Specification

**Page:** `/metrics` (Live Metrics tab)  
**Priority:** Critical — Core streaming dashboard  
**Override:** This page extends MASTER.md; only differences are documented here.

---

## 1. Layout Structure

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  HEADER BAND (48px)                                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │ Run: div2k_20241201_143201  ● Live  Epoch 42/100  Step 18,234       │   │
│  │ [⏸ Pause] [🔍 Zoom] [📊 Export] [⚙ Settings]                        │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
├──────────────────────┬──────────────────────┬──────────────────────────────┤
│  KPI CARDS (120px)   │  LOSS CURVES         │  HARDWARE MONITOR (320px)   │
│  ┌────────────────┐  │  (flex-1, min 400px) │  ┌────────────────────────┐  │
│  │ Epoch   42/100 │  │  ┌───────────────┐  │  │ VRAM ████████░░ 8.2 GB │  │
│  │ Step   18,234  │  │  │ G ████████░░  │  │  │ GPU  ██████░░░░  65%   │  │
│  │ Time  1:23:44  │  │  │ D █████░░░░░  │  │  │ TEMP ████░░░░░░  58°C  │  │
│  │ ETA   1:45:12  │  │  │ T ██████████  │  │  │ PWR  ██████░░░░  180W  │  │
│  └────────────────┘  │  └───────────────┘  │  └────────────────────────┘  │
│  ┌────────────────┐  │                     │  [Collapse ▼]                │
│  │ PSNR  28.4 dB  │  │  PSNR / SSIM       │                              │
│  │ SSIM  0.847    │  │  ┌───────────────┐  │                              │
│  │ LPIPS 0.123    │  │  │ PSNR ████████░░│  │                              │
│  └────────────────┘  │  │ SSIM ██████░░░░│  │                              │
│                      │  └───────────────┘  │                              │
├──────────────────────┴──────────────────────┴──────────────────────────────┤
│  EVENT TIMELINE (Streaming, 200px height)                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │ ▸ 14:32:11  Checkpoint saved  epoch_040.pth      1.2 GB  [📥]      │   │
│  │ ▸ 14:28:45  Validation complete  PSNR: 27.9 dB  ▲ +0.3  [🔍]      │   │
│  │ ▸ 14:25:12  LR step  CosineAnnealing  1e-4 → 9.8e-5                │   │
│  │ ▸ 14:20:03  ⚠ Gradient spike detected  loss_G: 4.2 → 8.7  [⚠]      │   │
│  │ ▸ 14:15:22  Epoch 39 complete  Total: 0.234  G: 0.189  D: 0.045    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Grid Definition (CSS Grid)

```css
.metrics-layout {
  display: grid;
  grid-template-rows: 48px 1fr auto 200px;
  grid-template-columns: 280px 1fr 320px;
  gap: 12px;
  padding: 12px;
  height: 100%;
}

/* Responsive: collapse hardware monitor on narrow windows */
@media (max-width: 1400px) {
  .metrics-layout {
    grid-template-columns: 240px 1fr;
    grid-template-rows: 48px 1fr 200px;
  }
  .hardware-monitor { grid-column: 1 / -1; }
}

@media (max-width: 1000px) {
  .metrics-layout {
    grid-template-columns: 1fr;
    grid-template-rows: 48px auto auto auto 200px;
  }
  .kpi-cards { display: grid; grid-template-columns: repeat(4, 1fr); }
}
```

---

## 2. Component Specifications

### 2.1 HeaderBand

**File:** `frontend/src/screens/metrics/ScreenMetrics/HeaderBand.tsx`

```tsx
interface HeaderBandProps {
  runName: string;
  status: 'idle' | 'running' | 'paused' | 'finished' | 'error';
  epoch: number;
  totalEpochs: number;
  step: number;
  onPause: () => void;
  onZoom: () => void;
  onExport: () => void;
  paused: boolean;
}
```

**Visual:**
- Background: `--bg1`
- Border bottom: `--border`
- Left: Run name + status dot + epoch/step (mono, 12px)
- Right: Action buttons (IconButton, 32px)
  - Pause/Resume: Primary when running, Ghost when paused
  - Zoom: Ghost
  - Export: Ghost
  - Settings: Ghost

**Accessibility:**
- `aria-live="polite"` on epoch/step text
- Pause button: `aria-pressed` reflects state
- All buttons: `aria-label` with action name

---

### 2.2 KPICards

**File:** `frontend/src/screens/metrics/ScreenMetrics/MetricCards.tsx`

```tsx
interface KPICardProps {
  label: string;
  value: string | number;
  unit?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  variant?: 'primary' | 'quality' | 'loss';
}
```

**Layout:** 4 cards in horizontal row (280px total → 70px each)

**Card Variants:**

| Variant | Label Color | Value Color | Use For |
|---------|-------------|-------------|---------|
| primary | `--muted` | `--text` | Epoch, Step, Time, ETA |
| quality | `--muted` | `--primary` | PSNR, SSIM |
| loss | `--muted` | `--error` | LPIPS, Loss values |

**Trend Indicator:**
- Up (good): `--primary` ▲ + value
- Down (bad): `--error` ▼ + value
- Neutral: `--dim` —

**Animation:** Value transitions with `countUp` effect (300ms) on change

---

### 2.3 StreamingChart (LossCurve + PsnrSsimChart)

**File:** `frontend/src/screens/metrics/ScreenMetrics/LossCurve.tsx`  
**File:** `frontend/src/screens/metrics/ScreenMetrics/PsnrSsimChart.tsx`

**Technology:** HTML5 Canvas (not SVG) — required for 60fps streaming

```tsx
interface StreamingChartProps {
  data: ChartDataPoint[];  // { step, value, series }[]
  series: ChartSeries[];   // { key, label, color, visible }[]
  width: number;
  height: number;
  paused: boolean;
  onPauseChange: (paused: boolean) => void;
  onZoom: (domain: [number, number]) => void;
  anomalies?: AnomalyPoint[];  // { step, series, severity, message }[]
}
```

**Canvas Specifications:**

| Property | Value |
|----------|-------|
| Buffer size | 300 visible points, 1000 in memory |
| Downsampling | LTTB (Largest-Triangle-Three-Buckets) for >300 pts |
| Update rate | Max 10 FPS (throttle SSE to 100ms) |
| Background | `--bg1` |
| Grid lines | `--border` @ 20% opacity, 50px major, 10px minor |
| Axis labels | `--dim`, 10px mono, 40px left margin, 30px bottom margin |
| Line width | 1.5px |
| Series colors | `--chart-1` through `--chart-6` |
| Anomaly marker | 6px `--error` circle, pulse animation |

**Interactions:**
- **Hover:** Vertical crosshair + tooltip with all series values at step
- **Drag (pan):** Horizontal pan, updates domain
- **Scroll (zoom):** Zoom in/out centered on cursor
- **Double-click:** Reset zoom
- **Pause button:** Top-right of chart, toggles `paused` state

**Accessibility (WCAG 2.2.2):**
- **Pause button MUST be present** — keyboard accessible, `aria-pressed`
- `aria-live="polite"` region announces: "Epoch 42, Generator loss 0.189, PSNR 28.4 dB"
- Keyboard: `←/→` pan, `+/-` zoom, `0` reset
- Data table fallback: Hidden `<table>` with all data for screen readers

---

### 2.4 HardwareMonitor

**File:** `frontend/src/screens/metrics/ScreenMetrics/HardwarePanel.tsx`

```tsx
interface HardwareMonitorProps {
  vramUsed: number;      // MB
  vramTotal: number;     // MB
  gpuUtil: number;       // 0-100
  gpuTemp: number;       // °C
  gpuPower: number;      // W
  collapsed?: boolean;
  onCollapseChange: (collapsed: boolean) => void;
}
```

**Visual:**
- Collapsible panel (default expanded)
- 4 horizontal progress bars, stacked with 8px gap
- Each bar: 8px height, `--radius-full`, `--bg3` track
- Fill: Gradient from `--primary` (0%) to `--warning` (80%) to `--error` (100%)
- Labels: Left = name (11px mono), Right = value (11px mono)
- Tooltip on hover: "VRAM: 8,192 / 24,576 MB (33%)"

**Thresholds:**
- VRAM > 90%: `--error` fill, pulse animation
- GPU Temp > 80°C: `--warning` fill
- GPU Power > 90% TDP: `--warning` fill

---

### 2.5 ValidationPanel

**File:** `frontend/src/screens/metrics/ScreenMetrics/ValidationPanel.tsx`

```tsx
interface ValidationPanelProps {
  history: ValidationPoint[];  // { epoch, psnr, ssim, loss, best: boolean }[]
  onPointClick: (point: ValidationPoint) => void;
}
```

**Visual:**
- Table with 5 columns: Epoch, PSNR, SSIM, Loss, Actions
- Row hover: `--bg2` bg
- Best PSNR row: `--primary-dim` bg, `--primary` left border
- Click row → opens checkpoint detail in Inspector

---

### 2.6 EventTimeline

**File:** `frontend/src/screens/metrics/ScreenMetrics/EventTimeline.tsx` (NEW)

```tsx
interface EventTimelineProps {
  events: TimelineEvent[];
  maxEvents: 100;
  onEventAction: (event: TimelineEvent, action: string) => void;
  paused: boolean;
}

interface TimelineEvent {
  id: string;
  timestamp: number;
  type: 'checkpoint' | 'validation' | 'lr_step' | 'anomaly' | 'epoch' | 'error';
  message: string;
  severity: 'info' | 'warning' | 'error' | 'success';
  metadata?: Record<string, unknown>;
  actions?: { label: string; action: string; icon: string }[];
}
```

**Visual:**
- Virtualized list (react-window), 32px row height
- Left: Timestamp (10px mono, `--dim`)
- Center: Icon + message (12px sans, color by severity)
- Right: Action buttons (ghost, 24px)
- Severity colors:
  - info: `--muted`
  - success: `--primary`
  - warning: `--warning`
  - error: `--error`

**Event Types & Icons:**
| Type | Icon | Color |
|------|------|-------|
| checkpoint | `Save` | `--primary` |
| validation | `CheckCircle` | `--primary` |
| lr_step | `RotateCcw` | `--accent` |
| anomaly | `AlertTriangle` | `--warning` |
| epoch | `Circle` | `--muted` |
| error | `XCircle` | `--error` |

**Streaming Behavior:**
- New events prepend at top (animate: slide-down + fade 300ms)
- Auto-scroll to top when new event arrives (unless user scrolled)
- Pause button in HeaderBand stops new events from rendering

---

## 3. Data Flow & State Management

### SSE Connection (useTrainingSSE)

```tsx
// frontend/src/hooks/useTrainingSSE.ts
interface TrainingMetrics {
  // Loss
  lossHistory: number[];
  dLossHistory: number[];
  totalLossHistory: number[];
  // Quality
  psnrHistory: number[];
  ssimHistory: number[];
  // Validation
  valLossHistory: number[];
  metricEpochs: number[];
  // Hardware
  vramUsed: number;
  gpuUtil: number;
  gpuTemp: number;
  gpuPower: number;
  // Events
  events: TimelineEvent[];
}
```

**Update Strategy:**
- Batch updates every 250ms (not per-message)
- Maintain circular buffers (1000 points max)
- Anomalies detected server-side, pushed as events
- On pause: buffer continues filling, UI doesn't re-render

---

## 4. Responsive Behavior

| Breakpoint | Layout Changes |
|------------|----------------|
| > 1600px | Full 3-column grid |
| 1400-1600px | Hardware monitor collapsible, KPI cards compact |
| 1000-1400px | 2-column: KPI+Charts | Hardware+Timeline stacked |
| < 1000px | Single column, KPI cards as 2x2 grid |

---

## 5. Empty & Error States

### Empty State (No Active Run)
```tsx
<div className="empty-state">
  <Activity className="icon" size={48} />
  <h3>No Training Run Active</h3>
  <p>Start a run from the Training tab to see live metrics.</p>
  <Button variant="primary" onClick={() => setActiveTab('training')}>
    Go to Training
  </Button>
</div>
```

### SSE Disconnected
```tsx
<div className="error-banner">
  <WifiOff className="icon" size={16} />
  <span>Connection lost — reconnecting...</span>
  <Button variant="ghost" size="sm" onClick={reconnect}>Retry</Button>
</div>
```

### Chart Data Error
```tsx
<CanvasErrorFallback>
  <AlertTriangle size={24} />
  <p>Failed to load chart data</p>
  <Button variant="secondary" onClick={refetch}>Retry</Button>
</CanvasErrorFallback>
```

---

## 6. Performance Requirements

| Metric | Target |
|--------|--------|
| Chart FPS (streaming) | 60 FPS |
| Chart update latency | < 50ms from SSE message |
| Memory (1hr streaming) | < 100 MB |
| Re-renders per second | ≤ 4 (batched) |
| Time to interactive | < 200ms |

**Optimizations:**
- `React.memo` on all chart components
- Canvas ref stable, only redraw on data change
- Virtualized event list (react-window)
- SSE throttled to 250ms batches
- Web Worker for LTTB downsampling (optional)

---

## 7. Testing Checklist

### Functional
- [ ] Pause button stops/resumes chart updates
- [ ] Zoom/pan works on all charts
- [ ] Anomaly markers appear on chart + timeline
- [ ] Event timeline scrolls, virtualizes >100 events
- [ ] Hardware monitor shows real GPU data
- [ ] Validation panel updates on validation events

### Accessibility
- [ ] Pause button keyboard accessible (`Space`/`Enter`)
- [ ] `aria-live` announces epoch updates
- [ ] Focus visible on all interactive elements
- [ ] Chart data table available for screen readers
- [ ] Color not sole indicator (icons + text)
- [ ] Reduced motion disables chart animations

### Performance
- [ ] 60 FPS with 1Hz updates for 1 hour
- [ ] Memory stable (no leaks)
- [ ] No layout shift during streaming
- [ ] Responsive at 1000 events

---

## 8. Implementation Notes

### New Files Needed
- `frontend/src/screens/metrics/ScreenMetrics/EventTimeline.tsx`
- `frontend/src/screens/metrics/ScreenMetrics/StreamingChart.tsx` (shared base)
- `frontend/src/hooks/useChartData.ts` (data buffering, downsampling)

### Modified Files
- `frontend/src/screens/metrics/ScreenMetrics/index.tsx` — new layout
- `frontend/src/screens/metrics/ScreenMetrics/HeaderBand.tsx` — add pause/zoom
- `frontend/src/screens/metrics/ScreenMetrics/LossCurve.tsx` — Canvas streaming
- `frontend/src/screens/metrics/ScreenMetrics/PsnrSsimChart.tsx` — Canvas streaming
- `frontend/src/screens/metrics/ScreenMetrics/HardwarePanel.tsx` — collapsible
- `frontend/src/hooks/useTrainingSSE.ts` — event streaming

### Dependencies to Add
- `lucide-react` (icons)
- `@tanstack/react-virtual` (virtualized lists)
- Optional: `downsample` (LTTB) or implement in worker

---

## 9. Design Tokens Specific to This Page

```css
.metrics-page {
  --metrics-header-h: 48px;
  --metrics-kpi-width: 280px;
  --metrics-hardware-width: 320px;
  --metrics-timeline-h: 200px;
  --metrics-gap: 12px;
  --metrics-card-padding: 12px;
  --metrics-chart-bg: var(--bg1);
  --metrics-grid-color: var(--border);
  --metrics-grid-opacity: 0.2;
}
```

---

**End of metrics.md**  
*This page override takes precedence over MASTER.md for ScreenMetrics only.*