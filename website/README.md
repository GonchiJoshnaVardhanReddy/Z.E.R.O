# Explainable Zero-Day Malware Detection Platform

Modern full-stack cybersecurity analytics dashboard with light glassmorphism UI, real-time telemetry streaming, explainable malware reasoning, and modular data/model architecture.

## UI and experience

- Porto-style analytics layout with soft gradient background, rounded glass panels, floating widgets, and animated charts.
- Persistent dashboard shell:
  - Left sidebar navigation
  - Top global search bar
  - Notification bell and profile dropdown
  - Central workspace with floating high-risk alert overlay
- Design palette:
  - Dark blue
  - Soft purple
  - Cyber teal
  - Alert red
  - Warning orange

## Dashboard pages

1. **Overview**
   - Metric tiles: total samples analyzed, detected malware, unknown threats, zero-day alerts, active sandbox streams
   - Weekly anomaly trend chart
   - Behavior distribution donut chart
   - Suspicious sample cards
   - Live ingestion feed
   - Floating high-risk unknown sample widget

2. **Sample Analysis**
   - Upload sandbox logs
   - Select prior sample
   - Behavioral summary
   - Process execution tree
   - API call sequence chart
   - Registry activity
   - File system changes
   - Network beaconing map
   - Classification panel
   - Anomaly score meter (0–100)

3. **Behavior Timeline**
   - Chronological event stream
   - Process spawn / DLL injection / persistence / credential / C2 indicators
   - Zoom and severity filtering

4. **MITRE ATT&CK Mapping**
   - Technique ID, name, tactic category, confidence score
   - ATT&CK heatmap matrix visualization

5. **Zero-Day Alert Center**
   - Low/medium/high/critical alert filtering
   - Behavior summary, confidence, timeline snapshot, recommended analyst action

6. **Embedding Clusters**
   - 2D embedding projection scatter
   - Malware family clusters + outlier unknown samples
   - Hover metadata inspection

7. **Explainability Engine**
   - Natural-language reasoning panel
   - Confidence meter
   - Top contributing behaviors
   - Attack intent summary

8. **Generalization Report**
   - Precision, recall, F1, cross-family accuracy, unseen-sample detection rate
   - Baseline vs semantic embedding comparison

9. **Dataset Manager**
   - Upload sandbox datasets
   - Ingestion status: queued, processing, embedded, classified

10. **Live Log Stream**
    - Real-time telemetry console
    - Process, registry, file, network, API event filtering
    - Auto-update via SSE without refresh

## API structure

Implemented routes (under `app/api/`):

- `POST /api/upload-log` (also mirrored at `POST /upload-log`)  
  Accept structured sandbox logs and add a sample + ingestion job.
- `GET /api/samples` (`/samples`)
- `GET /api/analysis/{sample_id}` (`/analysis/{sample_id}`)
- `POST /api/predict` (`/predict`)  
  Primary BERT-style behavior classifier endpoint returning:
  - `prediction`
  - `confidence`
  - `anomaly_score`
  - `behaviors`
  - `attack_mapping`
- `GET /api/timeline/{sample_id}` (`/timeline/{sample_id}`)
- `GET /api/attack-map/{sample_id}` (`/attack-map/{sample_id}`)
- `GET /api/explanation/{sample_id}` (`/explanation/{sample_id}`)
- `GET /api/clusters` (`/clusters`)
- `GET /api/alerts` (`/alerts`)
- `GET /api/metrics` (`/metrics`)
- `POST /api/stream-log` (`/stream-log`)
- `GET /api/ws` for SSE stream updates
- `POST /api/retrieve-intel` (`/retrieve-intel`)  
  Retrieve top 5 semantically similar behaviors from threat-intelligence vectors using embedding similarity.
- `POST /api/add-intel-entry` (`/add-intel-entry`)  
  Ingest new threat-intelligence behaviors, auto-generate embeddings, and store for continuous retrieval updates.

## Frontend architecture

- **App Router** pages in `app/dashboard/**`.
- **Reusable shell** in `components/dashboard/`:
  - `dashboard-layout.tsx`
  - `sidebar-nav.tsx`
  - `top-bar.tsx`
  - `floating-alert-widget.tsx`
  - `metric-tile.tsx`
  - `alert-card.tsx`
- **State + data hooks**:
  - `lib/hooks/useMetrics.ts`
  - `lib/hooks/useSamples.ts`
  - `lib/hooks/useWebSocket.ts` (SSE client abstraction)

