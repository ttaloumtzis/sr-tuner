"""Dataset merge — combines multiple datasets into one per scale group."""

import errno
import json
import os
import shutil
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

from sr_engine.data.image_files import pair_hr_lr
from sr_engine.utils.logging import get_logger
from sr_engine.utils.progress import ProgressReporter

log = get_logger(__name__)


def _link_or_copy(src: Path, dst: Path) -> None:
    """Create a hardlink if on the same device, otherwise copy.

    Hardlinks are instant and space-efficient. On cross-device (EXDEV)
    or permission errors, fall back to a regular copy.
    """
    try:
        os.link(src, dst)
    except OSError as e:
        if e.errno in (errno.EXDEV, errno.EPERM, errno.EACCES):
            shutil.copy2(src, dst)
        else:
            raise


@dataclass
class MergeResult:
    """Outcome of merging a group of datasets with the same scale."""
    scale: int
    output_path: Path
    source_datasets: list[Path] = field(default_factory=list)


def _is_dataset_dir(d: Path) -> bool:
    """Check whether a directory is a valid dataset directory.

    A valid dataset directory must contain ``HR/``, ``LR/``, and
    ``manifest.json``.

    Args:
        d: Directory to check.

    Returns:
        ``True`` if the directory has the expected structure.
    """
    return (d / "HR").is_dir() and (d / "LR").is_dir() and (d / "manifest.json").is_file()


def _is_merged_dataset(d: Path) -> bool:
    """Whether a dataset is a previously-merged output.

    Merged datasets carry a non-empty ``config.sources`` array in their
    manifest. They are excluded from discovery so a ``merged-x{N}`` aggregate
    never shows up as a merge source again.

    Args:
        d: Dataset directory.

    Returns:
        ``True`` if the manifest marks the dataset as merged.
    """
    try:
        with open(d / "manifest.json", "r", encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError):
        return False
    return bool(data.get("config", {}).get("sources"))


def _discover_datasets(root: Path, exclude: Optional[Path] = None) -> list[Path]:
    """Find all valid dataset directories under a root directory.

    Scans immediate subdirectories of *root* for dataset structure.
    Directories matching the exclusion path are skipped.

    Args:
        root: Parent directory to scan.
        exclude: Optional path to exclude from results.

    Returns:
        List of valid dataset directory paths.
    """
    datasets: list[Path] = []
    for child in sorted(root.iterdir()):
        if not child.is_dir():
            continue
        if exclude is not None and child.resolve() == exclude.resolve():
            continue
        if _is_merged_dataset(child):
            log.info("Skipping '%s': previously-merged dataset", child.name)
            continue
        if _is_dataset_dir(child):
            datasets.append(child)
        else:
            log.warning("Skipping '%s': missing HR/, LR/, or manifest.json", child.name)
    return datasets


def _read_scale(dataset_dir: Path) -> int:
    """Read the super-resolution scale factor from a dataset's manifest.

    Args:
        dataset_dir: Path to a dataset directory containing ``manifest.json``.

    Returns:
        The scale factor (e.g. ``4`` for 4× super-resolution).
    """
    manifest_path = dataset_dir / "manifest.json"
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return int(float(data.get("config", {}).get("scale", 4)))


def _scan_pairs_from_disk(dataset_dir: Path) -> list[dict[str, str]]:
    """Build pairs list by matching filenames across ``HR/`` and ``LR/`` directories.

    Used as a fallback when the manifest's ``pairs`` array is empty or missing.
    Matches files by identical basename (e.g. ``HR/000001.png`` ↔ ``LR/000001.png``).

    Args:
        dataset_dir: Path to a dataset directory containing ``HR/`` and ``LR/``.

    Returns:
        List of pair dicts with ``hr`` and ``lr`` relative paths.
    """
    hr_dir = dataset_dir / "HR"
    lr_dir = dataset_dir / "LR"
    pairs: list[dict[str, str]] = []
    if not hr_dir.is_dir() or not lr_dir.is_dir():
        return pairs
    for hr_path, lr_path in pair_hr_lr(hr_dir, lr_dir):
        pairs.append({
            "hr": str(hr_path.relative_to(dataset_dir)),
            "lr": str(lr_path.relative_to(dataset_dir)),
        })
    return pairs


