"""Integration tests for FastAPI routes using TestClient."""

import json
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from sr_engine.api.app import app
from sr_engine.workspace import Workspace


@pytest.fixture
def client():
    """Create a test client for the FastAPI app."""
    return TestClient(app)


@pytest.fixture
def temp_workspace():
    """Create a temporary workspace for testing."""
    with tempfile.TemporaryDirectory() as tmpdir:
        ws_path = Path(tmpdir) / "test_ws"
        ws = Workspace(ws_path)
        ws.init()
        yield ws


@pytest.fixture
def initialized_client(client, temp_workspace):
    """Initialize the workspace via API and return client."""
    response = client.post("/api/workspace/init", json={"path": str(temp_workspace.path)})
    assert response.status_code == 200
    return client


class TestWorkspaceRoutes:
    """Tests for workspace API endpoints."""

    def test_workspace_init(self, client, temp_workspace):
        """Test workspace initialization via API."""
        response = client.post("/api/workspace/init", json={"path": str(temp_workspace.path)})
        assert response.status_code == 200
        data = response.json()
        assert data["path"] == str(temp_workspace.path)
        assert data["exists"] is True

    def test_workspace_info(self, initialized_client, temp_workspace):
        """Test workspace info endpoint."""
        response = initialized_client.get("/api/workspace")
        assert response.status_code == 200
        data = response.json()
        assert data["path"] == str(temp_workspace.path)
        assert data["exists"] is True
        assert "models" in data

    def test_workspace_check(self, initialized_client, temp_workspace):
        """Test workspace health check."""
        response = initialized_client.get("/api/workspace/check")
        assert response.status_code == 200
        data = response.json()
        # The workspace check endpoint returns healthy boolean and issues list
        assert "healthy" in data
        assert "issues" in data
        assert data["healthy"] is True
        assert data["issues"] == []


