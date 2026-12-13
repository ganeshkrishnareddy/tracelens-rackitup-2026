import os
from pathlib import Path

os.environ["TRACELENS_DATABASE_URL"] = "sqlite:///./test_tracelens.db"
os.environ["TRACELENS_ENV"] = "test"
os.environ["TRACELENS_RATE_LIMIT_PER_MINUTE"] = "100000"
os.environ["TRACELENS_MAX_UPLOAD_MB"] = "2"

import pytest
from fastapi.testclient import TestClient

from app.db import Base, engine
from app.main import app

TEST_DB = Path(__file__).resolve().parent.parent / "test_tracelens.db"


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def sample_dataset(client):
    response = client.post("/api/v1/datasets/sample")
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture()
def detection_run(client, sample_dataset):
    response = client.post(
        "/api/v1/detection/runs",
        json={"dataset_id": sample_dataset["id"], "config": {"threshold": 0.65, "contamination": 0.05}},
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture()
def finding(client, detection_run):
    response = client.get(
        "/api/v1/findings",
        params={"run_id": detection_run["id"], "page_size": 1},
    )
    assert response.status_code == 200, response.text
    items = response.json()["items"]
    assert items, "Detection should create at least one finding on the sample dataset"
    return items[0]
