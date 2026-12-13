"""End-to-end smoke test against a running TraceLens instance.

Usage:
    python scripts/smoke_test.py [base_url]

Default base URL: http://127.0.0.1:8000
The script creates real records in the target database.
"""
import sys

import httpx

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
client = httpx.Client(base_url=BASE, timeout=120)
checks: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    checks.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def main() -> int:
    health = client.get("/api/health")
    check("health endpoint", health.status_code == 200 and health.json()["status"] == "ok", str(health.json().get("database")))

    dataset = client.post("/api/v1/datasets/sample")
    check("load demo dataset", dataset.status_code == 201, f"{dataset.json().get('row_count')} rows")
    if dataset.status_code != 201:
        return 1
    dataset = dataset.json()

    run = client.post(
        "/api/v1/detection/runs",
        json={"dataset_id": dataset["id"], "config": {"threshold": 0.65, "contamination": 0.05, "random_state": 42}},
    )
    check("run detection", run.status_code == 201 and run.json()["flagged_count"] > 0, f"{run.json().get('flagged_count')} findings")
    if run.status_code != 201:
        return 1
    run = run.json()

    findings = client.get("/api/v1/findings", params={"run_id": run["id"], "page_size": 1}).json()
    check("list findings", findings["total"] > 0)
    finding_id = findings["items"][0]["id"]
    finding = client.get(f"/api/v1/findings/{finding_id}")
    body = finding.json()
    check("finding has evidence", finding.status_code == 200 and bool(body.get("explanation")))
    check("finding has recommended steps", bool(body.get("recommended_steps")))

    related = client.get(f"/api/v1/findings/{finding_id}/related")
    check("correlation criteria returned", related.status_code == 200 and "shared" in related.json()["criteria"].lower())

    investigation = client.post(
        "/api/v1/investigations",
        json={"finding_id": finding_id, "title": "Smoke test investigation", "summary": "Verify the case workflow."},
    )
    check("create investigation", investigation.status_code == 201, investigation.text[:80])
    if investigation.status_code != 201:
        return 1
    investigation = investigation.json()

    note = client.post(
        f"/api/v1/investigations/{investigation['id']}/notes",
        json={"author": "smoke.test", "content": "Checked the host log and preserved the evidence."},
    )
    check("add investigation note", note.status_code == 201)

    escalation = client.post(
        f"/api/v1/investigations/{investigation['id']}/escalate",
        json={"priority": "high", "summary": "Smoke test escalation for the review queue."},
    )
    check("escalate investigation", escalation.status_code == 201)
    if escalation.status_code == 201:
        escalation_id = escalation.json()["id"]
        resolved = client.patch(
            f"/api/v1/escalations/{escalation_id}",
            json={"status": "resolved", "resolution": "Smoke test complete. No further action."},
        )
        check("resolve escalation", resolved.status_code == 200 and resolved.json()["status"] == "resolved")

    report = client.get(f"/api/v1/reports/finding/{finding_id}.pdf")
    check("finding PDF", report.status_code == 200 and report.content.startswith(b"%PDF"), f"{len(report.content)} bytes")
    run_report = client.get(f"/api/v1/reports/run/{run['id']}.pdf")
    check("run PDF", run_report.status_code == 200 and run_report.content.startswith(b"%PDF"))
    csv_export = client.get("/api/v1/reports/findings.csv", params={"run_id": run["id"]})
    check("findings CSV", csv_export.status_code == 200 and "id,run_id" in csv_export.text)

    experiment = client.post(
        "/api/v1/experiments",
        json={"dataset_id": dataset["id"], "name": "Smoke evaluation", "config": {"threshold": 0.65}},
    )
    check("run experiment", experiment.status_code == 201, f"IF F1 {experiment.json().get('results', {}).get('isolation_forest', {}).get('f1')}")
    if experiment.status_code == 201:
        exp_pdf = client.get(f"/api/v1/reports/experiment/{experiment.json()['id']}.pdf")
        check("experiment PDF", exp_pdf.status_code == 200 and exp_pdf.content.startswith(b"%PDF"))

    overview = client.get("/api/v1/overview", params={"dataset_id": dataset["id"]}).json()
    check("overview totals", overview["totals"]["records_processed"] == dataset["row_count"], f"{overview['totals']['findings']} findings")

    print("\nSummary: {}/{} checks passed".format(sum(1 for _, ok, _ in checks if ok), len(checks)))
    return 0 if all(ok for _, ok, _ in checks) else 1


if __name__ == "__main__":
    raise SystemExit(main())