class TestModelRoutes:
    """Tests for model API endpoints."""

    def test_list_models(self, initialized_client):
        """Test listing available model architectures."""
        response = initialized_client.get("/api/models")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        model_names = {m["name"] for m in data}
        assert "rrdb_esrgan" in model_names
        assert "swinir" in model_names

    def test_list_instances_empty(self, initialized_client):
        """Test listing instances when none exist."""
        response = initialized_client.get("/api/models/instances")
        assert response.status_code == 200
        data = response.json()
        assert data == []

    def test_create_instance(self, initialized_client):
        """Test creating a model instance."""
        response = initialized_client.post(
            "/api/models/instances",
            json={
                "name": "test_instance",
                "architecture": "rrdb_esrgan",
                "config": {"scale": 4, "num_block": 23}
            }
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "test_instance"
        assert data["architecture"] == "rrdb_esrgan"
        assert data["scale"] == 4

    def test_create_duplicate_instance_fails(self, initialized_client):
        """Test that creating duplicate instance returns 409."""
        initialized_client.post(
            "/api/models/instances",
            json={"name": "dup_test", "architecture": "rrdb_esrgan", "config": {}}
        )
        response = initialized_client.post(
            "/api/models/instances",
            json={"name": "dup_test", "architecture": "rrdb_esrgan", "config": {}}
        )
        assert response.status_code == 409

    def test_instance_info(self, initialized_client):
        """Test getting instance info."""
        initialized_client.post(
            "/api/models/instances",
            json={"name": "info_test", "architecture": "swinir", "config": {"scale": 2}}
        )
        response = initialized_client.get("/api/models/instances/info_test")
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "info_test"
        assert data["architecture"] == "swinir"
        assert data["scale"] == 2

    def test_instance_versions_empty(self, initialized_client):
        """Test listing versions for new instance."""
        initialized_client.post(
            "/api/models/instances",
            json={"name": "ver_test", "architecture": "rrdb_esrgan", "config": {}}
        )
        response = initialized_client.get("/api/models/instances/ver_test/versions")
        assert response.status_code == 200
        data = response.json()
        assert data == []


class TestDatasetRoutes:
    """Tests for dataset API endpoints."""

    def test_inspect_dataset(self, initialized_client, temp_workspace):
        """Test dataset inspection."""
        # Create a minimal valid dataset structure
        ds_path = temp_workspace.path / "datasets" / "test_ds"
        (ds_path / "HR").mkdir(parents=True)
        (ds_path / "LR").mkdir(parents=True)
        
        import cv2
        import numpy as np
        cv2.imwrite(str(ds_path / "HR" / "img1.png"), np.ones((64, 64, 3), dtype=np.uint8) * 200)
        cv2.imwrite(str(ds_path / "LR" / "img1.png"), np.ones((16, 16, 3), dtype=np.uint8) * 200)

        response = initialized_client.post("/api/datasets/inspect", json={"path": str(ds_path)})
        assert response.status_code == 200
        data = response.json()
        assert data["hr_count"] == 1
        assert data["lr_count"] == 1
        assert data["pair_count"] == 1
        assert data["scale_ratio"] == pytest.approx(4.0)

    def test_inspect_nonexistent_fails(self, initialized_client):
        """Test inspect fails for non-existent path."""
        response = initialized_client.post("/api/datasets/inspect", json={"path": "/nonexistent"})
        assert response.status_code == 400

    def test_list_datasets_empty(self, initialized_client):
        """Test listing datasets when empty."""
        response = initialized_client.get("/api/datasets")
        assert response.status_code == 200
        data = response.json()
        assert data == []

    def test_delete_dataset(self, initialized_client, temp_workspace):
        """Test dataset deletion."""
        ds_path = temp_workspace.path / "datasets" / "to_delete"
        (ds_path / "HR").mkdir(parents=True)
        (ds_path / "LR").mkdir(parents=True)
        import cv2
        import numpy as np
        cv2.imwrite(str(ds_path / "HR" / "a.png"), np.ones((64, 64, 3), dtype=np.uint8))
        cv2.imwrite(str(ds_path / "LR" / "a.png"), np.ones((16, 16, 3), dtype=np.uint8))

        # Need manifest for deletion to work
        import json
        (ds_path / "manifest.json").write_text(json.dumps({
            "config": {"scale": 4},
            "pairs": [{"hr": "HR/a.png", "lr": "LR/a.png"}]
        }))

        response = initialized_client.delete("/api/datasets/to_delete")
        assert response.status_code == 200
        assert response.json()["deleted"] == "to_delete"

    def test_delete_nonexistent_fails(self, initialized_client):
        """Test deleting non-existent dataset fails."""
        response = initialized_client.delete("/api/datasets/nonexistent")
        assert response.status_code == 404


class TestJobRoutes:
    """Tests for job management API endpoints."""

    def test_list_jobs_empty(self, initialized_client):
        """Test listing jobs when none exist."""
        response = initialized_client.get("/api/jobs")
        assert response.status_code == 200
        data = response.json()
        assert data == []

    def test_job_status_not_found(self, initialized_client):
        """Test getting status of non-existent job."""
        response = initialized_client.get("/api/jobs/nonexistent_job")
        assert response.status_code == 404


class TestEnvRoutes:
    """Tests for environment API endpoints."""

    def test_env_check(self, initialized_client):
        """Test environment check endpoint."""
        response = initialized_client.get("/api/env")
        assert response.status_code == 200
        data = response.json()
        assert "torch_version" in data
        assert "device" in data
        assert "cuda_available" in data
        assert "rocm" in data
        assert "bf16_supported" in data
        assert "flash_attn" in data


class TestRunsRoutes:
    """Tests for runs API endpoints."""

    def test_list_runs_empty(self, initialized_client):
        """Test listing runs when none exist."""
        response = initialized_client.get("/api/runs")
        assert response.status_code == 200
        data = response.json()
        assert data == []


class TestTrainingRoutes:
    """Tests for training API endpoints."""

    def test_validate_dataset_endpoint(self, initialized_client, temp_workspace):
        """Test dataset validation via API."""
        ds_path = temp_workspace.path / "datasets" / "valid_ds"
        (ds_path / "HR").mkdir(parents=True)
        (ds_path / "LR").mkdir(parents=True)
        
        import cv2
        import numpy as np
        cv2.imwrite(str(ds_path / "HR" / "img1.png"), np.ones((64, 64, 3), dtype=np.uint8) * 200)
        cv2.imwrite(str(ds_path / "LR" / "img1.png"), np.ones((16, 16, 3), dtype=np.uint8) * 200)

        import json
        (ds_path / "manifest.json").write_text(json.dumps({
            "config": {"scale": 4},
            "pairs": [{"hr": "HR/img1.png", "lr": "LR/img1.png"}]
        }))

        response = initialized_client.post("/api/train/validate-dataset", json={
            "dataset": "valid_ds",
            "model_name": "rrdb_esrgan",
            "instance": "dummy"  # Required by TrainParams schema
        })
        assert response.status_code == 200
        data = response.json()
        assert data["valid"] is True
        assert data["problems"] == []

    def test_estimate_vram(self, initialized_client):
        """Test VRAM estimation endpoint."""
        response = initialized_client.post("/api/train/estimate-vram", json={
            "model_name": "rrdb_esrgan",
            "batch_size": 1,
            "patch_size": 64,
            "dtype": "float32",
            "scale": 4,
            "gradient_checkpointing": "auto"
        })
        assert response.status_code == 200
        data = response.json()
        # On systems without CUDA, returns error; on systems with CUDA, returns vram_mb
        if "vram_mb" in data:
            assert isinstance(data["vram_mb"], (int, float))
        else:
            assert "error" in data
            assert "CUDA" in data["error"] or "cuda" in data["error"].lower()


class TestHealthRoutes:
    """Tests for dataset health API endpoints."""

    def test_health_check_async(self, initialized_client, temp_workspace):
        """Test async health check."""
        ds_path = temp_workspace.path / "datasets" / "health_ds"
        (ds_path / "HR").mkdir(parents=True)
        (ds_path / "LR").mkdir(parents=True)
        
        import cv2
        import numpy as np
        cv2.imwrite(str(ds_path / "HR" / "a.png"), np.ones((64, 64, 3), dtype=np.uint8) * 200)
        cv2.imwrite(str(ds_path / "LR" / "a.png"), np.ones((16, 16, 3), dtype=np.uint8) * 200)

        response = initialized_client.post("/api/datasets/health", json={"path": str(ds_path)})
        assert response.status_code == 200
        data = response.json()
        assert "job_id" in data
        assert data["status"] == "accepted"
        
        # Wait for job to complete to avoid teardown issues
        job_id = data["job_id"]
        for _ in range(30):  # Wait up to 30 seconds
            import time
            time.sleep(1)
            status_resp = initialized_client.get(f"/api/jobs/{job_id}")
            if status_resp.status_code == 200:
                status_data = status_resp.json()
                if status_data["status"] in ("completed", "failed"):
                    break


class TestContainmentSecurity:
    """Tests for path containment security."""

    def test_dataset_outside_workspace_rejected(self, initialized_client, tmp_path):
        """Test that paths outside workspace are rejected."""
        outside_dir = tmp_path / "outside"
        outside_dir.mkdir()
        (outside_dir / "HR").mkdir()
        (outside_dir / "LR").mkdir()
        
        import cv2
        import numpy as np
        cv2.imwrite(str(outside_dir / "HR" / "a.png"), np.ones((64, 64, 3), dtype=np.uint8))
        cv2.imwrite(str(outside_dir / "LR" / "a.png"), np.ones((16, 16, 3), dtype=np.uint8))

        response = initialized_client.post("/api/datasets/validate", json={
            "path": str(outside_dir)
        })
        assert response.status_code == 403

    def test_dataset_serve_image_outside_rejected(self, initialized_client, tmp_path):
        """Test that serving images from outside workspace is rejected."""
        outside_dir = tmp_path / "outside_ds"
        outside_dir.mkdir()
        (outside_dir / "HR").mkdir()
        (outside_dir / "LR").mkdir()
        
        import cv2
        import numpy as np
        cv2.imwrite(str(outside_dir / "HR" / "a.png"), np.ones((64, 64, 3), dtype=np.uint8))

        import json
        (outside_dir / "manifest.json").write_text(json.dumps({
            "config": {"scale": 4},
            "pairs": [{"hr": "HR/a.png", "lr": "LR/a.png"}]
        }))

        # Try to access via API - should fail containment check
        response = initialized_client.get(
            f"/api/datasets/{outside_dir.name}/image?kind=hr&index=0"
        )
        assert response.status_code == 404  # Not found because not in workspace


class TestImageOrderingHeader:
    """Test that image serving returns correct ordering header."""

    def test_manifest_ordering_header(self, initialized_client, temp_workspace):
        """Test that manifest-based datasets return manifest ordering header."""
        ds_path = temp_workspace.path / "datasets" / "ordered_ds"
        (ds_path / "HR").mkdir(parents=True)
        (ds_path / "LR").mkdir(parents=True)
        
        import cv2
        import numpy as np
        cv2.imwrite(str(ds_path / "HR" / "img1.png"), np.ones((64, 64, 3), dtype=np.uint8) * 200)
        cv2.imwrite(str(ds_path / "LR" / "img1.png"), np.ones((16, 16, 3), dtype=np.uint8) * 200)

        import json
        (ds_path / "manifest.json").write_text(json.dumps({
            "config": {"scale": 4},
            "pairs": [{"hr": "HR/img1.png", "lr": "LR/img1.png"}]
        }))

        response = initialized_client.get("/api/datasets/ordered_ds/image?kind=hr&index=0")
        assert response.status_code == 200
        assert response.headers.get("X-Image-Ordering") == "manifest"

    def test_natural_sort_ordering_header(self, initialized_client, temp_workspace):
        """Test that merged datasets (empty pairs) return natural-sort header."""
        ds_path = temp_workspace.path / "datasets" / "natural_ds"
        (ds_path / "HR").mkdir(parents=True)
        (ds_path / "LR").mkdir(parents=True)
        
        import cv2
        import numpy as np
        cv2.imwrite(str(ds_path / "HR" / "img1.png"), np.ones((64, 64, 3), dtype=np.uint8) * 200)
        cv2.imwrite(str(ds_path / "LR" / "img1.png"), np.ones((16, 16, 3), dtype=np.uint8) * 200)

        import json
        # Empty pairs list triggers natural-sort fallback
        (ds_path / "manifest.json").write_text(json.dumps({
            "config": {"scale": 4},
            "pairs": []
        }))

        response = initialized_client.get("/api/datasets/natural_ds/image?kind=hr&index=0")
        assert response.status_code == 200
        assert response.headers.get("X-Image-Ordering") == "natural-sort"