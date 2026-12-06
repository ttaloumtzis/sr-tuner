"""Training engine — orchestrates model training, checkpointing, logging."""

import functools
import json
import random
import time
from pathlib import Path
from typing import Any, Callable

import torch
import torchvision.utils as vutils
from torch.utils.data import DataLoader, Dataset, random_split

# Disable NNPACK on unsupported hardware (prevents spammy warnings on older CPUs)
# Must be called before any NNPACK initialization
try:
    torch.backends.nnpack.set_flags(False)
except (AttributeError, RuntimeError):
    pass

from sr_engine.utils.progress import ProgressReporter
from sr_engine.device.backend import autocast_dtype
from sr_engine.data.datasets import PairedImageFolderDataset
from sr_engine.data.transforms import CenterCrop, Compose, RandomCrop, RandomFlip, RandomRotate
from sr_engine.engine.metrics import psnr, ssim
from sr_engine.engine.metrics_stream import MetricsStream
from sr_engine.engine.inference import CancellationRequested, _super_resolve_tensor
from sr_engine.models.checkpoint import load_checkpoint, save_checkpoint
from sr_engine.models.losses import build_composite_loss
from sr_engine.models.registry import build_model
from sr_engine.utils.logging import get_logger

log = get_logger(__name__)

DEFAULT_SPLIT_SEED = 1234


def _warmup_shapes(
    batch_size: int,
    patch_size: int,
    scale: int,
    num_in_ch: int,
    num_out_ch: int,
) -> tuple[tuple[int, int, int, int], tuple[int, int, int, int]]:
    """Compute the LR/HR tensor shapes used by the benchmark warmup pass.

    Matches the shapes produced by the training dataloader (RandomCrop of
    *patch_size* on the LR side, HR scaled by *scale*), so the MIOpen/cuDNN
    autotune search keys on the exact descriptors the real loop will hit.
    """
    lr = (batch_size, num_in_ch, patch_size, patch_size)
    hr = (batch_size, num_out_ch, patch_size * scale, patch_size * scale)
    return lr, hr


def _seed_worker(seed: int, worker_id: int) -> None:
    """Seed Python's random module for a DataLoader worker.

    Must stay a module-level function (not a closure) so it can be pickled
    and sent to spawned DataLoader workers.
    """
    random.seed(seed * 1000 + worker_id)


class TrainingCancelled(Exception):
    """Raised when training is cancelled via cancel_check()."""


class _TransformSubset(Dataset):
    """Subset that applies transforms on-the-fly after retrieval from the base dataset."""

    def __init__(self, dataset: Dataset, indices: list[int], transform=None) -> None:
        """Wrap a dataset with index subsetting and optional transforms.

        Args:
            dataset: Base dataset to sample from.
            indices: List of valid indices into the base dataset.
            transform: Optional callable ``(lr, hr) -> (lr, hr)``.
        """
        self.dataset = dataset
        self.indices = indices
        self.transform = transform

    def __len__(self) -> int:
        """Return the number of samples in the subset."""
        return len(self.indices)

    def __getitem__(self, idx: int):
        """Retrieve a sample by subset index, applying transforms.

        Args:
            idx: Index into the subset.

        Returns:
            ``(lr, hr)`` tensor pair.
        """
        lr, hr = self.dataset[self.indices[idx]]
        if self.transform:
            lr, hr = self.transform(lr, hr)
        return lr, hr


class TrainerCallback:
    """Base class for training lifecycle callbacks.

    Subclass and override the events you care about. Every method has a
    no-op default so you only implement what you need.
    """

    def on_phase(self, phase: str, **data: Any) -> None:
        """Called at phase transitions (training, saving, complete)."""

    def on_step(self, epoch: int, batch: int, total_batches: int, **losses: float) -> None:
        """Called every ``metrics_frequency`` batches with current loss values."""

    def on_validate(self, epoch: int, frames: dict | None = None, **metrics: Any) -> None:
        """Called after each validation pass with PSNR, SSIM, etc."""

    def on_validate_progress(self, epoch: int, done: int, total: int) -> None:
        """Called after each image processed during validation."""

    def on_checkpoint_saved(self, path: str, epoch: int, **metrics: Any) -> None:
        """Called after a checkpoint is written to disk."""

    def on_done(self, elapsed_seconds: float) -> None:
        """Called once when training finishes."""


