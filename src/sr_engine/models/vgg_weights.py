"""VGG19 weights download and cache management for perceptual/style losses."""

import os
import threading
import time
from pathlib import Path
from urllib.error import URLError

import torch


def get_vgg_cache_dir() -> Path:
    """Return the cache directory for VGG weights.

    Uses torch.hub default cache directory.
    """
    return Path(torch.hub.get_dir()) / "checkpoints"


def _run_with_timeout(func, timeout_seconds: int, *args, **kwargs):
    """Run a function with a hard timeout using a thread.

    Args:
        func: Callable to execute.
        timeout_seconds: Maximum time to wait.
        *args, **kwargs: Arguments passed to func.

    Returns:
        The result of func(*args, **kwargs).

    Raises:
        TimeoutError: If func does not complete within timeout_seconds.
        Exception: Any exception raised by func.
    """
    result = []
    exc = []

    def target():
        try:
            result.append(func(*args, **kwargs))
        except Exception as e:
            exc.append(e)

    thread = threading.Thread(target=target, daemon=True)
    thread.start()
    thread.join(timeout=timeout_seconds)
    if thread.is_alive():
        # Thread still running — timeout exceeded.
        # Can't kill the thread in Python, but we can abandon it.
        raise TimeoutError(f"Operation timed out after {timeout_seconds} seconds")
    if exc:
        raise exc[0]
    return result[0]


def download_vgg19_weights(
    cache_dir: Path | None = None,
    max_retries: int = 3,
    timeout: int = 60,
) -> Path:
    """Download VGG19 ImageNet weights to cache.

    This can be called during environment setup (e.g., envs/build.sh)
    to pre-populate the cache for air-gapped or slow-network environments.

    Args:
        cache_dir: Custom cache directory. Defaults to torch.hub cache.
        max_retries: Number of download retry attempts.
        timeout: Download timeout in seconds (enforced by thread watchdog).

    Returns:
        Path to the downloaded weights file.

    Raises:
        RuntimeError: If download fails after all retries.
    """
    from torchvision.models import vgg19, VGG19_Weights

    if cache_dir is None:
        cache_dir = get_vgg_cache_dir()

    cache_dir.mkdir(parents=True, exist_ok=True)

    # Use certifi for SSL if available
    try:
        import certifi
        os.environ.setdefault("SSL_CERT_FILE", certifi.where())
    except ImportError:
        pass

    weights_enum = VGG19_Weights.IMAGENET1K_V1
    url = weights_enum.url
    filename = url.split("/")[-1]
    weight_path = cache_dir / filename

    if weight_path.exists():
        log_info(f"VGG19 weights already cached at {weight_path}")
        return weight_path

    log_info(f"Downloading VGG19 weights from {url} to {weight_path}")

    last_error = None
    for attempt in range(1, max_retries + 1):
        try:
            # Use torch.hub.load_state_dict_from_url which handles caching and retries
            # timeout parameter not supported in older torch versions; use thread watchdog
            def _download():
                try:
                    return torch.hub.load_state_dict_from_url(
                        url,
                        model_dir=str(cache_dir),
                        progress=True,
                        check_hash=True,
                        timeout=timeout,
                    )
                except TypeError:
                    # Older torch versions don't support timeout parameter
                    return torch.hub.load_state_dict_from_url(
                        url,
                        model_dir=str(cache_dir),
                        progress=True,
                        check_hash=True,
                    )

            state_dict = _run_with_timeout(_download, timeout)
            # Save explicitly to ensure file exists
            torch.save(state_dict, weight_path)
            log_info(f"VGG19 weights downloaded successfully on attempt {attempt}")
            return weight_path
        except URLError as e:
            last_error = e
            log_warning(f"VGG19 download attempt {attempt}/{max_retries} failed: {e}")
            if attempt < max_retries:
                time.sleep(2 ** attempt)  # Exponential backoff
        except TimeoutError as e:
            last_error = e
            log_warning(f"VGG19 download attempt {attempt}/{max_retries} timed out: {e}")
            if attempt < max_retries:
                time.sleep(2 ** attempt)
        except Exception as e:
            last_error = e
            log_warning(f"VGG19 download attempt {attempt}/{max_retries} failed with unexpected error: {e}")
            if attempt < max_retries:
                time.sleep(2 ** attempt)

    raise RuntimeError(
        f"Failed to download VGG19 pretrained weights after {max_retries} attempts "
        f"(required for perceptual loss). Check your internet connection or proxy settings. "
        f"Last error: {last_error}"
    )


