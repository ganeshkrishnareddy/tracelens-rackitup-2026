"""Backend API tests for the core TraceLens workflows."""

CSV_HEADER = "timestamp,host,user,source_ip,event_type,bytes_out,cpu_pct,login_attempts,duration_ms,label\n"


def upload_csv(client, content: str, name: str = "telemetry.csv"):
    return client.post(
        "/api/v1/datasets/upload",
        files={"file": (name, content.encode("utf-8"), "text/csv")},
    )


def make_csv(rows: int = 40):
    lines = [CSV_HEADER]
    for i in range(rows):
        anomaly = i == 7
        lines.append(
            f"2026-12-01T10:{i:02d}:00Z,host-{i % 3},user-{i % 4},10.0.0.{i % 5},"
            f"network_flow,{9000000 if anomaly else 120000},"
            f"{99 if anomaly else 21},{1},1200,{'anomaly' if anomaly else 'normal'}\n"
        )
    return "".join(lines)


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"


def test_versioned_health(client):
    assert client.get("/api/v1/health").status_code == 200


def test_system_config_exposes_no_secrets(client):
    response = client.get("/api/v1/system")
    assert response.status_code == 200
    body = response.json()
    assert body["limits"]["max_rows"] > 0
    text = response.text.lower()
    assert "password" not in text
    assert "secret" not in text


def test_sample_dataset_schema_and_quality(client, sample_dataset):
    assert sample_dataset["source"] == "sample"
    assert sample_dataset["row_count"] > 100
    assert "bytes_out" in sample_dataset["numeric_features"]
    assert sample_dataset["timestamp_field"] == "timestamp"
    assert sample_dataset["quality"]["quality_score"] > 80
    assert sample_dataset["label_field"] == "label"


def test_upload_valid_csv(client):
    response = upload_csv(client, make_csv())
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["row_count"] == 40
    assert body["source"] == "upload"
    assert "bytes_out" in body["numeric_features"]
    assert body["timestamp_field"] == "timestamp"
    assert body["label_field"] == "label"


def test_reject_wrong_extension(client):
    response = client.post(
        "/api/v1/datasets/upload",
        files={"file": ("data.exe", b"a,b\n1,2\n", "application/octet-stream")},
    )
    assert response.status_code == 415


def test_reject_empty_file(client):
    response = upload_csv(client, "")
    assert response.status_code == 422


def test_reject_header_only(client):
    response = upload_csv(client, CSV_HEADER)
    assert response.status_code == 422


def test_reject_binary_file(client):
    response = upload_csv(client, "\x00\x01\x02bad")
    assert response.status_code == 422


def test_reject_duplicate_headers(client):
    response = upload_csv(client, "a,a\n1,2\n")
    assert response.status_code == 422


def test_missing_values_and_duplicates_are_reported(client):
    lines = ["host,a,b"]
    for i in range(12):
        lines.append(f"h{i},{i},{i}")
    lines += ["dupe,1,", "dupe,1,", "bad,x,3"]
    response = upload_csv(client, "\n".join(lines) + "\n")
    assert response.status_code == 201, response.text
    quality = response.json()["quality"]
    assert quality["duplicate_rows"] == 1
    assert quality["missing_cells"] == 2
    assert quality["invalid_numeric_cells"] == 1
    assert any("duplicate" in warning.lower() for warning in quality["warnings"])


def test_delete_dataset(client, sample_dataset):
    response = client.delete(f"/api/v1/datasets/{sample_dataset['id']}")
    assert response.status_code == 204
    assert client.get(f"/api/v1/datasets/{sample_dataset['id']}").status_code == 404
    assert client.get("/api/v1/datasets").json()["total"] == 0


def test_missing_dataset_returns_404(client):
    assert client.get("/api/v1/datasets/does-not-exist").status_code == 404
    assert client.post("/api/v1/detection/runs", json={"dataset_id": "nope"}).status_code == 404


def test_detection_run_creates_explainable_findings(client, detection_run):
    assert detection_run["status"] == "completed"
    assert detection_run["records_scored"] > 0
    assert detection_run["flagged_count"] > 0
    summary = detection_run["summary"]
    assert summary["isolation_forest_flagged"] == detection_run["flagged_count"]
    assert summary["statistical_baseline_flagged"] >= 0
    assert summary["score_type"].startswith("relative")
    assert summary["features"]


