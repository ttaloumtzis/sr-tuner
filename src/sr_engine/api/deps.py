import os
from pathlib import Path

from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPBasic, HTTPBasicCredentials

from sr_engine.utils.config import DefaultConfigs
from sr_engine.utils.logging import set_log_file
from sr_engine.workspace import Workspace


_workspace: Workspace | None = None
_configs: DefaultConfigs | None = None

# HTTP Basic Auth — token from SR_API_TOKEN env var (format: "user:token" or just "token")
_security = HTTPBasic(auto_error=False)
_API_TOKEN = os.getenv("SR_API_TOKEN", "").strip()


def _verify_token(credentials: HTTPBasicCredentials | None) -> bool:
    """Verify HTTP Basic credentials against SR_API_TOKEN.

    Supports two formats:
    - SR_API_TOKEN="mysecret"        → username ignored, password must match
    - SR_API_TOKEN="user:mysecret"   → both username and password must match
    """
    if not _API_TOKEN:
        return True  # No token configured — auth disabled

    if credentials is None:
        return False

    if ":" in _API_TOKEN:
        expected_user, expected_pass = _API_TOKEN.split(":", 1)
        return credentials.username == expected_user and credentials.password == expected_pass
    else:
        # Token-only mode: username ignored, password must match token
        return credentials.password == _API_TOKEN


async def require_auth(credentials: HTTPBasicCredentials | None = Security(_security)) -> None:
    """FastAPI dependency that enforces HTTP Basic Auth.

    Raises 401 if SR_API_TOKEN is set and credentials are missing/invalid.
    """
    if _API_TOKEN and not _verify_token(credentials):
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing credentials",
            headers={"WWW-Authenticate": "Basic"},
        )


def init_workspace(path: str) -> Workspace:
    global _workspace, _configs
    _workspace = Workspace(Path(path))
    _configs = DefaultConfigs(workspace=_workspace)
    set_log_file(_workspace.path)
    return _workspace


async def get_workspace() -> Workspace:
    if _workspace is None:
        raise HTTPException(503, "Workspace not initialised — call /api/workspace/init first")
    return _workspace


async def get_configs() -> DefaultConfigs:
    if _configs is None:
        raise HTTPException(503, "Config loader not initialised")
    return _configs


async def resolve_model_config(model_name: str) -> dict:
    cfg = _configs.get_model_config(model_name)
    if not cfg:
        available = list(_configs.models.keys())
        raise HTTPException(404, f"Model '{model_name}' not found. Available: {available}")
    return cfg