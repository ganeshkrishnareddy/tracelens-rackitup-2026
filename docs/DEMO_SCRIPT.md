# TraceLens demonstration script (3 minutes)

Record the **real application**. Do not use fabricated footage. Use a clean browser window, 1440 × 900, with no personal tabs visible.

## Before recording

1. Start the app: `cd backend && uvicorn app.main:app --host 127.0.0.1 --port 8000`.
2. Open `http://127.0.0.1:8000`.
3. Use a fresh database **or** keep the prepared demo records. If you want a clean run, delete the old datasets in Data Lab and load the demo again.
4. Close notifications and other apps. Hide the bookmarks bar.
5. Test the microphone and screen capture. Record at 1080p if possible.

## Timeline and narration

### 0:00–0:20 — Problem and product

**Screen:** landing page hero.

**Narration:**
"Anomaly detectors are good at ranking unusual records. They rarely show an analyst why a record was flagged. TraceLens closes that gap. It turns telemetry into explainable, evidence-backed investigations. I'm demonstrating the real application, not a mock-up."

### 0:20–0:45 — Dataset and quality

**Screen:** click **Launch the demo**, then **Data Lab**.

**Actions:** show the demo dataset, schema, timestamp and numeric features. Open **Data quality**.

**Narration:**
"The demo telemetry is synthetic and labelled as such: 960 events over seven days, with 60 injected anomalies. TraceLens detected the schema automatically: timestamp, four numeric features, categorical context. The quality view shows missing values, duplicates and invalid records before any detection runs."

### 0:45–1:15 — Detection

**Screen:** **Detection**. Keep threshold 0.65, contamination 0.05, seed 42. Click **Run detection**.

**Narration:**
"Detection runs on the server. Isolation Forest scores each record, and a robust z-score baseline gives an interpretable comparison. The threshold decides which scores become findings. The configuration and seed are stored with the run, so it can be reproduced. Here we get 58 findings from 960 records in about 300 milliseconds."

Show the score distribution, severity mix and detector agreement.

### 1:15–1:50 — Evidence

**Screen:** open the highest-score finding.

**Narration:**
"This is the core of TraceLens. The finding is not just a score. It shows the observed value, the dataset median, the robust z-score, the percentile and the direction for each feature. Here, outbound volume is far above the baseline. The explanation states what the data shows and explicitly says this is evidence of deviation, not proof of malicious activity."

Scroll to the source record, related findings and timeline. Point out the correlation criteria.

### 1:50–2:20 — Investigation and escalation

**Screen:** investigation panel.

**Actions:** open an investigation, add a note, escalate. Show the escalation queue and resolve it with a note.

**Narration:**
"The analyst opens a case, records what was checked, and escalates when the incident needs wider review. Every state change is audited. Resolving the escalation requires a resolution note and updates the case and finding together."

### 2:20–2:45 — Experiments and reports

**Screen:** **Experiments**, then **Reports**.

**Narration:**
"Experiments are reproducible. The same detector is evaluated against the supplied labels, and supervised metrics appear only because labels exist. Here, lowering the threshold from 0.9 to 0.65 raises recall from 40 to 96.7 percent, with a clear trade-off. Reports are generated from the persisted records: configuration, evidence, investigation history, methodology and limitations."

Download the finding PDF and show the first page.

### 2:45–3:00 — Differentiation

**Screen:** overview or landing page.

**Narration:**
"TraceLens is different because the evidence stays attached: two detectors, feature-level explanations, a real investigation workflow, reproducible experiments and honest reporting. Don't just detect an anomaly. Understand it."

## Backup plan

- Keep a second dataset file: `sample_data/tracelens-demo-telemetry.csv`.
- If the live deployment is unavailable, run the local build and record that. State clearly that it is the same build.
- If a detection run is slow, cut to the prepared run and explain that the configuration is stored.
- Keep the recording under three minutes. Trim pauses, not content.

## Captions

Add these captions in the video editor or YouTube:

1. "TraceLens — explainable anomaly investigation"
2. "Synthetic demo: 960 events, 60 injected anomalies"
3. "Isolation Forest + robust statistical baseline"
4. "Every finding shows feature-level evidence"
5. "Investigate, note, escalate, resolve — with an audit trail"
6. "Reproducible experiments, honest metrics"
7. "Reports generated from persisted records"
8. "Team Provision · Rack It Up 2026"