def test_finding_detail_contains_evidence(client, finding):
    response = client.get(f"/api/v1/findings/{finding['id']}")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["severity"] in {"critical", "high", "medium", "low"}
    assert 0 <= body["score"] <= 1
    assert body["explanation"], "Every finding must include feature evidence"
    evidence = body["explanation"][0]
    assert {"feature", "value", "baseline_median", "robust_z", "direction"} <= set(evidence)
    assert body["record"]
    assert body["dataset"]["id"] == finding["dataset_id"]
    assert body["run"]["config"]["threshold"] == 0.65


def test_threshold_changes_result(client, sample_dataset):
    low = client.post(
        "/api/v1/detection/runs",
        json={"dataset_id": sample_dataset["id"], "config": {"threshold": 0.2, "contamination": 0.05}},
    )
    high = client.post(
        "/api/v1/detection/runs",
        json={"dataset_id": sample_dataset["id"], "config": {"threshold": 0.95, "contamination": 0.05}},
    )
    assert low.status_code == 201 and high.status_code == 201, (low.text, high.text)
    assert low.json()["flagged_count"] > high.json()["flagged_count"]
    assert low.json()["config"]["threshold"] == 0.2


def test_detection_requires_numeric_features(client):
    content = "event,actor,note\na,b,c\nd,e,f\n" + "\n".join(f"x{i},y{i},z{i}" for i in range(12)) + "\n"
    dataset = upload_csv(client, content).json()
    response = client.post("/api/v1/detection/runs", json={"dataset_id": dataset["id"]})
    assert response.status_code == 422
    assert "numeric" in response.json()["detail"].lower()


def test_findings_pagination_and_filters(client, detection_run):
    response = client.get("/api/v1/findings", params={"run_id": detection_run["id"], "page_size": 2})
    assert response.status_code == 200
    body = response.json()
    assert len(body["items"]) <= 2
    assert body["total"] >= len(body["items"])
    severity = body["items"][0]["severity"]
    filtered = client.get("/api/v1/findings", params={"run_id": detection_run["id"], "severity": severity}).json()
    assert all(item["severity"] == severity for item in filtered["items"])


def test_overview_metrics_match_records(client, sample_dataset, detection_run):
    response = client.get("/api/v1/overview")
    assert response.status_code == 200
    body = response.json()
    assert body["totals"]["datasets"] == 1
    assert body["totals"]["records_processed"] == sample_dataset["row_count"]
    assert body["totals"]["findings"] == detection_run["flagged_count"]
    assert sum(item["count"] for item in body["severity_distribution"]) == detection_run["flagged_count"]


def test_related_findings_explains_criteria(client, finding):
    response = client.get(f"/api/v1/findings/{finding['id']}/related")
    assert response.status_code == 200
    body = response.json()
    assert "shared" in body["criteria"].lower()
    assert "does not prove" in body["criteria"].lower()
    assert "label" not in body["fields"], "ground-truth label must never drive correlation"


def test_timeline_is_ordered(client, finding):
    response = client.get(f"/api/v1/findings/{finding['id']}/timeline")
    assert response.status_code == 200
    times = [event["time"] for event in response.json()["events"]]
    assert times == sorted(times)


def test_report_pdf_and_csv(client, finding, detection_run):
    pdf = client.get(f"/api/v1/reports/finding/{finding['id']}.pdf")
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")
    run_pdf = client.get(f"/api/v1/reports/run/{detection_run['id']}.pdf")
    assert run_pdf.status_code == 200 and run_pdf.content.startswith(b"%PDF")
    csv = client.get("/api/v1/reports/findings.csv", params={"run_id": detection_run["id"]})
    assert csv.status_code == 200
    assert "id,run_id" in csv.text
    rows = client.get("/api/v1/reports/records.csv", params={"dataset_id": finding["dataset_id"]})
    assert rows.status_code == 200
    assert "timestamp" in rows.text.splitlines()[0]


def test_formula_injection_is_neutralised(client):
    content = "host,value\n=cmd|calc,h1\n@SUM(1),h2\n-normal,h3\n"
    dataset = upload_csv(client, content).json()
    export = client.get(f"/api/v1/datasets/{dataset['id']}/export.csv")
    assert export.status_code == 200
    body = export.text
    assert "\"'=cmd|calc\"" in body
    assert "\"'@SUM(1)\"" in body
    assert "\"'-normal\"" in body


