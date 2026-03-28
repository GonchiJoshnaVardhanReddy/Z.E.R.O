export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';
export type ClassificationLabel =
  | 'Benign'
  | 'Known malware'
  | 'Variant malware'
  | 'Unknown suspicious behavior';
export type IngestionStatus =
  | 'queued'
  | 'processing'
  | 'embedded'
  | 'classified'
  | 'failed';
export type TelemetryCategory =
  | 'process events'
  | 'registry changes'
  | 'file writes'
  | 'network calls'
  | 'api calls';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  pagination?: {
    limit: number;
    offset: number;
    total: number;
  };
}

export interface Sample {
  id: string;
  name: string;
  hash: string;
  family: string;
  classification: ClassificationLabel;
  anomalyScore: number;
  fileSize: number;
  uploadedAt: string;
  sandboxStreamId: string;
}

export interface ProcessTreeNode {
  id: string;
  process: string;
  pid: number;
  parentPid?: number;
  risk: SeverityLevel;
  children?: ProcessTreeNode[];
}

export interface ApiCallSequencePoint {
  step: number;
  call: string;
  risk: SeverityLevel;
  score: number;
}

export interface RegistryActivity {
  key: string;
  operation: 'set' | 'delete';
  value: string;
  risk: SeverityLevel;
}

export interface FileSystemChange {
  path: string;
  operation: 'write' | 'modify' | 'delete';
  risk: SeverityLevel;
}

export interface NetworkBeacon {
  destination: string;
  protocol: string;
  bytes: number;
  risk: SeverityLevel;
}

export interface SampleAnalysis {
  sampleId: string;
  behaviorSummary: string;
  processTree: ProcessTreeNode[];
  apiCallSequence: ApiCallSequencePoint[];
  registryActivity: RegistryActivity[];
  fileSystemChanges: FileSystemChange[];
  networkBeaconing: NetworkBeacon[];
  anomalyScore: number;
  classification: ClassificationLabel;
  predictionLabel?: PredictResponse['prediction'];
  predictionConfidence?: number;
  detectedBehaviors?: string[];
  attackMapping?: string[];
  simpleReport?: SimpleExplanationReport;
  incidentReport?: ProfessionalIncidentReport;
}

export interface PredictRequestPayload {
  sample_id?: string;
  filename?: string;
  process_activity?: string[];
  api_calls?: string[];
  file_writes?: string[];
  registry_edits?: string[];
  network_connections?: string[];
  execution_log?: string[];
}

export interface PredictResponse {
  prediction: 'benign' | 'known malware' | 'unknown malware';
  confidence: number;
  anomaly_score: number;
  behaviors: string[];
  attack_mapping: string[];
  retrieved_intelligence?: RetrievedIntelligenceMatch[];
}

export type DetectionStatus = 'Benign' | 'Known Malware' | 'Unknown Suspicious Behavior';

export interface SimpleExplanationReport {
  malwareStatus: DetectionStatus;
  confidenceScore: number;
  anomalyScore: number;
  summary: string;
  behaviorHighlights: string[];
  severity: SeverityLevel;
}

export interface ReportTimelineEvent {
  step: string;
  timestamp: string;
  details: string;
}

export interface AttackTechniqueConfidence {
  techniqueId: string;
  techniqueName: string;
  confidenceScore: number;
}

export interface ProcessTreeReport {
  parentProcesses: string[];
  spawnedChildProcesses: string[];
  injectionTargets: string[];
  executionChain: string[];
}

export interface NetworkActivityReport {
  externalIpConnections: string[];
  dnsRequests: string[];
  protocolUsage: string[];
  suspiciousEndpoints: string[];
}

export interface ThreatClassificationLikelihood {
  benignLikelihood: number;
  knownMalwareLikelihood: number;
  unknownMalwareLikelihood: number;
}

export interface ProfessionalIncidentReport {
  executiveSummary: string;
  behavioralTimeline: ReportTimelineEvent[];
  attackTechniqueMapping: AttackTechniqueConfidence[];
  processTreeAnalysis: ProcessTreeReport;
  networkActivitySummary: NetworkActivityReport;
  persistenceMechanisms: string[];
  privilegeEscalationIndicators: string[];
  anomalyScoreInterpretation: string;
  threatClassificationConfidence: ThreatClassificationLikelihood;
  threatIntelligenceCorrelation: string[];
  recommendedAnalystActions: string[];
}

export interface ThreatIntelVectorEntry {
  id: string;
  behavior_summary: string;
  malware_family: string;
  attack_technique: string;
  reference_source: string;
  embedding: number[];
}

export interface RetrievedIntelligenceMatch {
  id: string;
  similar_family: string;
  matched_behavior: string;
  matched_attack_technique: string;
  similarity_score: number;
  confidence_boost: number;
  reference_source: string;
}

export interface RetrieveIntelRequestPayload {
  behavior_text: string;
}

export interface RetrieveIntelResponse {
  behavior_text: string;
  matches: RetrievedIntelligenceMatch[];
  top_similar_behaviors: string[];
  matched_malware_families: string[];
  matched_attack_techniques: string[];
}

export interface AddIntelEntryRequestPayload {
  behavior_summary: string;
  malware_family: string;
  attack_technique: string;
  reference_source: string;
}

export interface TimelineEvent {
  id: string;
  sampleId: string;
  timestamp: string;
  category: TelemetryCategory;
  action: string;
  details: string;
  severity: SeverityLevel;
  mitreTechniqueId?: string;
  mitreTechniqueName?: string;
  tacticCategory?: string;
}

