"""CLI command for model training."""

import sys
import time
from pathlib import Path
from typing import Any
import click
import yaml

from sr_engine.engine.trainer import TrainingCancelled, Trainer
from sr_engine.engine.metrics_stream import MetricsStream
from sr_engine.utils.config import load_config, merge_overrides, validate_config
from sr_engine.models.losses import validate_loss_config
from sr_engine.data.dataset_health import DatasetIntegrityError
from sr_engine.workspace import Workspace
from .helpers import (make_workspace_config_loader, resolve_model_config,
                      no_workspace_config_option, resolve_reporter,
                      resolve_callbacks, resolve_cancel_check)


@click.group()
def train() -> None:
    """Model training commands."""


@train.command()
@click.option("--config", "-c", type=click.Path(exists=True, path_type=Path), help="Training config YAML.")
@click.option("--model", "-m", default="rrdb_esrgan", help="Model name (e.g., 'swinir', 'rrdb_esrgan').")
@click.option("--dataset", "-d", required=True, type=click.Path(path_type=Path), help="Dataset directory path.")
@click.option("--resume", "-r", type=str, default=None,
              help="With --instance: version tag ('v1', 'latest'). "
                   "Without --instance: path to .pt checkpoint file. "
                   "Defaults to latest existing version.")
@click.option("--device", default="cuda", type=click.Choice(["cuda", "cpu", "auto"]),
              help="Training device.")
@click.option("--batch-size", type=int, default=None, help="Batch size for training.")
@click.option("--learning-rate", type=float, default=None, help="Learning rate.")
@click.option("--seed", type=int, default=None, help="Random seed.")
@click.option("--weight-decay", type=float, default=None, help="Adam weight decay.")
@click.option("--betas", type=float, nargs=2, default=None, help="Adam betas (two floats, e.g. --betas 0.9 0.999).")
@click.option("--max-epochs", type=int, default=None, help="Total number of epochs to train.")
@click.option("--num-workers", type=int, default=None, help="Dataloader worker count.")
@click.option("--patch-size", type=int, default=None, help="Training patch size.")
@click.option("--save-per-epoch", type=int, default=None, help="Save checkpoint every N epochs.")
@click.option("--validation-enabled/--no-validation-enabled", default=None, help="Enable/disable validation split.")
@click.option("--validation-split", type=click.FloatRange(0.0, 1.0), default=None, help="Fraction of data for validation.")
@click.option("--validation-split-seed", type=int, default=None, help="Seed for the train/validation split (independent of --seed).")
@click.option("--validation-full-image-limit", type=int, default=None, help="Max images per epoch for the tiled full-image validation pass (0 disables it).")
@click.option("--validation-offload-cpu", type=bool, default=None, help="Run the full-image validation pass on a throwaway CPU model copy instead of the selected device.")
@click.option("--machine", is_flag=True, default=False,
              help="Emit metrics as JSON Lines (one JSON object per event) for programmatic consumption.")
@click.option("--experiment-id", type=str, default=None, help="Experiment identifier (auto-generated if omitted).")
@click.option("--metrics-frequency", type=int, default=10, help="Log metrics every N batches.")
@click.option("--bf16/--no-bf16", default=None, help="Enable bfloat16 mixed precision training.")
@click.option("--dump-config", is_flag=True, default=False, help="Print final merged config and exit.")
@no_workspace_config_option
@click.option("--model-config", type=click.Path(exists=True, path_type=Path),
              help="Model config overrides YAML.")
@click.option("--instance", "-i", type=str, default=None,
              help="Model instance name. Creates a run dir and auto-loads latest model version.")
@click.option("--losses", type=str, default=None,
              help="Loss config as JSON: '{\"edge\":{\"type\":\"edge\",\"weight\":0.05}}'")
