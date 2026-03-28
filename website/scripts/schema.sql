-- Explainable Zero-Day Malware Detection Platform
-- PostgreSQL schema with vector similarity search support (pgvector)

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Core sample metadata
CREATE TABLE IF NOT EXISTS samples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_external_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  hash_sha256 CHAR(64) UNIQUE NOT NULL,
  family TEXT NOT NULL,
  classification TEXT NOT NULL CHECK (
    classification IN ('Benign', 'Known malware', 'Variant malware', 'Unknown suspicious behavior')
  ),
  anomaly_score NUMERIC(5,2) NOT NULL CHECK (anomaly_score >= 0 AND anomaly_score <= 100),
  file_size_bytes BIGINT NOT NULL,
  sandbox_stream_id TEXT NOT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Structured behavioral sequences for pipeline processing
CREATE TABLE IF NOT EXISTS behavior_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL REFERENCES samples(id) ON DELETE CASCADE,
  sequence_type TEXT NOT NULL CHECK (
    sequence_type IN ('process activity', 'api calls', 'file writes', 'registry edits', 'network connections')
  ),
  sequence_payload JSONB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Detailed analysis surface
CREATE TABLE IF NOT EXISTS analysis_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL UNIQUE REFERENCES samples(id) ON DELETE CASCADE,
  behavior_summary TEXT NOT NULL,
  process_tree JSONB NOT NULL,
  api_call_sequence JSONB NOT NULL,
  registry_activity JSONB NOT NULL,
  file_system_changes JSONB NOT NULL,
  network_beaconing JSONB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Timeline events powering interactive chronological view
CREATE TABLE IF NOT EXISTS timeline_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL REFERENCES samples(id) ON DELETE CASCADE,
  event_time TIMESTAMP NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('process events', 'registry changes', 'file writes', 'network calls', 'api calls')
  ),
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- MITRE ATT&CK mappings
CREATE TABLE IF NOT EXISTS attack_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL REFERENCES samples(id) ON DELETE CASCADE,
  technique_id TEXT NOT NULL,
  technique_name TEXT NOT NULL,
  tactic_category TEXT NOT NULL,
  confidence_score NUMERIC(5,2) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RAG threat intelligence vector knowledge base
CREATE TABLE IF NOT EXISTS threat_intelligence_vectors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  behavior_summary TEXT NOT NULL,
  malware_family TEXT NOT NULL,
  attack_technique TEXT NOT NULL,
  reference_source TEXT NOT NULL,
  embedding VECTOR(384) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Embedding vectors + 2D projection for cluster visualizer
CREATE TABLE IF NOT EXISTS embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL UNIQUE REFERENCES samples(id) ON DELETE CASCADE,
  vector VECTOR(384) NOT NULL,
  projection_x DOUBLE PRECISION NOT NULL,
  projection_y DOUBLE PRECISION NOT NULL,
  cluster_label TEXT NOT NULL,
  is_outlier BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Explainability outputs
CREATE TABLE IF NOT EXISTS explanations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL UNIQUE REFERENCES samples(id) ON DELETE CASCADE,
  reasoning TEXT NOT NULL,
  confidence_score NUMERIC(5,2) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  top_behaviors JSONB NOT NULL,
  attack_intent_summary TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Zero-day alert center data
CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID REFERENCES samples(id) ON DELETE SET NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  behavior_summary TEXT NOT NULL,
  confidence_score NUMERIC(5,2) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  timeline_snapshot TEXT NOT NULL,
  recommended_action TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Dataset manager ingestion pipeline
CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'embedded', 'classified', 'failed')),
  item_count INTEGER NOT NULL,
  progress_percent INTEGER NOT NULL CHECK (progress_percent >= 0 AND progress_percent <= 100),
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Live stream telemetry
CREATE TABLE IF NOT EXISTS live_stream_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID REFERENCES samples(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (
    category IN ('process events', 'registry changes', 'file writes', 'network calls', 'api calls')
  ),
  message TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('low', 'medium', 'high', 'critical')),
  event_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Model evaluation / generalization report
CREATE TABLE IF NOT EXISTS model_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_name TEXT NOT NULL,
  precision NUMERIC(5,4) NOT NULL,
  recall NUMERIC(5,4) NOT NULL,
  f1_score NUMERIC(5,4) NOT NULL,
  cross_family_detection_accuracy NUMERIC(5,4) NOT NULL,
  unseen_sample_detection_rate NUMERIC(5,4) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_samples_uploaded_at ON samples(uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_samples_classification ON samples(classification);
CREATE INDEX IF NOT EXISTS idx_samples_anomaly_score ON samples(anomaly_score DESC);
CREATE INDEX IF NOT EXISTS idx_timeline_events_sample_time ON timeline_events(sample_id, event_time DESC);
CREATE INDEX IF NOT EXISTS idx_attack_mappings_sample ON attack_mappings(sample_id);
CREATE INDEX IF NOT EXISTS idx_threat_intel_family ON threat_intelligence_vectors(malware_family);
CREATE INDEX IF NOT EXISTS idx_alerts_severity_time ON alerts(severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_status_time ON ingestion_jobs(status, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_stream_events_time ON live_stream_events(event_time DESC);

-- Vector similarity index (cosine distance)
CREATE INDEX IF NOT EXISTS idx_embeddings_vector_cosine
ON embeddings
USING ivfflat (vector vector_cosine_ops)
WITH (lists = 100);

CREATE INDEX IF NOT EXISTS idx_threat_intel_vector_cosine
ON threat_intelligence_vectors
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Convenience view for overview metrics
CREATE OR REPLACE VIEW overview_metrics AS
SELECT
  COUNT(*) AS total_samples_analyzed,
  COUNT(*) FILTER (WHERE classification IN ('Known malware', 'Variant malware')) AS detected_malware,
  COUNT(*) FILTER (WHERE classification = 'Unknown suspicious behavior') AS unknown_threats,
  AVG(anomaly_score)::NUMERIC(5,2) AS avg_anomaly_score
FROM samples;