class _MetricsStreamCallback(TrainerCallback):
    """Adapter that bridges a ``MetricsStream`` into the callback system."""

    def __init__(self, stream: MetricsStream) -> None:
        """Wrap a MetricsStream for callback-driven writes.

        Args:
            stream: MetricsStream instance to write to.
        """
        self._stream = stream

    def on_phase(self, phase: str, **data: Any) -> None:
        """Write a phase event to the metrics stream."""
        self._stream.write({"type": "phase", "phase": phase, **data})

    def on_step(self, epoch: int, batch: int, total_batches: int, **losses: float) -> None:
        """Write a step event to the metrics stream."""
        self._stream.write({
            "type": "step", "epoch": epoch, "batch": batch,
            "total_batches": total_batches, **losses,
        })

    def on_validate(self, epoch: int, frames: dict | None = None, **metrics: Any) -> None:
        """Write a validation event to the metrics stream."""
        event: dict[str, Any] = {"type": "validate", "epoch": epoch, **metrics}
        if frames:
            event["frames"] = frames
        self._stream.write(event)

    def on_checkpoint_saved(self, path: str, epoch: int, **metrics: Any) -> None:
        """Write a checkpoint-saved event to the metrics stream."""
        self._stream.write({
            "type": "checkpoint_saved", "path": path, "epoch": epoch, **metrics,
        })

    def on_done(self, elapsed_seconds: float) -> None:
        """Write a done event and close the metrics stream."""
        self._stream.write({"type": "done", "elapsed_seconds": elapsed_seconds})
        self._stream.close()


