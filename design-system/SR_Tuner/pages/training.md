# ScreenTrainingSetup — Detailed Component Specification

**Page:** `/training` (Training Setup tab)  
**Priority:** High — Core workflow screen  
**Override:** This page extends MASTER.md; only differences are documented here.

---

## 1. Layout Structure

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  MAIN CONTENT (flex-1)                              │  INSPECTOR (320px)    │
│  ┌───────────────────────────────────────────────┐  │  ┌────────────────┐  │
│  │ MODEL & DATA (Panel)                          │  │  │ RUN SUMMARY    │  │
│  │ ┌─────────────────────────────────────────┐  │  │  │ ┌────────────┐ │  │
│  │ │ Instance: [RRDB-ESRGAN-4x ▼]  [🔄]      │  │  │  │ Epochs: 100  │ │  │
│  │ │ Dataset:  [DIV2K-4x ▼]         [🔄]      │  │  │  │ Batch:  16   │ │  │
│  │ │ Pairs:    12,847                              │  │  │  │ LR:    1e-4  │ │  │
│  │ │ Scale:    4×                                  │  │  │  │ Patch:  64   │ │  │
│  │ └─────────────────────────────────────────┘  │  │  │  │ Est:  4.2h   │ │  │
│  ├───────────────────────────────────────────────┤  │  │  │ VRAM: 8.2 GB │ │  │
│  │ HYPERPARAMETERS (Collapsible, open)           │  │  │  └────────────┘ │  │
│  │ ┌─────────────────────────────────────────┐  │  │  ┌────────────┐ │  │
│  │ │ LR: [1e-4 ▼]  Scheduler: [Cosine ▼]     │  │  │  │ GPU MONITOR  │ │  │
│  │ │ Optimizer: [AdamW ▼]  Weight Decay: 1e-4│  │  │  │ ████████░░   │ │  │
│  │ │ Grad Clip: [1.0]  EMA: [0.999]          │  │  │  │ VRAM 8.2 GB  │ │  │
│  │ └─────────────────────────────────────────┘  │  │  │ ██████░░░░   │ │  │
│  ├───────────────────────────────────────────────┤  │  │  │ GPU  65%     │ │  │
│  │ LOSS FUNCTION (Collapsible, open)             │  │  │  │ ████░░░░░░   │ │  │
│  │ ┌─────────────────────────────────────────┐  │  │  │  │ TEMP 58°C    │ │  │
│  │ │ L1 (Pixel):      [1.0]  ████████░░      │  │  │  │ ██████░░░░   │ │  │
│  │ │ Perceptual (VGG): [0.1]  ████░░░░░░     │  │  │  │ PWR  180W    │ │  │
│  │ │ Adversarial (GAN): [0.05] ████░░░░░░    │  │  │  └────────────┘ │  │
│  │ │ GAN Start Epoch: [50]                    │  │  │  [Collapse ▼]   │  │
│  │ └─────────────────────────────────────────┘  │  │  ┌────────────┐ │  │
│  ├───────────────────────────────────────────────┤  │  │ RESUME       │ │  │
│  │ SCHEDULE (Collapsible)                        │  │  │ ┌──────────┐ │  │
│  │ ┌─────────────────────────────────────────┐  │  │  │ [Latest ▼] │ │  │
│  │ │ Total Epochs: [100]  Val Every: [5]     │  │  │  │ Precision  │ │  │
│  │ │ Checkpoint Every: [10]                  │  │  │  │ [fp16 ▼]   │  │
│  │ │ Warmup Epochs: [0]                      │  │  │  │ Workers: 8 │ │  │
│  │ └─────────────────────────────────────────┘  │  │  └────────────┘ │  │
│  ├───────────────────────────────────────────────┤  │  ┌────────────┐ │  │
│  │ ADVANCED (Collapsible, closed)                │  │  │ ACTIONS    │ │  │
│  │ ┌─────────────────────────────────────────┐  │  │  │            │ │  │
│  │ │ Custom Config: [path/to/config.yaml ▼]  │  │  │  │ [▶ Start]  │ │  │
│  │ │ Mixed Precision: [fp16 ▼]               │  │  │  │            │ │  │
│  │ │ Seed: [42]  Deterministic: [✓]          │  │  │  └────────────┘ │  │
│  │ └─────────────────────────────────────────┘  │  │                │  │
│  └───────────────────────────────────────────────┘  │  └────────────────┘  │
└─────────────────────────────────────────────────────┴────────────────────────┘
```

### CSS Grid Layout

```css
.training-layout {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 16px;
  padding: 16px;
  height: 100%;
}