export interface MitreTechnique {
  id: string;
  name: string;
  tactic: string;
  confidence: number;
}

export interface AttackMap {
  sampleId: string;
  techniques: MitreTechnique[];
  heatmap: Array<{
    tactic: string;
    techniqueId: string;
    confidence: number;
  }>;
}

export interface ZeroDayAlert {
  id: string;
  sampleId: string;
  sampleHash: string;
  severity: SeverityLevel;
  behaviorSummary: string;
  confidence: number;
  timelineSnapshot: string;
  recommendedAction: string;
  createdAt: string;
  techniqueSummary?: string;
  timelinePreviewSnippet?: string;
  similarityToKnownFamily?: number;
  noveltyConfidence?: number;
}

export interface EmbeddingPoint {
  id: string;
  sampleId: string;
  x: number;
  y: number;
  family: string;
  cluster: string;
  anomalyScore: number;
  outlier: boolean;
  similarityScore: number;
  nearestKnownFamily: string;
  outlierConfidence: number;
}

export interface EmbeddingCluster {
  id: string;
  label: string;
  family: string;
  count: number;
  centroid: { x: number; y: number };
}

export interface EmbeddingClusterPayload {
  clusters: EmbeddingCluster[];
  points: EmbeddingPoint[];
}

export interface ExplainabilityResult {
  sampleId: string;
  reasoning: string;
  confidence: number;
  topBehaviors: string[];
  attackIntentSummary: string;
  relatedThreatIntelligence?: RetrievedIntelligenceMatch[];
  featureImportance: Array<{
    feature: string;
    importance: number;
    severity: SeverityLevel;
  }>;
}

export interface GeneralizationMetrics {
  precision: number;
  recall: number;
  f1Score: number;
  crossFamilyAccuracy: number;
  unseenSampleDetectionRate: number;
  knownFamilyAccuracy: number;
  unknownBehaviorAnomalyDetectionRate: number;
}

export interface ComparisonPoint {
  metric: string;
  baseline: number;
  semanticEmbeddingModel: number;
}

export interface IngestionJob {
  id: string;
  filename: string;
  uploadedAt: string;
  status: IngestionStatus;
  items: number;
  progress: number;
}

export interface LiveTelemetryEvent {
  id: string;
  timestamp: string;
  category: TelemetryCategory;
  message: string;
  level: SeverityLevel;
  sampleId?: string;
  techniqueSummary?: string;
  timelinePreviewSnippet?: string;
  confidence?: number;
}

export interface BehaviorIntelligenceSignal {
  id: string;
  title: string;
  description: string;
  severity: SeverityLevel;
  confidence: number;
}

export interface ZeroDayEvidence {
  sampleId: string;
  reasons: string[];
  semanticSimilarityScore: number;
  clusterDistanceScore: number;
  noveltyConfidence: number;
  relatedThreatIntelligence?: RetrievedIntelligenceMatch[];
}

export interface AnomalyBreakdownItem {
  label:
    | 'Process injection likelihood'
    | 'Persistence indicators'
    | 'Command-and-control signaling probability'
    | 'Privilege escalation indicators'
    | 'Execution obfuscation behavior';
  score: number;
}

export interface ExecutionPatternItem {
  pattern:
    | 'Loader-style execution'
    | 'Fileless attack pattern'
    | 'Credential harvesting attempt'
    | 'Persistence-first malware behavior'
    | 'Beaconing-first communication model';
  confidence: number;
}

export interface ThreatIntelligenceOverviewData {
  topDetectedTechniquesToday: Array<{
    techniqueId: string;
    techniqueName: string;
    count: number;
  }>;
  mostCommonPersistenceVector: string;
  unknownBehaviorFrequencyTrend: Array<{
    window: string;
    unknownRate: number;
  }>;
  emergingExecutionPatternClusters: Array<{
    label: string;
    growth: number;
    risk: SeverityLevel;
  }>;
  highRiskAnomalySpikes: Array<{
    time: string;
    score: number;
    sampleId: string;
  }>;
}

export interface Metrics {
  totalSamplesAnalyzed: number;
  detectedMalware: number;
  unknownThreats: number;
  zeroDayAlerts: number;
  activeSandboxStreams: number;
  averageAnomalyScore: number;
  weeklyIngestion: number;
  modelLatencyMs: number;
}

export interface MetricsTrendPoint {
  week: string;
  anomaly: number;
  samples: number;
  unknown: number;
}

export interface UploadLogPayload {
  filename: string;
  fileSize: number;
  processActivity?: string[];
  apiCalls?: string[];
  fileWrites?: string[];
  registryEdits?: string[];
  networkConnections?: string[];
}

export interface AnalysisIngestionPayload {
  sample_id: string;
  file_name: string;
  behavior_sequence: string[];
  signature?: string;
  timestamp?: string;
  execution_duration?: number;
  process_tree_depth?: number;
  network_connection_count?: number;
  registry_modification_count?: number;
  prediction?: PredictResponse;
  source?: string;
}

export interface AlertCreationPayload {
  sampleId: string;
  severity: SeverityLevel;
  behaviorSummary: string;
  confidence: number;
  timelineSnapshot: string;
  recommendedAction: string;
  techniqueSummary?: string;
  timelinePreviewSnippet?: string;
  noveltyConfidence?: number;
}
