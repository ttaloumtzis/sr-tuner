# ScreenInference — Detailed Component Specification

**Page:** `/inference` (Inference tab)  
**Priority:** High — Core workflow screen  
**Override:** This page extends MASTER.md; only differences are documented here.

---

## 1. Layout Structure — Three Modes

### Mode Selector (Top of Main Content)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  MODE:  [● Single]  [○ Batch]  [○ Compare]                                  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

### 1.1 Single Mode (Default)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  SETTINGS (320px)                    │  PREVIEW / RESULT (flex-1)          │
│  ┌────────────────────────────────┐  │  ┌────────────────────────────────┐ │
│  │ MODEL                          │  │  │                                │ │
│  │ Instance: [SwinIR-L-4x ▼]      │  │  │   DRAG & DROP IMAGE HERE       │ │
│  │ Version:  [epoch_100 ▼]        │  │  │   or click to browse           │ │
│  │                     [🔄]       │  │  │                                │ │
│  ├────────────────────────────────┤  │  │   [Original]      [4× Result]  │ │
│  │ INPUT / OUTPUT                 │  │  │                                │ │
│  │ Input:    [📁 file.png ▼]      │  │  │  640×480        2560×1920      │ │
│  │ Output:   [📁 /output ▼]       │  │  │                                │ │
│  │ Format:   [PNG ▼]              │  │  │  PSNR: 28.4 dB  SSIM: 0.847   │ │
│  ├────────────────────────────────┤  │  │  LPIPS: 0.123  Time: 0.84s    │ │
│  │ PROCESSING                     │  │  └────────────────────────────────┘ │
│  │ Tile Size: [256]  Overlap: [32]│  │                                    │
│  │ Device: [GPU ▼]  FP16: [✓]     │  │  SAVE PREVIEW                      │
│  ├────────────────────────────────┤  │  ┌────────────────────────────────┐ │
│  │ [▶ Run Inference]              │  │  │ [💾 Save] [📋 Copy] [🔍 Open] │ │
│  └────────────────────────────────┘  │  └────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

### 1.2 Batch Mode

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  SETTINGS (320px)                    │  BATCH QUEUE (flex-1)               │
│  ┌────────────────────────────────┐  │  ┌────────────────────────────────┐ │
│  │ MODEL (same as Single)         │  │  │ Queue: 3 pending  1 running   │ │
│  ├────────────────────────────────┤  │  ├────────────────────────────────┤ │
│  │ INPUT / OUTPUT                 │  │  │ ████████░░ input_01.png  67%  │ │
│  │ Input:    [📁 folder ▼]        │  │  │ ████░░░░░░ input_02.png  23%  │ │
│  │ Output:   [📁 /output ▼]       │  │  │ ░░░░░░░░░░ input_03.png  --   │ │
│  │ Format:   [PNG ▼]              │  │  │ ░░░░░░░░░░ input_04.png  --   │ │
│  │ Recursive: [✓]                 │  │  └────────────────────────────────┘ │
│  │ Pattern:  [*.png,*.jpg ▼]      │  │  [⏸ Pause] [⏹ Cancel All]        │
│  ├────────────────────────────────┤  │                                    │
│  │ PROCESSING (same)              │  │  SUMMARY                           │
│  ├────────────────────────────────┤  │  ┌────────────────────────────────┐ │
│  │ [▶ Start Batch]                │  │  │ Completed: 12  Failed: 0      │ │
│  └────────────────────────────────┘  │  │ Avg Time: 0.84s  Total: 14.2s │ │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