def load_vgg19_features(
    layer_ids: list[str] | None = None,
    cache_dir: Path | None = None,
    timeout: int = 60,
) -> torch.nn.Module:
    """Load VGG19 feature extractor from local cache or download.

    Args:
        layer_ids: VGG19 layer names to extract. Defaults to ["relu5_4"].
        cache_dir: Custom cache directory.
        timeout: Download timeout in seconds (enforced by thread watchdog).

    Returns:
        VGG19 feature extractor (nn.Sequential) up to the max requested layer.

    Raises:
        RuntimeError: If weights cannot be loaded from cache or downloaded.
    """
    from torchvision.models import vgg19, VGG19_Weights

    from .losses import _VGG19_LAYER_INDEX

    layer_ids = layer_ids or ["relu5_4"]
    unknown = [name for name in layer_ids if name not in _VGG19_LAYER_INDEX]
    if unknown:
        raise ValueError(
            f"Unknown VGG19 layer name(s): {unknown}. "
            f"Available: {sorted(_VGG19_LAYER_INDEX)}"
        )

    if cache_dir is None:
        cache_dir = get_vgg_cache_dir()

    # Try to load from cache first
    weights_enum = VGG19_Weights.IMAGENET1K_V1
    url = weights_enum.url
    filename = url.split("/")[-1]
    weight_path = cache_dir / filename

    try:
        if weight_path.exists():
            state_dict = torch.load(weight_path, map_location="cpu", weights_only=True)
        else:
            # Download with retries (timeout not supported in older torch); use thread watchdog
            def _download():
                try:
                    return torch.hub.load_state_dict_from_url(
                        url,
                        model_dir=str(cache_dir),
                        progress=True,
                        check_hash=True,
                        timeout=timeout,
                    )
                except TypeError:
                    # Older torch versions don't support timeout parameter
                    return torch.hub.load_state_dict_from_url(
                        url,
                        model_dir=str(cache_dir),
                        progress=True,
                        check_hash=True,
                    )

            state_dict = _run_with_timeout(_download, timeout)
    except TimeoutError as e:
        raise RuntimeError(
            f"VGG19 download timed out after {timeout} seconds. "
            f"Run 'python -m sr_engine.models.vgg_weights' to pre-download, "
            f"or check your internet connection/proxy settings."
        ) from e
    except Exception as e:
        raise RuntimeError(
            f"Failed to load VGG19 weights from cache ({weight_path}) or download. "
            f"Run 'python -m sr_engine.models.vgg_weights' to pre-download, "
            f"or check your internet connection/proxy settings. Error: {e}"
        ) from e

    # The state dict from torchvision has keys like "features.0.weight"
    # but we want to load into vgg19().features which expects keys like "0.weight"
    # Strip the "features." prefix from ALL keys that have it
    features_state_dict = {}
    for k, v in state_dict.items():
        if k.startswith("features."):
            features_state_dict[k[len("features."):]] = v
        # Ignore classifier keys entirely

    vgg = vgg19().features
    vgg.load_state_dict(features_state_dict)
    vgg.eval()

    max_idx = max(_VGG19_LAYER_INDEX[name] for name in layer_ids)
    features = torch.nn.Sequential(*list(vgg.children())[: max_idx + 1]).eval()

    for p in features.parameters():
        p.requires_grad = False

    return features


def log_info(msg: str) -> None:
    """Log info message."""
    import logging
    logging.getLogger(__name__).info(msg)


def log_warning(msg: str) -> None:
    """Log warning message."""
    import logging
    logging.getLogger(__name__).warning(msg)


# CLI entry point for pre-downloading
def main():
    """CLI entry point to download VGG19 weights."""
    import sys
    try:
        path = download_vgg19_weights()
        print(f"VGG19 weights cached at: {path}")
        sys.exit(0)
    except Exception as e:
        print(f"Failed to download VGG19 weights: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()