## Backend architecture

- Next.js route handlers expose REST and stream interfaces.
- In-memory server simulation layer in `lib/server/mock-store.ts` centralizes:
  - sample ingestion
  - anomaly scoring
  - classification assignment
  - alert generation
  - ingestion jobs
  - live telemetry queue

This keeps API handlers thin and makes future DB/ML replacement straightforward.

## Two-level reporting flow

After sample analysis runs, the dashboard now auto-generates:

1. **Level 1: Simple Explanation Report**
   - Malware status: Benign / Known Malware / Unknown Suspicious Behavior
   - Confidence score
   - Severity badge
   - Behavior highlights
   - Short natural-language summary

2. **Level 2: Professional Incident + Digital Forensics Report**
   - Executive summary
   - Behavioral timeline
   - ATT&CK technique table
   - Process tree analysis
   - Network activity summary
   - Persistence and privilege-escalation indicators
   - Anomaly interpretation
   - Threat classification confidence bars
   - Recommended analyst actions
   - Optional PDF export via print-to-PDF action

## Component hierarchy (high-level)

- `app/dashboard/layout.tsx`
  - `DashboardLayout`
    - `SidebarNav`
    - `TopBar`
    - `FloatingAlertWidget`
    - Active page component (`overview`, `sample-analysis`, etc.)

## Data pipeline integration

`POST /api/upload-log` accepts structured sandbox telemetry:

- process activity
- API calls
- file writes
- registry edits
- network connections

The pipeline converts this into behavior sequences, derives anomaly score/classification, updates ingestion status, appends stream events, and potentially emits zero-day alerts.

### RAG-enhanced inference path

The inference flow now includes retrieval augmentation after BERT inference (BERT logic unchanged):

`sandbox logs -> BERT classifier -> embedding generation -> vector similarity retrieval -> threat-intel lookup -> enriched explanation/report output`

`POST /predict` and `POST /api/predict` responses now include `retrieved_intelligence` with:

- similar family
- matched behavior
- matched ATT&CK technique
- similarity score
- confidence boost
- reference source

This retrieval context is injected into:

- incident report threat-intelligence correlation section
- explainability reasoning
- ATT&CK mapping enrichment
- zero-day confidence interpretation

## Real-time stream support

- SSE endpoint: `GET /api/ws`
- Client hook subscribes with `EventSource`
- Live log panel updates automatically
- `POST /api/stream-log` can inject new events and drive UI updates

## Database schema

`scripts/schema.sql` includes:

- sample metadata
- behavior sequences
- analysis results
- timeline events
- ATT&CK mappings
- embeddings with pgvector
- explanations
- alerts
- ingestion jobs
- live stream events
- model evaluations

Includes vector index and overview metrics view for efficient similarity search and dashboard aggregation.

## Modularity for ML plug-in

- Current inference path is mock-backed but isolated.
- Replace `lib/server/mock-store.ts` logic with:
  - model-serving API calls
  - queue workers
  - database persistence
  without changing dashboard page contracts.

## Run locally

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

## MCP ingestion agent (demo endpoint sensor)

The repository includes a lightweight MCP-style telemetry sensor executable source:

- `mcp_sensor.py`
- `config.json`
- sample dataset folder: `mcp_samples/`

### What it does

- Simulates local endpoint malware behavior telemetry.
- Loads sample behavior logs from `mcp_samples/`.
- Rotates signature patterns.
- Sends telemetry to:
  - `POST /api/predict`
  - `POST /predict`
- Pushes enriched sample data to:
  - `POST /api/analysis`
- Emits stream telemetry via:
  - `POST /api/stream-log`
- Creates alerts when anomaly score > 0.7 via:
  - `POST /api/alerts`

### Run the sensor

```bash
python mcp_sensor.py
```

Batch simulation mode:

```bash
python mcp_sensor.py --batch
```

Live streaming mode (every 3 seconds by default):

```bash
python mcp_sensor.py --stream
```

Interactive shortcuts (Windows):

```bash
python mcp_sensor.py --stream --interactive
```

- Press `S` to simulate suspicious sample
- Press `B` to simulate benign sample
- Press `Z` to simulate zero-day behavior
- Press `Q` to quit stream mode

### Build standalone executable (Windows)

Install PyInstaller:

```bash
pip install pyinstaller
```

Build:

```bash
pyinstaller --onefile mcp_sensor.py
```

The executable artifact is produced under `dist/` (rename or copy as `mcp_sensor.exe` for demos).