### 1.3 Compare Mode

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  MODEL A (280px)          │  MODEL B (280px)          │  COMPARISON (flex-1)│
│  ┌─────────────────────┐  │  ┌─────────────────────┐  │  ┌───────────────┐  │
│  │ Instance: [RRDB ▼]  │  │  │ Instance: [SwinIR ▼]│  │  │               │  │
│  │ Version: [epoch_40] │  │  │ Version: [epoch_100]│  │  │  [A] vs [B]   │  │
│  ├─────────────────────┤  │  ├─────────────────────┤  │  │               │  │
│  │ Input: [📁 file]    │  │  │ Input: [📁 file]    │  │  │  Side-by-side │  │
│  │ Output: [auto]      │  │  │ Output: [auto]      │  │  │  or Slider    │  │
│  ├─────────────────────┤  │  ├─────────────────────┤  │  │               │  │
│  │ [▶ Run A]           │  │  │ [▶ Run B]           │  │  │ PSNR: 26.1/28.4│  │
│  └─────────────────────┘  │  └─────────────────────┘  │  │ SSIM: 0.81/0.85│  │
│                           │                           │  │ LPIPS: 0.15/0.12│  │
│                           │                           │  └───────────────┘  │
└───────────────────────────┴───────────────────────────┴─────────────────────┘
```

---

## 2. CSS Grid Layouts

### Single Mode

```css
.inference-single {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
  padding: 16px;
  height: 100%;
}