def test_experiment_metrics_are_computed(client, sample_dataset):
    response = client.post(
        "/api/v1/experiments",
        json={"dataset_id": sample_dataset["id"], "name": "Baseline evaluation", "config": {"threshold": 0.65}},
    )
    assert response.status_code == 201, response.text
    results = response.json()["results"]
    for method in ("isolation_forest", "statistical_baseline"):
        metrics = results[method]
        assert 0 <= metrics["precision"] <= 1
        assert 0 <= metrics["recall"] <= 1
        assert 0 <= metrics["f1"] <= 1
        assert sum(metrics["confusion_matrix"].values()) == results["labelled_records"]
    assert results["anomaly_records"] > 0
    assert "unsupervised" in results["method_note"].lower()


def test_experiment_requires_labels(client):
    content = make_csv().replace("label\n", "tag\n")
    dataset = upload_csv(client, content).json()
    dataset["label_field"] = None
    response = client.post("/api/v1/experiments", json={"dataset_id": dataset["id"]})
    assert response.status_code == 422


def test_investigation_lifecycle(client, finding):
    created = client.post(
        "/api/v1/investigations",
        json={"finding_id": finding["id"], "title": "Investigate outbound transfer", "summary": "Review host activity."},
    )
    assert created.status_code == 201, created.text
    investigation = created.json()
    assert investigation["status"] == "open"
    assert investigation["finding"]["status"] == "investigating"

    duplicate = client.post("/api/v1/investigations", json={"finding_id": finding["id"], "title": "Second attempt"})
    assert duplicate.status_code == 409

    note = client.post(
        f"/api/v1/investigations/{investigation['id']}/notes",
        json={"author": "a.analyst", "content": "Checked the firewall log. The destination is not approved."},
    )
    assert note.status_code == 201

    no_resolution = client.patch(
        f"/api/v1/investigations/{investigation['id']}",
        json={"status": "resolved"},
    )
    assert no_resolution.status_code == 422

    escalated = client.post(
        f"/api/v1/investigations/{investigation['id']}/escalate",
        json={"priority": "critical", "summary": "Possible data exfiltration. Needs incident response."},
    )
    assert escalated.status_code == 201, escalated.text
    escalation = escalated.json()
    assert escalation["status"] == "open"

    detail = client.get(f"/api/v1/investigations/{investigation['id']}").json()
    assert detail["status"] == "escalated"
    assert detail["finding"]["status"] == "escalated"
    assert len(detail["notes"]) == 1
    assert len(detail["escalations"]) == 1

    resolved = client.patch(
        f"/api/v1/escalations/{escalation['id']}",
        json={"status": "resolved", "resolution": "Confirmed authorised backup. No further action."},
    )
    assert resolved.status_code == 200, resolved.text
    assert resolved.json()["status"] == "resolved"

    refreshed = client.get(f"/api/v1/findings/{finding['id']}").json()
    assert refreshed["status"] == "resolved"


def test_escalation_requires_resolution(client, finding):
    inv = client.post(
        "/api/v1/investigations",
        json={"finding_id": finding["id"], "title": "Escalation test"},
    ).json()
    esc = client.post(
        f"/api/v1/investigations/{inv['id']}/escalate",
        json={"priority": "high", "summary": "Needs review by the incident response team."},
    ).json()
    response = client.patch(f"/api/v1/escalations/{esc['id']}", json={"status": "resolved"})
    assert response.status_code == 422


def test_investigation_report_pdf(client, finding):
    inv = client.post(
        "/api/v1/investigations",
        json={"finding_id": finding["id"], "title": "Report test"},
    ).json()
    client.post(
        f"/api/v1/investigations/{inv['id']}/notes",
        json={"content": "Evidence reviewed for the report."},
    )
    response = client.get(f"/api/v1/reports/investigation/{inv['id']}.pdf")
    assert response.status_code == 200
    assert response.content.startswith(b"%PDF")
    assert len(response.content) > 2000


def test_audit_feed_records_actions(client, finding):
    client.post("/api/v1/investigations", json={"finding_id": finding["id"], "title": "Audit test"})
    response = client.get("/api/v1/audit")
    assert response.status_code == 200
    actions = [item["action"] for item in response.json()["items"]]
    assert "created" in actions


def test_openapi_documents_key_routes(client):
    response = client.get("/api/openapi.json")
    assert response.status_code == 200
    paths = response.json()["paths"]
    for path in ("/api/v1/datasets/sample", "/api/v1/detection/runs", "/api/v1/reports/findings.csv", "/api/v1/experiments"):
        assert path in paths