def merge_datasets(
    datasets_root: Path,
    out_dir: Optional[Path] = None,
    scale: Optional[int] = None,
    output_name: Optional[str] = None,
    reporter: Optional[ProgressReporter] = None,
    dataset_dirs: Optional[list[Path]] = None,
) -> list[MergeResult]:
    """Merge datasets under *datasets_root* into combined datasets grouped by scale.

    Each dataset subdirectory must contain ``HR/``, ``LR/``, and ``manifest.json``.
    Datasets are grouped by the ``scale`` value in their manifest. For each scale
    group a new merged dataset is created inside the datasets folder (or *out_dir*
    if given) under ``merged-x{N}`` with:

    * A ``manifest.json`` containing ``config.scale``, ``config.sources``, and the
      full ``pairs`` list.
    * All HR/LR image pairs copied with sequential, zero-padded names
      (``000001``, ``000002``, …) that continue across the source datasets.

    Args:
        datasets_root: Parent directory whose immediate subdirectories are datasets.
        out_dir: Base output directory. Per-scale subdirectories are created inside.
            Defaults to *datasets_root* (merged datasets are created in place).
        scale: If set, only merge datasets with this exact scale.
        output_name: Custom subdirectory name instead of ``merged-x{N}``.
            Only allowed when merging a single scale group.
        reporter: Optional progress reporter.
        dataset_dirs: If set, only merge these specific subdirectories (relative to
            *datasets_root*). When omitted, all valid datasets are discovered.

    Returns:
        A list of ``MergeResult``, one per scale group processed.

    Raises:
        ValueError: If no valid datasets are found, or if *output_name* is given
            with multiple scale groups.
        FileExistsError: If the output directory for a scale group already exists.
    """
    reporter = reporter or ProgressReporter()
    out_dir = out_dir or datasets_root

    if dataset_dirs is not None:
        datasets = [d for d in dataset_dirs if _is_dataset_dir(d) and not _is_merged_dataset(d)]
        if not datasets:
            raise ValueError(
                "None of the specified directories are valid, non-merged datasets. "
                "Each must contain HR/, LR/, and manifest.json."
            )
    else:
        datasets = _discover_datasets(datasets_root, exclude=out_dir)
    if not datasets:
        raise ValueError(
            f"No valid datasets found in '{datasets_root}'. "
            "Each dataset directory must contain HR/, LR/, and manifest.json."
        )

    groups: dict[int, list[Path]] = {}
    for d in datasets:
        s = _read_scale(d)
        groups.setdefault(s, []).append(d)

    if scale is not None:
        groups = {s: ds for s, ds in groups.items() if s == scale}

    if not groups:
        raise ValueError(
            f"No datasets found with scale={scale} in '{datasets_root}'."
        )

    if output_name is not None and len(groups) > 1:
        raise ValueError(
            f"Custom --name '{output_name}' requires a single scale group, "
            f"but found {len(groups)} groups: {sorted(groups)}. "
            "Use --scale to filter."
        )

    results: list[MergeResult] = []

    for s, source_dirs in sorted(groups.items()):
        dir_name = output_name if output_name is not None else f"merged-x{s}"
        target = out_dir / dir_name

        if target.exists():
            raise FileExistsError(
                f"Output directory already exists: {target}. "
                "Remove it first or choose a different --out."
            )

        tmp_dir = target.with_name(f".tmp_{dir_name}")

        try:
            tmp_hr = tmp_dir / "HR"
            tmp_lr = tmp_dir / "LR"
            tmp_hr.mkdir(parents=True, exist_ok=False)
            tmp_lr.mkdir(parents=True, exist_ok=False)

            total_pairs = 0
            pairs: list[dict[str, str]] = []
            reporter.start(total=len(source_dirs), desc=f"Merging scale {s} datasets")

            for src_dir in source_dirs:
                manifest_path = src_dir / "manifest.json"
                with open(manifest_path, "r", encoding="utf-8") as f:
                    manifest_data = json.load(f)

                source_pairs = manifest_data.get("pairs", [])
                if not source_pairs:
                    source_pairs = _scan_pairs_from_disk(src_dir)
                    log.info(
                        "Fell back to directory scan for '%s' (%d pairs)",
                        src_dir.name, len(source_pairs),
                    )

                for pair in source_pairs:
                    hr_rel = pair.get("hr") or pair.get("HR")
                    lr_rel = pair.get("lr") or pair.get("LR")
                    if not hr_rel or not lr_rel:
                        continue

                    hr_src = src_dir / hr_rel
                    lr_src = src_dir / lr_rel

                    if not hr_src.is_file() or not lr_src.is_file():
                        log.warning("Skipping missing pair: %s / %s", hr_rel, lr_rel)
                        continue

                    # Sequential numbering continues across source datasets
                    total_pairs += 1
                    index = f"{total_pairs:06d}"
                    hr_dst = tmp_hr / f"{index}{hr_src.suffix}"
                    lr_dst = tmp_lr / f"{index}{lr_src.suffix}"
                    _link_or_copy(hr_src, hr_dst)
                    _link_or_copy(lr_src, lr_dst)
                    pairs.append({
                        "hr": str(hr_dst.relative_to(tmp_dir)),
                        "lr": str(lr_dst.relative_to(tmp_dir)),
                    })

                reporter.update(1)

            reporter.finish()

            log.info(
                "Scale %d merge: %d total pairs from %d source(s)",
                s, total_pairs, len(source_dirs),
            )

            merged_manifest = {
                "config": {
                    "scale": s,
                    "sources": [str(d.relative_to(datasets_root)) for d in source_dirs],
                },
                "pairs": pairs,
            }
            (tmp_dir / "manifest.json").write_text(
                json.dumps(merged_manifest, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )

            # Validate the merged dataset
            from sr_engine.data.dataset_validator import validate
            report = validate(tmp_dir, reporter=reporter)
            if not report.ok:
                problems = "\n- ".join(report.problems)
                raise RuntimeError(
                    f"Merged dataset (scale {s}) validation failed:\n- {problems}"
                )

            tmp_dir.rename(target)

            results.append(MergeResult(
                scale=s,
                output_path=target,
                source_datasets=source_dirs,
            ))

            log.info(
                "Merged %d dataset(s) (scale %d) → %s (%d pairs)",
                len(source_dirs), s, target, total_pairs,
            )

        except Exception:
            if tmp_dir.exists():
                shutil.rmtree(tmp_dir)
            raise

    return results