.inference-settings {
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.inference-preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* Responsive */
@media (max-width: 1100px) {
  .inference-single {
    grid-template-columns: 1fr;
  }
  .inference-settings {
    grid-template-columns: repeat(2, 1fr);
  }
}
```

### Batch Mode

```css
.inference-batch {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
  padding: 16px;
  height: 100%;
}

.batch-queue {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.batch-item {
  display: grid;
  grid-template-columns: 1fr 120px 80px;
  gap: 12px;
  align-items: center;
  padding: 8px 12px;
  background: var(--bg1);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.batch-progress {
  height: 6px;
  border-radius: var(--radius-full);
  background: var(--bg3);
}

.batch-status {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}
```

### Compare Mode

```css
.inference-compare {
  display: grid;
  grid-template-columns: 280px 280px 1fr;
  gap: 16px;
  padding: 16px;
  height: 100%;
}

.compare-model {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--bg1);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 16px;
}

.compare-model.active {
  border-color: var(--primary);
  box-shadow: var(--shadow-md);
}

.compare-result {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

@media (max-width: 1300px) {
  .inference-compare {
    grid-template-columns: 1fr;
  }
}
```

---

## 3. Component Specifications

### 3.1 SettingsRail (Refactored for Single Mode)

**File:** `frontend/src/screens/inference/SettingsRail.tsx`

```tsx
interface SettingsRailProps {
  mode: 'single' | 'batch' | 'compare';
  // Model
  instance: string | null;
  version: string | null;
  instances: InstanceOption[];
  versions: VersionOption[];
  onInstanceChange: (id: string) => void;
  onVersionChange: (id: string) => void;
  // Input/Output
  inputPath: string | null;
  outputDir: string | null;
  outputFormat: 'png' | 'jpg' | 'webp';
  onInputChange: (path: string) => void;
  onOutputChange: (path: string) => void;
  onFormatChange: (fmt: 'png' | 'jpg' | 'webp') => void;
  // Processing
  tileSize: number;
  overlap: number;
  device: 'cuda' | 'mps' | 'cpu';
  fp16: boolean;
  onTileChange: (v: number) => void;
  onOverlapChange: (v: number) => void;
  onDeviceChange: (v: 'cuda' | 'mps' | 'cpu') => void;
  onFp16Change: (v: boolean) => void;
  // Actions
  onRun: () => void;
  onCancel: () => void;
  running: boolean;
  canRun: boolean;
  warnings: string[];
}
```

**Collapsible Sections:**
- Model (always open)
- Input/Output (always open)
- Processing (collapsible, default open)
- Advanced (collapsible, default closed): FP16, custom model path

---

### 3.2 ComparisonPanel (Enhanced)

**File:** `frontend/src/screens/inference/ComparisonPanel.tsx`

```tsx
interface ComparisonPanelProps {
  mode: 'single' | 'compare';
  // Single mode
  originalImage?: ImageData;
  resultImage?: ImageData;
  metrics?: QualityMetrics;
  // Compare mode
  modelA?: { image: ImageData; metrics: QualityMetrics; label: string };
  modelB?: { image: ImageData; metrics: QualityMetrics; label: string };
  // Shared
  splitterPct: number;
  onSplitterChange: (pct: number) => void;
  viewMode: 'side-by-side' | 'slider' | 'difference';
  onViewModeChange: (mode: 'side-by-side' | 'slider' | 'difference') => void;
}

interface QualityMetrics {
  psnr?: number;
  ssim?: number;
  lpips?: number;
  timeMs?: number;
}
```

**View Modes:**

| Mode | Description | Best For |
|------|-------------|----------|
| Side-by-side | Original left, result right | General comparison |
| Slider | Vertical slider revealing result | Fine detail inspection |
| Difference | |A-B| heatmap | Quality regression |

**Slider Implementation:**
- Draggable vertical divider (8px hit area)
- Shows original on left, result on right
- Keyboard: `←/→` moves splitter 1%, `Shift+←/→` moves 10%
- Double-click resets to 50%

**Metrics Display:**
```
┌─────────────────────────────────────────────────────────────┐
│  METRICS                                                    │
│  ┌──────────┬──────────┬──────────┬──────────┬──────────┐   │
│  │   PSNR   │   SSIM   │  LPIPS   │   TIME   │   VRAM   │   │
│  │  28.4 dB │  0.847   │  0.123   │  840 ms  │  2.1 GB  │   │
│  └──────────┴──────────┴──────────┴──────────┴──────────┘   │
│  Model A: 26.1 / 0.812 / 0.156    Model B: 28.4 / 0.847 / 0.123
└─────────────────────────────────────────────────────────────┘
```

---

### 3.3 BatchQueue (New)

**File:** `frontend/src/screens/inference/BatchQueue.tsx`

```tsx
interface BatchQueueProps {
  items: BatchItem[];
  running: boolean;
  onPause: () => void;
  onCancel: () => void;
  onRetry: (index: number) => void;
  onRemove: (index: number) => void;
}

interface BatchItem {
  id: string;
  inputPath: string;
  outputPath: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;  // 0-100
  metrics?: QualityMetrics;
  error?: string;
  startTime?: number;
  endTime?: number;
}
```

**Visual:**
```
Batch Queue                          [⏸ Pause] [⏹ Cancel All]
─────────────────────────────────────────────────────────────────
████████████░░ input_001.png     83%  0.82s  28.4 dB  [🔍] [✕]
████████░░░░░░ input_002.png     45%  --     --       [⏸] [✕]
░░░░░░░░░░░░ input_003.png     --   --     --       [▶]  [✕]
░░░░░░░░░░░░ input_004.png     --   --     --       [▶]  [✕]
─────────────────────────────────────────────────────────────────
Completed: 12  Failed: 0  Avg: 0.84s  ETA: 3.2s
```

**Features:**
- Virtualized list (react-window) for 1000+ items
- Inline progress bar with percentage
- Status icons: ⏸ running, ✓ completed, ✗ failed, ⏸ paused
- Click row → opens result in ComparisonPanel (single mode)
- Right-click → context menu (retry, remove, open folder, copy path)
- Keyboard: `Space` pause/resume selected, `Delete` remove, `Enter` open

---

### 3.4 DropZone (Enhanced)

**File:** `frontend/src/components/ui/DropZone.tsx`

```tsx
interface DropZoneProps {
  accept: string;  // e.g., "image/*,.png,.jpg,.webp"
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  compact?: boolean;
  showPreview?: boolean;
}
```

**Visual States:**

| State | Appearance |
|-------|------------|
| Empty | Dashed border `--border`, centered upload icon + "Drag & drop image here" |
| Drag Over | Border `--primary`, bg `--primary-dim`, "Drop to upload" |
| File Selected | Shows thumbnail preview (120px), filename, size, [✕] remove |
| Multiple | Grid of thumbnails (4 per row), "[N] files selected" |
| Processing | Spinner overlay, "Processing..." |
| Error | Border `--error`, inline error message |

**Keyboard Accessible:**
- `Enter`/`Space` on drop zone → opens file picker
- `Tab` to file input (visually hidden but focusable)
- `Delete` on preview → removes file

---

### 3.5 ImageViewer (Shared)

**File:** `frontend/src/components/ui/ImageViewer.tsx` (NEW)

```tsx
interface ImageViewerProps {
  src: string | File;
  alt: string;
  zoomable?: boolean;
  downloadable?: boolean;
  metrics?: QualityMetrics;
  onLoad?: (width: number, height: number) => void;
  onError?: () => void;
}
```

**Features:**
- Native `<img>` with `loading="lazy"`
- Zoom: scroll to zoom, drag to pan (when zoomable)
- Double-click: reset zoom
- Keyboard: `+/-` zoom, `0` reset, arrows pan
- Toolbar (top-right on hover): Zoom in/out, Reset, Download, Fullscreen
- Metrics overlay (bottom-left): PSNR/SSIM/LPIPS badges
- Error state: placeholder with retry button

---

## 4. Inference Store Updates

**File:** `frontend/src/store/inferenceStore.ts`

```tsx
interface InferenceState {
  // Mode
  mode: 'single' | 'batch' | 'compare';
  setMode: (mode: 'single' | 'batch' | 'compare') => void;
  
  // Model (shared)
  instance: string | null;
  version: string | null;
  modelPath: string | null;
  preselectedInstance?: string;
  preselectedCheckpointPath?: string;
  
  // Single mode
  inputPath: string | null;
  gtPath: string | null;
  outputDir: string | null;
  outputFormat: 'png' | 'jpg' | 'webp';
  tileSize: number;
  overlap: number;
  device: 'cuda' | 'mps' | 'cpu';
  fp16: boolean;
  
  // Batch mode
  batchInputDir: string | null;
  batchRecursive: boolean;
  batchPattern: string;
  batchItems: BatchItem[];
  batchRunning: boolean;
  
  // Compare mode
  modelA: CompareModelConfig;
  modelB: CompareModelConfig;
  compareViewMode: 'side-by-side' | 'slider' | 'difference';
  
  // Results
  activeJobId: string | null;
  status: 'idle' | 'running' | 'completed' | 'error';
  resultImage: string | null;
  resultMetrics: QualityMetrics | null;
  tileProgress: { current: number; total: number };
  errorMsg: string | null;
  
  // Actions
  setInputPath: (path: string) => void;
  setOutputDir: (path: string) => void;
  addBatchItems: (files: File[]) => void;
  removeBatchItem: (id: string) => void;
  clearBatch: () => void;
  startSingle: () => Promise<void>;
  startBatch: () => Promise<void>;
  startCompare: () => Promise<void>;
  cancel: () => void;
  resetRun: () => void;
}
```

---

## 5. Keyboard Shortcuts (Inference Tab)

| Shortcut | Action | Mode |
|----------|--------|------|
| `Ctrl/Cmd + O` | Open input file/folder | All |
| `Ctrl/Cmd + Shift + O` | Open output folder | All |
| `Ctrl/Cmd + Enter` | Run inference / Start batch | Single / Batch |
| `Ctrl/Cmd + Shift + C` | Switch to Compare mode | All |
| `Escape` | Cancel running job | All |
| `←/→` | Move comparison slider | Compare |
| `+/-` | Zoom image | All (when focused) |
| `0` | Reset zoom | All (when focused) |
| `1/2/3` | Switch view mode (side/slider/diff) | Compare |

---

## 6. API Integration

### Start Single Inference
```ts
POST /inference/start
{
  input: string;
  output: string;
  gt?: string;
  format: 'png' | 'jpg' | 'webp';
  tile: number;
  overlap: number;
  device: 'cuda' | 'mps' | 'cpu';
  fp16: boolean;
  instance?: string;
  version?: string;
  model?: string;
}
→ { job_id: string }
```

### Start Batch Inference
```ts
POST /inference/batch
{
  input_dir: string;
  output_dir: string;
  format: 'png' | 'jpg' | 'webp';
  recursive: boolean;
  pattern: string;
  tile: number;
  overlap: number;
  device: 'cuda' | 'mps' | 'cpu';
  fp16: boolean;
  instance?: string;
  version?: string;
}
→ { job_ids: string[] }
```

### SSE Events (Job Progress)
```ts
// Single
{ type: 'tile_progress', job_id, current, total }
{ type: 'completed', job_id, output_path, metrics, time_ms }
{ type: 'error', job_id, message }

// Batch
{ type: 'batch_item_start', job_id, index, input_path }
{ type: 'batch_item_progress', job_id, index, current, total }
{ type: 'batch_item_complete', job_id, index, output_path, metrics, time_ms }
{ type: 'batch_item_error', job_id, index, error }
{ type: 'batch_complete', job_id, summary: { total, succeeded, failed, avg_time } }
```

---

## 7. Empty & Error States

### Single Mode — No Input
```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│     [Image Icon 64px]                                       │
│                                                             │
│     Drop an image or click to browse                        │
│                                                             │
│     Supported: PNG, JPG, WebP  •  Max: 100 MP               │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Single Mode — Processing
```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│     [Spinner 48px]                                          │
│                                                             │
│     Running inference...  Tile 47/128                       │
│     ████████████████░░░░░░░░░░  37%                         │
│                                                             │
│     [Cancel]                                                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Compare Mode — One Side Empty
```
┌─────────────────────────────────────────────────────────────┐
│  MODEL A                          MODEL B                   │
│  ┌─────────────────┐             ┌─────────────────┐       │
│  │   [Result]      │             │                 │       │
│  │   28.4 dB       │             │  Drop image to  │       │
│  │   0.847 SSIM    │             │  compare        │       │
│  └─────────────────┘             └─────────────────┘       │
│  [Run A]                         [Run B]                     │
└─────────────────────────────────────────────────────────────┘
```

---

## 8. Performance Requirements

| Metric | Target |
|--------|--------|
| Image load (10MP) | < 200ms |
| Preview render | < 100ms |
| Slider drag FPS | 60 FPS |
| Batch queue (1000 items) | Virtualized, < 10ms render |
| Memory (10 batch items) | < 50 MB |

---

## 9. Implementation Notes

### New Files
- `frontend/src/screens/inference/BatchQueue.tsx`
- `frontend/src/screens/inference/CompareModels.tsx`
- `frontend/src/components/ui/ImageViewer.tsx`
- `frontend/src/components/ui/DropZone.tsx` (enhance)

### Modified Files
- `frontend/src/screens/inference/ScreenInference.tsx` — mode switching
- `frontend/src/screens/inference/SettingsRail.tsx` — refactor for modes
- `frontend/src/screens/inference/ComparisonPanel.tsx` — view modes, metrics
- `frontend/src/screens/inference/ResultFooter.tsx` → **merge into ComparisonPanel**
- `frontend/src/store/inferenceStore.ts` — add batch/compare state

### Dependencies
- `lucide-react` (icons)
- `@tanstack/react-virtual` (batch queue)
- `react-dropzone` or native drag-drop API

---

## 10. Design Tokens Specific to This Page

```css
.inference-page {
  --inference-settings-width: 320px;
  --inference-compare-model-width: 280px;
  --inference-dropzone-min-h: 200px;
  --inference-preview-gap: 12px;
  --inference-slider-hit-width: 8px;
  --inference-toolbar-bg: rgba(10,10,10,0.9);
  --inference-metrics-bg: rgba(10,10,10,0.85);
}
```

---

**End of inference.md**  
*This page override takes precedence over MASTER.md for ScreenInference only.*