@click.option("--perceptual-weight", type=float, default=None, help="Perceptual (VGG) loss weight.")
@click.option("--edge-weight", type=float, default=None, help="Edge loss weight.")
@click.option("--style-weight", type=float, default=None, help="Style (Gram) loss weight.")
@click.option("--frequency-weight", type=float, default=None, help="Frequency (FFT) loss weight.")
@click.option("--ssim-weight", type=float, default=None, help="SSIM loss weight.")
@click.option("--lpips-weight", type=float, default=None, help="LPIPS loss weight.")
@click.pass_context
def run(ctx, config, model, dataset, resume, device, batch_size, learning_rate,
        seed, weight_decay, betas, max_epochs,
        num_workers, patch_size, save_per_epoch,
        validation_enabled, validation_split, validation_split_seed, validation_full_image_limit,
        validation_offload_cpu,
        machine, experiment_id, metrics_frequency,
        bf16, dump_config, model_config, instance, no_workspace_config,
        losses, perceptual_weight, edge_weight, style_weight, frequency_weight,
        ssim_weight, lpips_weight):
    """Train a super-resolution model."""

    ws, cfg_loader = make_workspace_config_loader(ctx, no_workspace_config)

    load_weights_from = None
    resume_from = None
    run_dir = None

    if instance:
        if not ws:
            raise click.ClickException(
                "--instance requires a workspace. Initialize one with 'workspace init' "
                "or set --workspace explicitly."
            )
        try:
            ws.get_model_instance(instance)
        except FileNotFoundError:
            raise click.ClickException(
                f"Model instance '{instance}' not found in workspace. "
                f"Create it with: sre model create-instance {instance} --model <arch>"
            )

        run_dir = ws.get_run_path(instance)

        Workspace.write_run_status(run_dir, "running")

        # Resolve version: --resume v1, --resume latest, or auto-detect
        version_path = ws.resolve_version(instance, resume)
        if version_path:
            load_weights_from = version_path
        elif resume:
            resume_candidate = Path(resume)
            if resume_candidate.exists():
                resume_from = resume_candidate
            else:
                raise click.ClickException(
                    f"Checkpoint not found: {resume}"
                )

    if ws:
        dataset = ws.resolve_dataset(dataset)

    model_cfg = resolve_model_config(cfg_loader, model)
    if model_config:
        model_overrides = load_config(model_config)
        model_cfg = merge_overrides(model_cfg, model_overrides)

    train_cfg = load_config(config) if config else cfg_loader.get_train_config()

    overrides = {
        k: v for k, v in {
            "device": device,
            "batch_size": batch_size,
            "learning_rate": learning_rate,
            "seed": seed,
            "weight_decay": weight_decay,
            "max_epochs": max_epochs,
            "num_workers": num_workers,
            "patch_size": patch_size,
            "save_per_epoch": save_per_epoch,
        }.items() if v is not None
    }
    if betas is not None:
        overrides["betas"] = list(betas)
    if bf16 is not None:
        overrides["dtype"] = "bf16" if bf16 else "float32"
    if validation_enabled is not None:
        overrides.setdefault("validation", {})["enabled"] = validation_enabled
    if validation_split is not None:
        overrides.setdefault("validation", {})["split"] = validation_split
    if validation_split_seed is not None:
        overrides.setdefault("validation", {})["split_seed"] = validation_split_seed
    if validation_full_image_limit is not None:
        overrides.setdefault("validation", {})["full_image_limit"] = validation_full_image_limit
    if validation_offload_cpu is not None:
        overrides.setdefault("validation", {})["offload_cpu"] = validation_offload_cpu

    loss_overrides: dict[str, Any] = {}
    if losses:
        try:
            import json
            loss_overrides = json.loads(losses)
            validate_loss_config(loss_overrides)
        except json.JSONDecodeError as e:
            raise click.ClickException(f"Invalid --losses JSON: {e}")
        except ValueError as e:
            raise click.ClickException(f"Invalid --losses config: {e}")
    else:
        if perceptual_weight is not None:
            loss_overrides["perceptual"] = {"type": "vgg", "weight": perceptual_weight}
        if edge_weight is not None:
            loss_overrides["edge"] = {"type": "edge", "weight": edge_weight}
        if style_weight is not None:
            loss_overrides["style"] = {"type": "style", "weight": style_weight}
        if frequency_weight is not None:
            loss_overrides["fft"] = {"type": "fft", "weight": frequency_weight}
        if ssim_weight is not None:
            loss_overrides["ssim"] = {"type": "ssim", "weight": ssim_weight}
        if lpips_weight is not None:
            loss_overrides["lpips"] = {"type": "lpips", "weight": lpips_weight}
    if loss_overrides:
        overrides["losses"] = loss_overrides

    if instance:
        overrides["model"] = model

    if overrides:
        train_cfg = merge_overrides(train_cfg, overrides)

    validate_config(train_cfg, required_keys=["max_epochs", "batch_size"])

    if dump_config:
        yaml.safe_dump(train_cfg, sys.stdout, default_flow_style=False, sort_keys=False)
        return

    val_cfg = train_cfg.get("validation", {})
    val_enabled = bool(val_cfg.get("enabled", True))
    val_split = float(val_cfg.get("split", 0.1))

    if instance and run_dir:
        (run_dir / "train_config.yaml").write_text(
            yaml.safe_dump(train_cfg, default_flow_style=False, sort_keys=False),
            encoding="utf-8",
        )

    metrics_stream = None
    if machine:
        if experiment_id is None:
            experiment_id = f"exp_{int(time.time())}"
        if ws and instance:
            metrics_dir = run_dir
        elif ws:
            metrics_dir = ws.path / "experiments"
            metrics_dir.mkdir(parents=True, exist_ok=True)
        else:
            metrics_dir = Path(train_cfg.get("checkpoint_dir", "checkpoints")) / "metrics"
        metrics_path = metrics_dir / f"{experiment_id}.jsonl"
        metrics_stream = MetricsStream(metrics_path, metadata={
            "experiment_id": experiment_id,
            "model": model,
            "dataset": str(dataset),
        })

    progress_reporter = resolve_reporter(unit="batch")

    trainer = Trainer(
        model_cfg=model_cfg,
        train_cfg=train_cfg,
        dataset_dir=dataset,
        load_weights_from=load_weights_from,
        resume_from=resume_from,
        checkpoint_dir=run_dir,
        device=train_cfg.get("device", "cuda"),
        validation_enabled=val_enabled,
        validation_split=val_split,
        metrics_stream=metrics_stream,
        metrics_frequency=metrics_frequency,
        progress_reporter=progress_reporter,
        callbacks=resolve_callbacks(),
        cancel_check=resolve_cancel_check(),
    )
    try:
        trainer.train()
    except TrainingCancelled:
        if run_dir is not None:
            Workspace.write_run_status(run_dir, "stopped")
        raise
    except DatasetIntegrityError as e:
        if run_dir is not None:
            Workspace.write_run_status(run_dir, "failed", error=str(e))
        files_list = "\n  ".join(e.files)
        raise click.ClickException(
            f"Dataset integrity check failed. Unreadable or missing files:\n  {files_list}\n"
            f"Fix or remove them, then retry."
        )
    except Exception as e:
        if run_dir is not None:
            Workspace.write_run_status(run_dir, "failed", error=str(e))
        raise
    if run_dir is not None:
        Workspace.write_run_status(run_dir, "finished")

    # Post-training: save model version if in instance mode
    if instance and run_dir:
        try:
            next_ver = ws.next_model_version(instance)
            ws.save_model_version(
                instance, next_ver,
                trainer.get_model().state_dict(),
                {
                    "run": run_dir.name,
                    "timestamp": time.time(),
                    "train_cfg": {k: v for k, v in train_cfg.items()
                                  if k in ("max_epochs", "batch_size", "patch_size",
                                           "learning_rate", "dtype", "seed")},
                    "version": next_ver,
                },
            )
            click.echo(f"Saved model version {next_ver}")
        except Exception as e:
            click.echo(f"Warning: failed to save model version: {e}", err=True)