.training-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.training-inspector {
  position: sticky;
  top: calc(var(--titlebar-h) + var(--tabbar-h) + 16px);
  height: calc(100vh - var(--titlebar-h) - var(--tabbar-h) - var(--statusbar-h) - 32px);
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

/* Responsive */
@media (max-width: 1200px) {
  .training-layout {
    grid-template-columns: 1fr;
  }
  .training-inspector {
    position: static;
    height: auto;
    grid-template-columns: repeat(3, 1fr);
  }
}
```

---

## 2. Component Specifications

### 2.1 ModelDataSection (Enhanced)

**File:** `frontend/src/screens/training/ModelDataSection.tsx`

```tsx
interface ModelDataSectionProps {
  instances: InstanceOption[];
  datasets: DatasetOption[];
  selectedInstance: string | null;
  selectedDataset: string | null;
  onInstanceChange: (id: string) => void;
  onDatasetChange: (id: string) => void;
  onRefresh: () => void;
  instanceError?: string;
  datasetError?: string;
  gpuVramGb?: number;  // For VRAM warning
}
```

**Enhancements over current:**
- Instance selector shows architecture badge + VRAM estimate
- Dataset selector shows scale badge + pair count + size
- Inline refresh buttons with loading state
- VRAM warning badge when selected instance > GPU VRAM
- Keyboard navigation: `Enter` to open dropdown, `↑/↓` to navigate, `Esc` to close

**Visual:**
```
Instance: [RRDB-ESRGAN-4x ▼]  [🔄]  ● 2.1 GB VRAM
         ┌─────────────────────────────────────┐
         │ RRDB-ESRGAN-4x      RRDB  4×  2.1GB │
         │ SwinIR-Light-4x     SwinIR 4×  4.8GB │ ⚠ Exceeds GPU
         │ Custom-ESRGAN-2x    RRDB  2×  1.3GB │
         └─────────────────────────────────────┘

Dataset: [DIV2K-4x ▼]  [🔄]  12,847 pairs · 3.2 GB
        ┌─────────────────────────────────────┐
        │ DIV2K-4x            4×  12,847  3.2GB│
        │ Flickr2K-4x         4×  25,600  6.1GB│
        │ Custom-DIV2K        2×  8,432   1.8GB│
        └─────────────────────────────────────┘
```

---

### 2.2 HyperparamsSection (Enhanced)

**File:** `frontend/src/screens/training/HyperparamsSection.tsx`

```tsx
interface HyperparamsSectionProps {
  values: Hyperparameters;
  onChange: (key: keyof Hyperparameters, value: any) => void;
  gpuVramGb?: number;
  instanceArchitecture?: string;
  instanceScale?: number;
}
```

**Enhancements:**
- **Learning Rate:** NumberInput with scientific notation support, preset buttons (1e-3, 1e-4, 5e-5, 1e-5)
- **Scheduler:** Select with preview (Cosine, Step, Plateau, OneCycle)
- **Optimizer:** Select with beta params shown for Adam/AdamW
- **VRAM Estimate:** Live calculation shown below batch size / patch size
- **Validation:** Inline error if batch_size * patch_size^2 > VRAM budget

**Visual:**
```
Learning Rate: [1e-4 ▼]  ┌─────────────┐
                      │ 1e-3  1e-4  5e-5 │  ← Preset chips
                      └─────────────┘
Scheduler: [Cosine ▼]  [?]  → Tooltip with curve preview
Optimizer: [AdamW ▼]   β1: 0.9  β2: 0.999  ε: 1e-8
Weight Decay: [1e-4]
Grad Clip: [1.0]       (0 = disabled)
EMA Decay: [0.999]     (0 = disabled)

⚠ VRAM Estimate: 8.2 GB / 24 GB (Batch 16, Patch 64)
```

---

### 2.3 LossSection (New Visual Builder)

**File:** `frontend/src/screens/training/LossSection.tsx`

```tsx
interface LossSectionProps {
  losses: LossConfig;
  onChange: (key: string, value: number) => void;
  instanceArchitecture?: string;
}

interface LossConfig {
  l1: number;
  perceptual: number;
  adversarial: number;
  ganStartEpoch: number;
}
```

**Visual:** Horizontal sliders with live preview bars

```
Loss Function                              [?]
─────────────────────────────────────────────────────
L1 (Pixel)          [1.0]  ████████████░░░░░░░░░░░  1.0
Perceptual (VGG)    [0.1]  ████░░░░░░░░░░░░░░░░░░░  0.1
Adversarial (GAN)   [0.05] ████░░░░░░░░░░░░░░░░░░░  0.05
                              │
                              ▼ GAN activates at epoch 50
GAN Start Epoch:    [50]  ──────────────────────────►
```

**Rules:**
- Sliders: 0-2 for L1/Perceptual, 0-1 for Adversarial
- Sum of weights shown: "Total weight: 1.15"
- GAN row hidden for non-GAN architectures (RRDB-ESRGAN only)
- Tooltips explain each loss component

---

### 2.4 ScheduleSection (New)

**File:** `frontend/src/screens/training/ScheduleSection.tsx`

```tsx
interface ScheduleSectionProps {
  schedule: TrainingSchedule;
  onChange: (key: keyof TrainingSchedule, value: any) => void;
}
```

**Visual:**
```
Training Schedule
─────────────────────────────────────────────────────
Total Epochs:       [100]  ████████████████████  100
Validation Every:   [5]    ████░░░░░░░░░░░░░░░░░░  5
Checkpoint Every:   [10]   ████████░░░░░░░░░░░░░░  10
Warmup Epochs:      [0]    ░░░░░░░░░░░░░░░░░░░░░  0
```

---

### 2.5 AdvancedSection (Enhanced)

**File:** `frontend/src/screens/training/AdvancedSection.tsx`

```tsx
interface AdvancedSectionProps {
  customConfigPath: string;
  onCustomConfigPath: (path: string) => void;
  mixedPrecision: 'fp32' | 'fp16' | 'bf16';
  onMixedPrecisionChange: (v: 'fp32' | 'fp16' | 'bf16') => void;
  seed: number;
  onSeedChange: (v: number) => void;
  deterministic: boolean;
  onDeterministicChange: (v: boolean) => void;
}
```

**Visual:**
```
Advanced                                    [▼ Collapse]
─────────────────────────────────────────────────────
Custom Config: [/path/to/config.yaml ▼]  [Browse]
Mixed Precision: [fp16 ▼]  (fp32 / fp16 / bf16)
Seed: [42]  [Randomize]
Deterministic: [✓]  (slower, reproducible)
```

---

### 2.6 RunSummaryCard (Inspector Panel)

**File:** `frontend/src/screens/training/RunSummaryCard.tsx` (NEW)

```tsx
interface RunSummaryCardProps {
  config: RunConfig;
  gpuVramGb?: number;
  estimatedVramGb: number;
  estimatedTimeHours: number;
  warnings: string[];
}
```

**Visual:**
```
┌────────────────────────────────────────────────────┐
│ RUN SUMMARY                              [▼]       │
├────────────────────────────────────────────────────┤
│ Epochs:      100                                   │
│ Batch Size:  16                                    │
│ Learning Rate: 1e-4                                │
│ Patch Size:  64                                    │
│ ────────────────────────────────────────────────── │
│ Estimated Time:  4.2 hours                         │
│ Estimated VRAM:  8.2 GB / 24 GB  ████████░░ 34%   │
│ ────────────────────────────────────────────────── │
│ ⚠ Warnings (2)                                     │
│   • GAN loss requires RRDB-ESRGAN architecture    │
│   • Batch 16 may exceed VRAM with fp32             │
└────────────────────────────────────────────────────┘
```

**Computation:**
- `estimatedVramGb`: Based on architecture, batch, patch, precision
- `estimatedTimeHours`: Based on epochs, dataset size, batch, GPU benchmark
- `warnings`: Validation rules (VRAM, architecture compatibility, etc.)

---

### 2.7 GPUMonitorCard (Inspector Panel)

**File:** `frontend/src/screens/training/GPUMonitorCard.tsx` (NEW)

```tsx
interface GPUMonitorCardProps {
  vramTotal: number;
  vramUsed: number;
  gpuUtil: number;
  gpuTemp: number;
  gpuPower: number;
  collapsed: boolean;
  onCollapseChange: (v: boolean) => void;
}
```

**Visual:** Same as HardwareMonitor in Metrics but read-only (pre-training)

```
┌────────────────────────────────────────────────────┐
│ GPU MONITOR                              [▼]       │
├────────────────────────────────────────────────────┤
│ VRAM  ████░░░░░░░░  2.1 / 24 GB   9%               │
│ GPU   ░░░░░░░░░░░░░░░░░░░░  0%                     │
│ TEMP  ███░░░░░░░░░░░░░░░░░  42°C                  │
│ PWR   ░░░░░░░░░░░░░░░░░░░░  15W                   │
└────────────────────────────────────────────────────┘
```

---

### 2.8 ResumeCard (Inspector Panel)

**File:** `frontend/src/screens/training/ResumeCard.tsx` (NEW)

```tsx
interface ResumeCardProps {
  resumeFrom: string | null;
  checkpoints: CheckpointOption[];
  onChange: (path: string | null) => void;
  precision: 'fp32' | 'fp16' | 'bf16';
  onPrecisionChange: (v: 'fp32' | 'fp16' | 'bf16') => void;
  workers: number;
  onWorkersChange: (v: number) => void;
}
```

**Visual:**
```
┌────────────────────────────────────────────────────┐
│ RESUME & RUNTIME                         [▼]       │
├────────────────────────────────────────────────────┤
│ Resume From: [Latest ▼]                            │
│   ┌─────────────────────────────────────────────┐  │
│   │ Latest (epoch_100.pth)     1.2 GB  2h ago  │  │
│   │ epoch_90.pth               1.2 GB  4h ago  │  │
│   │ epoch_80.pth               1.2 GB  6h ago  │  │
│   │ Don't resume (fresh start)                  │  │
│   └─────────────────────────────────────────────┘  │
│ Precision: [fp16 ▼]                                │
│ Workers: [8 ▼]                                     │
└────────────────────────────────────────────────────┘
```

---

### 2.9 StartTrainingButton (Inspector Panel)

**File:** `frontend/src/screens/training/StartTrainingButton.tsx` (NEW)

```tsx
interface StartTrainingButtonProps {
  disabled: boolean;
  loading: boolean;
  warnings: string[];
  onClick: () => void;
  onValidate: () => ValidationResult;
}
```

**Visual States:**

| State | Appearance |
|-------|------------|
| Ready | Primary, "Start Training", Rocket icon |
| Validating | Loading spinner, "Validating..." |
| Warnings | Primary + warning badge, "Start (2 warnings)" |
| Disabled | Ghost, "Complete setup first" |
| Training | Success variant, "Training...", Pulse icon |

**Click Behavior:**
1. Run validation → show inline errors if any
2. If warnings only → confirm dialog with warning list
3. If valid → start training, switch to Metrics tab

---

## 3. Collapsible Section Behavior

```tsx
interface CollapsibleSectionProps {
  title: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  rightContent?: ReactNode;  // e.g., warning badge
}
```

**Animation:**
- Height: `auto` → `0` (200ms ease-out)
- Opacity: 1 → 0 (150ms ease-out)
- Chevron: rotate 180° (200ms ease-out)
- Content unmounts when closed (memory)

**Default Open:**
- Model & Data: **always open** (not collapsible)
- Hyperparameters: **open**
- Loss Function: **open**
- Schedule: **closed**
- Advanced: **closed**

---

## 4. Validation Rules

| Rule | Trigger | Severity | Message |
|------|---------|----------|---------|
| Instance required | Start click | Error | "Select a model instance" |
| Dataset required | Start click | Error | "Select a training dataset" |
| VRAM estimate > GPU | Config change | Warning | "Estimated VRAM (8.2 GB) exceeds GPU (6 GB)" |
| Batch * patch² > limit | Config change | Warning | "Batch 32 × Patch 128² may OOM" |
| GAN loss + non-RRDB | Config change | Warning | "Adversarial loss requires RRDB-ESRGAN" |
| LR > 1e-3 | Config change | Warning | "Learning rate > 1e-3 may diverge" |
| Epochs < 10 | Config change | Info | "Fewer than 10 epochs may underfit" |
| No validation schedule | Config change | Info | "Consider validation every 5-10 epochs" |

---

## 5. Keyboard Shortcuts (Training Tab)

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + S` | Save config (if dirty) |
| `Ctrl/Cmd + Enter` | Start training (if valid) |
| `Alt + 1-5` | Focus section (1=Model, 2=Hyper, 3=Loss, 4=Schedule, 5=Advanced) |
| `Alt + R` | Focus Resume dropdown |
| `Escape` | Close any open dropdown |

---

## 6. Responsive Behavior

| Width | Layout |
|-------|--------|
| > 1200px | Two-column (Main + Inspector) |
| 900-1200px | Two-column, Inspector collapsed by default |
| < 900px | Single column, Inspector as accordion at bottom |

---

## 7. Implementation Notes

### New Files
- `frontend/src/screens/training/RunSummaryCard.tsx`
- `frontend/src/screens/training/GPUMonitorCard.tsx`
- `frontend/src/screens/training/ResumeCard.tsx`
- `frontend/src/screens/training/StartTrainingButton.tsx`
- `frontend/src/screens/training/ScheduleSection.tsx`
- `frontend/src/screens/training/LossSection.tsx` (rewrite)

### Modified Files
- `frontend/src/screens/training/ScreenTrainingSetup.tsx` — new layout
- `frontend/src/screens/training/ModelDataSection.tsx` — enhanced selectors
- `frontend/src/screens/training/HyperparamsSection.tsx` — presets, VRAM
- `frontend/src/screens/training/AdvancedSection.tsx` — mixed precision
- `frontend/src/screens/training/TrainingSidebar.tsx` → **delete** (replaced by Inspector)

### New Hooks
- `useVRAMEstimate(architecture, batch, patch, precision)` — returns GB
- `useTimeEstimate(epochs, datasetSize, batch, gpuBenchmark)` — returns hours
- `useConfigValidation(config, gpuVram)` — returns `{ errors, warnings }`

---

## 8. Design Tokens Specific to This Page

```css
.training-page {
  --training-section-gap: 12px;
  --training-panel-padding: 16px;
  --training-inspector-width: 320px;
  --training-inspector-collapsed: 0;
  --training-slider-height: 6px;
  --training-preset-chip-size: 28px;
}
```

---

**End of training.md**  
*This page override takes precedence over MASTER.md for ScreenTrainingSetup only.*