class Trainer:
    """Trainer for super-resolution models using epoch-based logic."""

    def __init__(
        self,
        model_cfg: dict,
        train_cfg: dict,
        dataset_dir: Path,
        resume_from: Path | None = None,
        load_weights_from: Path | None = None,
        checkpoint_dir: Path | None = None,
        device: str = "cuda",
        validation_enabled: bool = True,
        validation_split: float = 0.1,
        val_dataset_dir: Path | None = None,
        metrics_stream: MetricsStream | None = None,
        metrics_frequency: int = 10,
        validation_frame_dir: Path | None = None,
        progress_reporter: ProgressReporter | None = None,
        callbacks: list[TrainerCallback] | None = None,
        cancel_check: Callable[[], bool] | None = None,
    ) -> None:
        """Configure model, optimizer, dataloaders, and schedule.

        Args:
            model_cfg: Model architecture configuration dict.
            train_cfg: Training hyperparameter dict.
            dataset_dir: Path to the paired HR/LR dataset directory.
            resume_from: Optional checkpoint path to resume from.
            device: Torch device string.
            validation_enabled: Whether to hold out a validation split.
            validation_split: Fraction of data used for validation.
            metrics_stream: Optional stream for writing metrics JSONL.
            metrics_frequency: Log metrics every N batches.
            progress_reporter: Progress reporter instance.
            callbacks: Additional lifecycle callbacks.
            cancel_check: Callable returning True when cancellation is requested.
        """
        self.model_cfg = model_cfg
        if device == "auto":
            device = "cuda" if torch.cuda.is_available() else "cpu"
        self.device = torch.device(device)
        self.train_cfg = train_cfg
        self.metrics_stream = metrics_stream
        self.metrics_frequency = metrics_frequency
        self.validation_frame_dir = validation_frame_dir
        self._progress = progress_reporter or ProgressReporter()
        self._callbacks: list[TrainerCallback] = callbacks or []
        self._cancel_check = cancel_check or (lambda: False)
        if metrics_stream is not None:
            self._callbacks.append(_MetricsStreamCallback(metrics_stream))

        self.max_epochs = int(train_cfg.get("max_epochs", 100))
        self.save_per_epoch = int(train_cfg.get("save_per_epoch", 5))
        self.current_epoch = 0
        self.last_val_metrics: dict[str, Any] | None = None

        self.learning_rate = float(train_cfg.get("learning_rate", 1e-4))
        if checkpoint_dir is not None:
            self.checkpoint_dir = Path(checkpoint_dir)
        else:
            self.checkpoint_dir = Path(train_cfg.get("checkpoint_dir", "checkpoints"))
        self.checkpoint_dir.mkdir(parents=True, exist_ok=True)

        seed = int(train_cfg.get("seed", 42))
        torch.manual_seed(seed)
        random.seed(seed)

        self.model = build_model(model_cfg["name"], model_cfg).to(self.device)

        gc_setting = str(train_cfg.get("gradient_checkpointing", "auto")).lower()
        if gc_setting == "auto":
            arch_name = str(model_cfg.get("name", "")).lower()
            is_transformer = arch_name == "swinir"
            gc_enabled = is_transformer
        else:
            gc_enabled = gc_setting in ("true", "1", "yes")
        if hasattr(self.model, "gradient_checkpointing"):
            self.model.gradient_checkpointing = gc_enabled
            log.info("Gradient checkpointing %s for %s", "enabled" if gc_enabled else "disabled", model_cfg.get("name", "?"))

        if load_weights_from:
            sd = torch.load(load_weights_from, weights_only=True,
                            map_location=self.device)
            self.model.load_state_dict(sd)

        self.optimizer = torch.optim.Adam(
            self.model.parameters(),
            lr=self.learning_rate,
            weight_decay=float(train_cfg.get("weight_decay", 0.0)),
            betas=list(train_cfg.get("betas", [0.9, 0.99])),
        )

        dtype_str = str(train_cfg.get("dtype", "float32")).lower()
        if dtype_str == "bf16":
            if self.device.type == "cpu":
                log.info("BF16 requested but device is CPU — disabling AMP")
                self.amp_dtype = None
            elif not torch.cuda.is_bf16_supported():
                fallback = autocast_dtype()
                log.warning("bf16 requested but not supported — falling back to %s", fallback)
                self.amp_dtype = fallback
            else:
                self.amp_dtype = torch.bfloat16
        elif dtype_str == "float16":
            self.amp_dtype = torch.float16 if self.device.type != "cpu" else None
        else:
            self.amp_dtype = None

        self.amp_enabled = self.amp_dtype is not None
        self.grad_scaler = torch.amp.GradScaler() if self.amp_dtype == torch.float16 else None

        loss_bf16_setting = str(train_cfg.get("loss_bf16", "true")).lower()
        self._loss_bf16 = (
            self.device.type == "cuda"
            and torch.cuda.is_bf16_supported()
            and self.amp_dtype is None
            and loss_bf16_setting in ("true", "1", "yes")
        )

        self.loss_fn = build_composite_loss(
            train_cfg.get("losses"), self.device,
        )

        transform = Compose([
            RandomCrop(
                patch_size=int(train_cfg.get("patch_size", 128)),
                scale=getattr(self.model, 'scale', int(model_cfg.get('scale', 4))),
            ),
            RandomFlip(),
            RandomRotate(),
        ])

        batch_size = int(train_cfg.get("batch_size", 32))
        num_workers = int(train_cfg.get("num_workers", 4))
        pin = self.device.type == "cuda"

        self._worker_init_fn = functools.partial(_seed_worker, seed)

        full_dataset = PairedImageFolderDataset(dataset_dir, transform=None)

        if val_dataset_dir and validation_enabled:
            val_dataset = PairedImageFolderDataset(val_dataset_dir, transform=None)
            self.val_dataset = val_dataset
            self.val_dataloader = DataLoader(
                val_dataset, batch_size=1, shuffle=False,
                num_workers=num_workers, pin_memory=pin,
            )
            self.train_dataset = _TransformSubset(
                full_dataset, list(range(len(full_dataset))), transform,
            )
            log.info("Using separate validation dataset (full-image): %s (all %d pairs)",
                     val_dataset_dir, len(val_dataset))
        elif validation_enabled and validation_split > 0 and len(full_dataset) > 1:
            val_size = max(1, int(len(full_dataset) * validation_split))
            train_size = len(full_dataset) - val_size
            val_cfg = train_cfg.get("validation", {})
            split_seed = int(val_cfg.get("split_seed", DEFAULT_SPLIT_SEED))
            generator = torch.Generator().manual_seed(split_seed)
            train_idx, val_idx = random_split(
                range(len(full_dataset)), [train_size, val_size], generator=generator,
            )
            val_transform = CenterCrop(
                patch_size=int(train_cfg.get("patch_size", 128)),
                scale=getattr(self.model, 'scale', int(model_cfg.get('scale', 4))),
            )
            self.train_dataset = _TransformSubset(full_dataset, train_idx.indices, transform)
            self.val_dataset = _TransformSubset(full_dataset, val_idx.indices, val_transform)
            log.info(
                "Split dataset: %d train / %d val pairs (%.0f%% val)",
                train_size, val_size, validation_split * 100,
            )
        else:
            self.train_dataset = _TransformSubset(
                full_dataset, list(range(len(full_dataset))), transform,
            )
            self.val_dataset = None
            log.info("Validation disabled — using all %d pairs for training", len(full_dataset))

        self.train_dataloader = DataLoader(
            self.train_dataset, batch_size=batch_size, shuffle=True,
            num_workers=num_workers, drop_last=True, pin_memory=pin,
            worker_init_fn=self._worker_init_fn,
        )

        if self.val_dataset is not None:
            self.val_dataloader = DataLoader(
                self.val_dataset, batch_size=batch_size, shuffle=False,
                num_workers=num_workers, pin_memory=pin,
            )
        else:
            self.val_dataloader = None

        self._build_scheduler()

        if resume_from:
            self._resume(resume_from)

    def _build_scheduler(self) -> None:
        """Build the LR scheduler with optional warmup."""
        min_lr = float(self.train_cfg.get("min_lr", 1e-7))
        warmup_steps = int(self.train_cfg.get("warmup_steps", 0))
        steps_per_epoch = len(self.train_dataloader)
        total_steps = self.max_epochs * steps_per_epoch

        if warmup_steps > 0:
            warmup = torch.optim.lr_scheduler.LinearLR(
                self.optimizer, start_factor=1e-6, end_factor=1.0,
                total_iters=warmup_steps,
            )
            cosine = torch.optim.lr_scheduler.CosineAnnealingLR(
                self.optimizer, T_max=max(1, total_steps - warmup_steps),
                eta_min=min_lr,
            )
            self.scheduler = torch.optim.lr_scheduler.SequentialLR(
                self.optimizer, [warmup, cosine], milestones=[warmup_steps],
            )
        else:
            self.scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
                self.optimizer, T_max=total_steps, eta_min=min_lr,
            )

    def _resume(self, checkpoint_path: Path) -> None:
        """Load model and optimizer state from a checkpoint.

        Args:
            checkpoint_path: Path to a ``.pt`` checkpoint file.
        """
        ckpt = load_checkpoint(checkpoint_path, map_location=str(self.device))
        self.model.load_state_dict(ckpt["state_dict"])
        if "optimizer_state" in ckpt and ckpt["optimizer_state"]:
            self.optimizer.load_state_dict(ckpt["optimizer_state"])
        else:
            log.warning("No optimizer state in checkpoint — starting fresh optimizer")
        self.current_epoch = int(ckpt.get("epoch", ckpt.get("step", 0)))
        log.info("Resumed from epoch %d", self.current_epoch)

    def get_model(self) -> torch.nn.Module:
        """Return the underlying model instance."""
        return self.model

    def _handle_cancel(self, epoch: int) -> None:
        """Save a checkpoint, emit cancelled phase, and raise TrainingCancelled.

        Follows the same pattern as the inline cancel checks in :meth:`train`.
        """
        log.warning("Cancellation requested — saving checkpoint at epoch %d", epoch)
        self._save(epoch)
        torch.cuda.empty_cache()
        self._emit("phase", phase="cancelled", epoch=epoch)
        raise TrainingCancelled()

    def _emit(self, event: str, **payload: Any) -> None:
        """Dispatch an event to all registered callbacks.

        Args:
            event: Event name (e.g. ``"step"``, ``"phase"``).
            payload: Keyword arguments forwarded to the callback method.
        """
        for cb in self._callbacks:
            getattr(cb, f"on_{event}")(**payload)

    def _save(self, epoch: int) -> None:
        """Save a model checkpoint to disk.

        Args:
            epoch: Current epoch number (used in the filename).
        """
        path = self.checkpoint_dir / f"epoch_{epoch:03d}.pt"
        ckpt_config = {
            **self.model_cfg,
            "model_format": getattr(self.model, "model_format", "unknown"),
            "training_dtype": str(self.amp_dtype),
        }
        save_checkpoint(
            path=path,
            state_dict=self.model.state_dict(),
            optimizer_state=self.optimizer.state_dict(),
            step=epoch,
            config=ckpt_config,
            backend_info={"device": str(self.device)},
        )

        # Per-checkpoint metrics snapshot — consumed by the Runs API to
        # avoid re-parsing metrics.jsonl for every listing.
        if self.last_val_metrics:
            sidecar = {
                "epoch": epoch,
                "saved_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "psnr": self.last_val_metrics.get("psnr"),
                "ssim": self.last_val_metrics.get("ssim"),
                "full_psnr": self.last_val_metrics.get("full_psnr"),
                "full_ssim": self.last_val_metrics.get("full_ssim"),
                "val_loss": self.last_val_metrics.get("val_loss"),
            }
            try:
                (path.with_name(f"epoch_{epoch:03d}_metrics.json")).write_text(
                    json.dumps(sidecar, indent=2) + "\n", encoding="utf-8",
                )
            except OSError:
                log.warning("Could not write metrics sidecar for epoch %d", epoch)

        self._emit(
            "checkpoint_saved",
            path=str(path),
            epoch=epoch,
            psnr=self.last_val_metrics.get("psnr") if self.last_val_metrics else None,
            ssim=self.last_val_metrics.get("ssim") if self.last_val_metrics else None,
        )

    def _run_step(self, lr: torch.Tensor, hr: torch.Tensor,
                  scheduler_step: bool = True) -> dict[str, float]:
        """Execute one training step: forward, loss, backward, optimiser step.

        Args:
            lr: Low-resolution input batch ``(B, C, H, W)``.
            hr: High-resolution target batch ``(B, C, H*scale, W*scale)``.
            scheduler_step: Whether to advance the LR scheduler. Disabled
                for the benchmark warmup pass so it does not perturb the
                schedule.

        Returns:
            Dict of loss components and current learning rate.
        """
        lr, hr = lr.to(self.device, non_blocking=True), hr.to(self.device, non_blocking=True)
        self.optimizer.zero_grad(set_to_none=True)

        with torch.autocast(
            device_type=self.device.type,
            dtype=self.amp_dtype,
            enabled=self.amp_enabled,
        ):
            pred = self.model(lr)

        if self._loss_bf16:
            with torch.autocast(
                device_type=self.device.type,
                dtype=torch.bfloat16,
                enabled=True,
            ):
                loss, components = self.loss_fn(pred, hr)
        else:
            loss, components = self.loss_fn(pred, hr)

        if self.grad_scaler is not None:
            self.grad_scaler.scale(loss).backward()
            self.grad_scaler.step(self.optimizer)
            self.grad_scaler.update()
        else:
            loss.backward()
            self.optimizer.step()

        if scheduler_step:
            self.scheduler.step()
        components["total"] = loss.item()
        components["lr"] = self.optimizer.param_groups[0]["lr"]
        return components

    def _validate(self, epoch: int) -> dict[str, Any]:
        """Run validation over the full validation set.

        Computes patch-based PSNR/SSIM (via the validation dataloader) and
        full-image PSNR/SSIM (tiled SR of every untransformed validation
        image), both averaged over the whole set. Display frames are saved
        only for the first validation image so the same reference is shown
        every epoch.

        The full-image tiled pass is capped at ``validation.full_image_limit``
        images (default 8) — the patch-based metrics still cover the whole
        set, but the slow tiled pass stays bounded. Validation progress is
        emitted after each processed image via ``validate_progress`` events.

        Args:
            epoch: Current epoch number (1-indexed), used for frame directory naming.

        Returns:
            Dict with ``"psnr"``, ``"ssim"``, ``"full_psnr"``, ``"full_ssim"``,
            ``"val_loss"``, and optionally ``"frames"`` keys.
        """
        patch_size = int(self.train_cfg.get("patch_size", 128))
        scale = int(self.model_cfg.get("scale", 4))
        full_image_limit = int(self.train_cfg.get("validation", {}).get("full_image_limit", 8))
        full_count = 0
        if self.val_dataset is not None and len(self.val_dataset) > 0:
            full_count = len(self.val_dataset)
            if full_image_limit > 0:
                full_count = min(full_count, full_image_limit)
        total_progress = len(self.val_dataset) + full_count
        done = 0

        if self._cancel_check():
            self._handle_cancel(epoch)

        self.model.eval()
        total_psnr = 0.0
        total_ssim = 0.0
        total_val_loss = 0.0
        num = 0
        with torch.no_grad():
            for lr, hr in self.val_dataloader:
                if self._cancel_check():
                    self._handle_cancel(epoch)
                lr, hr = lr.to(self.device), hr.to(self.device)
                with torch.autocast(
                    device_type=self.device.type,
                    dtype=self.amp_dtype,
                    enabled=self.amp_enabled,
                ):
                    pred = self.model(lr)
                pred_clamped = pred.clamp(0.0, 1.0)
                total_psnr += psnr(pred_clamped, hr).item()
                total_ssim += ssim(pred_clamped, hr).item()
                if self._loss_bf16:
                    with torch.autocast(
                        device_type=self.device.type,
                        dtype=torch.bfloat16,
                        enabled=True,
                    ):
                        loss, _ = self.loss_fn(pred, hr)
                else:
                    loss, _ = self.loss_fn(pred, hr)
                total_val_loss += loss.item()
                num += 1
                done += lr.size(0)
                self._emit("validate_progress", epoch=epoch, done=done, total=total_progress)
        avg_psnr = total_psnr / num if num > 0 else 0.0
        avg_ssim = total_ssim / num if num > 0 else 0.0
        avg_val_loss = total_val_loss / num if num > 0 else 0.0

        overlap = max(1, patch_size // 4)

        full_psnr: float | None = None
        full_ssim: float | None = None
        frames: dict[str, str] = {}
        if self.val_dataset is not None and len(self.val_dataset) > 0:
            frame_dir = None
            if self.validation_frame_dir is not None:
                frame_dir = self.validation_frame_dir / f"epoch_{epoch:03d}"
                frame_dir.mkdir(parents=True, exist_ok=True)
            total_full_psnr = 0.0
            total_full_ssim = 0.0

            # Run the tiled full-image pass on the selected device by default.
            # Set ``validation.offload_cpu`` to instead run it on a throwaway
            # CPU model copy so the GPU stays idle during the most VRAM-hungry
            # part of validation. Never move the live model (would orphan the
            # optimizer state).
            use_cpu_offload = (
                bool(self.train_cfg.get("validation", {}).get("offload_cpu", False))
                and self.device.type != "cpu"
                and torch.cuda.is_available()
            )
            val_model = self.model
            val_device = str(self.device)
            if use_cpu_offload:
                val_model = build_model(self.model_cfg["name"], self.model_cfg)
                val_model.load_state_dict(self.model.state_dict())
                val_model = val_model.cpu().eval()
                val_device = "cpu"

            with torch.no_grad():
                for i in range(full_count):
                    if self._cancel_check():
                        self._handle_cancel(epoch)
                    if isinstance(self.val_dataset, _TransformSubset):
                        lr_t, hr_t = self.val_dataset.dataset[self.val_dataset.indices[i]]
                    else:
                        lr_t, hr_t = self.val_dataset[i]
                    with torch.autocast(
                        device_type=self.device.type,
                        dtype=self.amp_dtype,
                        enabled=self.amp_enabled,
                    ):
                        try:
                            full_sr = _super_resolve_tensor(
                                model=val_model,
                                lr_tensor=lr_t,
                                scale=scale,
                                tile_size=patch_size,
                                tile_overlap=overlap,
                                device=val_device,
                                cancel_check=self._cancel_check,
                            )
                        except CancellationRequested:
                            self._handle_cancel(epoch)
                    full_sr = full_sr.clamp(0.0, 1.0)
                    hr_t = hr_t.to(full_sr.device)
                    total_full_psnr += psnr(full_sr, hr_t).item()
                    total_full_ssim += ssim(full_sr, hr_t).item()
                    if frame_dir is not None and i == 0:
                        vutils.save_image(lr_t, frame_dir / "lr.png")
                        vutils.save_image(hr_t, frame_dir / "gt.png")
                        vutils.save_image(full_sr, frame_dir / "sr.png")
                        diff = (full_sr - hr_t).abs()
                        diff = (diff - diff.min()) / (diff.max() - diff.min() + 1e-8)
                        vutils.save_image(diff, frame_dir / "diff.png")
                        frames = {
                            "lrPath": str((frame_dir / "lr.png").resolve()),
                            "srPath": str((frame_dir / "sr.png").resolve()),
                            "gtPath": str((frame_dir / "gt.png").resolve()),
                            "diffPath": str((frame_dir / "diff.png").resolve()),
                        }
                    done += 1
                    self._emit("validate_progress", epoch=epoch, done=done, total=total_progress)
            if full_count > 0:
                full_psnr = total_full_psnr / full_count
                full_ssim = total_full_ssim / full_count

            if use_cpu_offload:
                del val_model
            torch.cuda.empty_cache()

        self.model.train()

        return {
            "psnr": avg_psnr, "ssim": avg_ssim, "full_psnr": full_psnr, "full_ssim": full_ssim,
            "val_loss": avg_val_loss, "frames": frames,
        }

    def _warmup(self) -> None:
        """Run one synthetic training step + one batch-1 val forward up-front.

        Pays the one-time MIOpen/cuDNN kernel autotune search cost before the
        timed epoch loop instead of stalling the first epoch's batches. The
        chosen kernels are then reused for the entire run, and the results are
        cached in MIOpen's find-db for subsequent runs.

        Runs a full forward + loss + backward + optimiser step on synthetic
        tensors that match the real training shapes (so the conv backward and
        loss-side kernels are autotuned too), plus a batch-1 forward at
        *patch_size* to pre-tune the tiled full-image validation pass
        (``_super_resolve_tensor`` feeds batch-1 tiles).

        Enabled by ``benchmark_warmup`` (default True) on CUDA/ROCm devices.
        """
        if self.device.type != "cuda":
            return
        if str(self.train_cfg.get("benchmark_warmup", "true")).lower() not in ("true", "1", "yes"):
            log.info("benchmark_warmup disabled — skipping kernel warmup")
            return

        try:
            torch.backends.cudnn.benchmark = True
        except Exception:
            pass

        self._emit("phase", phase="warmup")
        log.info("Warming up MIOpen/cuDNN kernels (benchmark_warmup)…")

        scale = getattr(self.model, "scale", int(self.model_cfg.get("scale", 4)))
        num_in_ch = int(self.model_cfg.get("num_in_ch", 3))
        num_out_ch = int(self.model_cfg.get("num_out_ch", 3))
        batch_size = int(self.train_cfg.get("batch_size", 32))
        patch_size = int(self.train_cfg.get("patch_size", 128))

        lr_shape, hr_shape = _warmup_shapes(batch_size, patch_size, scale, num_in_ch, num_out_ch)
        lr = torch.rand(lr_shape, device=self.device)
        hr = torch.rand(hr_shape, device=self.device)
        self._run_step(lr, hr, scheduler_step=False)

        if self.val_dataset is not None:
            val_lr = torch.rand(1, num_in_ch, patch_size, patch_size, device=self.device)
            with torch.no_grad():
                self.model(val_lr)

        torch.cuda.empty_cache()
        log.info("Kernel warmup complete")

    def train(self) -> None:
        """Run the training loop per epoch."""
        self.model.train()
        self._warmup()
        start_time = time.time()

        self._emit("phase", phase="training", max_epochs=self.max_epochs)

        for epoch in range(self.current_epoch, self.max_epochs):
            if self._cancel_check():
                log.warning("Cancellation requested — saving checkpoint at epoch %d", epoch + 1)
                self._save(epoch + 1)
                self._emit("phase", phase="cancelled", epoch=epoch + 1)
                raise TrainingCancelled()

            self._progress.start(total=len(self.train_dataloader),
                                 desc=f"Epoch {epoch+1}/{self.max_epochs}")

            for batch_idx, (lr, hr) in enumerate(self.train_dataloader):
                losses = self._run_step(lr, hr)

                if self._cancel_check():
                    log.warning("Cancellation requested mid-epoch %d — saving checkpoint", epoch + 1)
                    self._save(epoch + 1)
                    self._emit("phase", phase="cancelled", epoch=epoch + 1)
                    raise TrainingCancelled()

                self._progress.update(1)
                self._progress.set_postfix(**losses)

                if batch_idx % self.metrics_frequency == 0:
                    self._emit("step", epoch=epoch + 1, batch=batch_idx + 1,
                               total_batches=len(self.train_dataloader), **losses)

            self._progress.finish()

            if self._cancel_check():
                log.warning("Cancellation requested at end of epoch %d — saving checkpoint", epoch + 1)
                self._save(epoch + 1)
                self._emit("phase", phase="cancelled", epoch=epoch + 1)
                raise TrainingCancelled()

            should_save = (
                (epoch + 1) % self.save_per_epoch == 0
                or (epoch + 1) == self.max_epochs
            )
            if should_save:
                self._emit("phase", phase="validating", epoch=epoch + 1)
                val_metrics = self._validate(epoch=epoch + 1) if self.val_dataloader is not None else {}
                if val_metrics:
                    log.info(
                        "Epoch %d/%d — PSNR: %.2f, SSIM: %.4f",
                        epoch + 1, self.max_epochs,
                        val_metrics["psnr"], val_metrics["ssim"],
                    )
                    self._emit("validate", epoch=epoch + 1, **val_metrics)
                    self.last_val_metrics = val_metrics
                self._emit("phase", phase="saving", epoch=epoch + 1)
                self._save(epoch + 1)

        elapsed = time.time() - start_time
        log.info("Training complete in %.1fs", elapsed)
        self._emit("phase", phase="complete")
        self._emit("done", elapsed_seconds=round(elapsed, 1))
