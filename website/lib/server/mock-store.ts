import {
  AlertCreationPayload,
  AnalysisIngestionPayload,
  AttackMap,
  AttackTechniqueConfidence,
  ApiResponse,
  AnomalyBreakdownItem,
  BehaviorIntelligenceSignal,
  ComparisonPoint,
  DetectionStatus,
  EmbeddingClusterPayload,
  ExplainabilityResult,
  ExecutionPatternItem,
  GeneralizationMetrics,
  IngestionJob,
  LiveTelemetryEvent,
  Metrics,
  PredictResponse,
  ProfessionalIncidentReport,
  ReportTimelineEvent,
  Sample,
  SampleAnalysis,
  SeverityLevel,
  SimpleExplanationReport,
  ThreatIntelligenceOverviewData,
  ThreatClassificationLikelihood,
  TimelineEvent,
  ZeroDayEvidence,
  ZeroDayAlert,
  UploadLogPayload,
} from '@/lib/types';
import {
  buildRagReasoning,
  boostAttackMapping,
  calculateZeroDayConfidenceBoost,
  summarizeThreatIntelCorrelation,
} from '@/lib/server/rag-service';

let samples: Sample[] = [];
let alerts: ZeroDayAlert[] = [];
let ingestionJobs: IngestionJob[] = [];
let liveEvents: LiveTelemetryEvent[] = [];
const analysisStore = new Map<string, SampleAnalysis>();
const timelineStore = new Map<string, TimelineEvent[]>();
const attackMapStore = new Map<string, AttackMap>();
const explanationStore = new Map<string, ExplainabilityResult>();
const predictionStore = new Map<string, PredictResponse>();
let streamCursor = 0;
let uniqueCounter = 0;

const severityRank: Record<SeverityLevel, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

function createId(prefix: string): string {
  uniqueCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uniqueCounter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeAnomalyScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function deriveClassification(score: number): Sample['classification'] {
  if (score >= 75) return 'Unknown suspicious behavior';
  if (score >= 45) return 'Known malware';
  if (score >= 30) return 'Variant malware';
  return 'Benign';
}

function toDetectionStatus(classification: Sample['classification']): DetectionStatus {
  if (classification === 'Unknown suspicious behavior') return 'Unknown Suspicious Behavior';
  if (classification === 'Known malware' || classification === 'Variant malware') return 'Known Malware';
  return 'Benign';
}

function toSeverity(score: number): SeverityLevel {
  if (score >= 90) return 'critical';
  if (score >= 70) return 'high';
  if (score >= 45) return 'medium';
  return 'low';
}

function normalizePredictionLabelToClassification(prediction: PredictResponse['prediction']): Sample['classification'] {
  if (prediction === 'unknown malware') return 'Unknown suspicious behavior';
  if (prediction === 'known malware') return 'Known malware';
  return 'Benign';
}

function techniqueNames(): Record<string, string> {
  return {
    T1055: 'Process Injection',
    T1547: 'Boot or Logon Autostart Execution',
    'T1547.001': 'Registry Run Keys / Startup Folder',
    T1071: 'Application Layer Protocol',
    'T1071.001': 'Web Protocols',
    T1053: 'Scheduled Task/Job',
    T1003: 'OS Credential Dumping',
    T1134: 'Access Token Manipulation',
  };
}

function normalizePercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function round(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function classifySeverityFromText(text: string): SeverityLevel {
  if (/inject|credential|dump|uac|token|c2|beacon/i.test(text)) return 'critical';
  if (/registry|autorun|powershell|scheduled task|persistence/i.test(text)) return 'high';
  if (/network|http|dns|download|write/i.test(text)) return 'medium';
  return 'low';
}

function normalizeRate(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function createSimpleReport(
  classification: Sample['classification'],
  confidence: number,
  anomalyScore: number,
  behaviors: string[]
): SimpleExplanationReport {
  const malwareStatus = toDetectionStatus(classification);
  const summary =
    malwareStatus === 'Benign'
      ? 'This file appears benign based on observed execution behavior and did not strongly match known malicious patterns.'
      : `This file shows behavior consistent with malicious execution. It exhibited ${behaviors.slice(0, 2).join(' and ') || 'suspicious process and network activity'}.`;

  return {
    malwareStatus,
    confidenceScore: normalizePercent(confidence),
    anomalyScore: normalizePercent(anomalyScore),
    summary,
    behaviorHighlights: behaviors.slice(0, 5),
    severity: toSeverity(anomalyScore),
  };
}

function createLikelihoods(
  classification: Sample['classification'],
  confidence: number
): ThreatClassificationLikelihood {
  const c = normalizePercent(confidence);
  const remainder = Math.max(0, 100 - c);
  if (classification === 'Unknown suspicious behavior') {
    const known = Math.round(remainder * 0.6);
    return {
      unknownMalwareLikelihood: c,
      knownMalwareLikelihood: known,
      benignLikelihood: remainder - known,
    };
  }
  if (classification === 'Known malware' || classification === 'Variant malware') {
    const unknown = Math.round(remainder * 0.55);
    return {
      knownMalwareLikelihood: c,
      unknownMalwareLikelihood: unknown,
      benignLikelihood: remainder - unknown,
    };
  }
  const known = Math.round(remainder * 0.6);
  return {
    benignLikelihood: c,
    knownMalwareLikelihood: known,
    unknownMalwareLikelihood: remainder - known,
  };
}

function createIncidentReport(params: {
  sample: Sample;
  behaviors: string[];
  attackMapIds: string[];
  timeline: ReportTimelineEvent[];
  analysis: SampleAnalysis;
  anomalyScore: number;
  confidence: number;
}): ProfessionalIncidentReport {
  const attackTechniqueMapping: AttackTechniqueConfidence[] = params.attackMapIds.map((techniqueId, index) => ({
    techniqueId,
    techniqueName: techniqueNames()[techniqueId] ?? 'Mapped ATT&CK Technique',
    confidenceScore: normalizePercent(params.confidence - Math.max(0, index * 6)),
  }));

  const parentProcesses = params.analysis.processTree.map((node) => `${node.process} (${node.pid})`);
  const spawnedChildProcesses = params.analysis.processTree.flatMap((node) =>
    (node.children ?? []).map((child) => `${child.process} (${child.pid})`)
  );
  const injectionTargets = spawnedChildProcesses.filter((entry) =>
    /rundll32|svchost|dllhost|powershell/i.test(entry)
  );

  const externalIpConnections = params.analysis.networkBeaconing.map((entry) => entry.destination);
  const protocolUsage = Array.from(new Set(params.analysis.networkBeaconing.map((entry) => entry.protocol)));
  const dnsRequests = externalIpConnections
    .map((entry) => entry.split(':')[0])
    .filter((value) => /[a-z]/i.test(value));
  const suspiciousEndpoints = externalIpConnections.filter((entry) => /:\d+$/.test(entry));

  const persistenceMechanisms = [
    ...(params.behaviors.some((b) => /registry|autorun|run key/i.test(b)) ? ['registry autorun keys'] : []),
    ...(params.behaviors.some((b) => /scheduled task/i.test(b)) ? ['scheduled task creation'] : []),
    ...(params.behaviors.some((b) => /startup folder/i.test(b)) ? ['startup folder modification'] : []),
  ];

  const privilegeEscalationIndicators = [
    ...(params.behaviors.some((b) => /token/i.test(b)) ? ['token manipulation'] : []),
    ...(params.behaviors.some((b) => /uac|elevation/i.test(b)) ? ['UAC bypass attempt'] : []),
    ...(params.behaviors.some((b) => /credential|dump|lsass/i.test(b)) ? ['credential dumping'] : []),
  ];

  return {
    executiveSummary:
      params.sample.classification === 'Benign'
        ? 'Observed telemetry currently aligns with benign process and network behavior and does not indicate active staged malware execution.'
        : 'This sample demonstrates staged payload execution followed by persistence and outbound encrypted communication to external command-and-control infrastructure. Behavioral similarity suggests possible second-stage payload delivery.',
    behavioralTimeline: params.timeline,
    attackTechniqueMapping,
    processTreeAnalysis: {
      parentProcesses,
      spawnedChildProcesses,
      injectionTargets,
      executionChain: [...parentProcesses, ...spawnedChildProcesses],
    },
    networkActivitySummary: {
      externalIpConnections,
      dnsRequests,
      protocolUsage,
      suspiciousEndpoints,
    },
    persistenceMechanisms:
      persistenceMechanisms.length > 0
        ? persistenceMechanisms
        : ['No high-confidence persistence mechanism detected'],
    privilegeEscalationIndicators:
      privilegeEscalationIndicators.length > 0
        ? privilegeEscalationIndicators
        : ['No direct privilege escalation indicator detected'],
    anomalyScoreInterpretation:
      params.sample.classification === 'Unknown suspicious behavior'
        ? 'Execution behavior diverges from known malware clusters but aligns with loader-style staged execution patterns.'
        : params.sample.classification === 'Known malware' || params.sample.classification === 'Variant malware'
          ? 'Behavior strongly aligns with known malware families and ATT&CK technique overlap.'
          : 'Behavior remains near benign baselines for process ancestry, persistence, and network signaling.',
    threatClassificationConfidence: createLikelihoods(params.sample.classification, params.confidence),
    threatIntelligenceCorrelation: [],
    recommendedAnalystActions:
      params.sample.classification === 'Benign'
        ? ['continue monitoring', 'retain sample for baseline comparison']
        : [
            'isolate host',
            'block outbound IP',
            'submit sample to sandbox',
            'monitor registry autorun keys',
          ],
  };
}

function estimateAnomaly(payload: UploadLogPayload): number {
  const activitySignals =
    (payload.processActivity?.length || 0) * 8 +
    (payload.apiCalls?.length || 0) * 6 +
    (payload.registryEdits?.length || 0) * 8 +
    (payload.networkConnections?.length || 0) * 7 +
    (payload.fileWrites?.length || 0) * 5;
  const baseline = payload.fileSize > 300_000 ? 24 : 16;
  return normalizeAnomalyScore(baseline + activitySignals / 5);
}

export function persistPredictionForSample(sampleId: string, prediction: PredictResponse): PredictResponse | undefined {
  const sample = getSampleById(sampleId);
  if (!sample) return undefined;

  predictionStore.set(sampleId, prediction);
  sample.anomalyScore = normalizePercent(prediction.anomaly_score * 100);
  sample.classification = normalizePredictionLabelToClassification(prediction.prediction);
  sample.family =
    sample.classification === 'Benign'
      ? 'Benign'
      : sample.classification === 'Known malware' || sample.classification === 'Variant malware'
        ? 'Known Family'
        : 'Unknown Family';
  return prediction;
}

export function getPredictionForSample(sampleId: string): PredictResponse | undefined {
  return predictionStore.get(sampleId);
}

export function buildReportsForSample(sampleId: string):
  | {
      simpleReport: SimpleExplanationReport;
      incidentReport: ProfessionalIncidentReport;
      confidence: number;
      attackMapping: string[];
      behaviors: string[];
    }
  | undefined {
  const sample = getSampleById(sampleId);
  const analysis = getSampleAnalysis(sampleId);
  if (!sample || !analysis) return undefined;

  const prediction = getPredictionForSample(sampleId);
  const confidence = normalizePercent((prediction?.confidence ?? Math.min(0.95, sample.anomalyScore / 100)) * 100);
  const retrievedIntel = prediction?.retrieved_intelligence ?? [];
  const attackMapping = boostAttackMapping(
    prediction?.attack_mapping ?? getAttackMap(sampleId)?.techniques.map((t) => t.id) ?? [],
    retrievedIntel
  );
  const behaviors =
    prediction?.behaviors ??
    getBehaviorIntelligenceSummary(sampleId).map((signal) => signal.title.toLowerCase());
  const timeline = getSampleTimeline(sampleId) ?? [];
  const reportTimeline: ReportTimelineEvent[] = timeline.map((event) => ({
    step: event.action,
    timestamp: event.timestamp,
    details: `${event.category}: ${event.details}`,
  }));

  const simpleReport = createSimpleReport(sample.classification, confidence, sample.anomalyScore, behaviors);
  const incidentReport = createIncidentReport({
    sample,
    behaviors,
    attackMapIds: attackMapping,
    timeline: reportTimeline,
    analysis,
    anomalyScore: sample.anomalyScore,
    confidence,
  });
  const intelCorrelation = summarizeThreatIntelCorrelation(retrievedIntel);
  incidentReport.threatIntelligenceCorrelation = intelCorrelation;
  incidentReport.anomalyScoreInterpretation = `${incidentReport.anomalyScoreInterpretation} Intelligence correlation confidence boost: +${calculateZeroDayConfidenceBoost(retrievedIntel)}.`;

  analysis.classification = sample.classification;
  analysis.anomalyScore = sample.anomalyScore;
  analysis.predictionLabel =
    prediction?.prediction ??
    (sample.classification === 'Benign'
      ? 'benign'
      : sample.classification === 'Unknown suspicious behavior'
        ? 'unknown malware'
        : 'known malware');
  analysis.predictionConfidence = confidence;
  analysis.detectedBehaviors = behaviors;
  analysis.attackMapping = attackMapping;
  analysis.simpleReport = simpleReport;
  analysis.incidentReport = incidentReport;
  analysis.behaviorSummary = simpleReport.summary;

  return { simpleReport, incidentReport, confidence, attackMapping, behaviors };
}

export function buildRagExplainability(sampleId: string) {
  const analysis = getSampleAnalysis(sampleId);
  const explanation = getExplanation(sampleId);
  if (!analysis || !explanation) return undefined;
  const prediction = getPredictionForSample(sampleId);
  const retrieved = prediction?.retrieved_intelligence ?? [];
  const timeline = (getSampleTimeline(sampleId) ?? []).map((event) => ({
    action: event.action,
    details: event.details,
  }));

  return {
    ...explanation,
    reasoning: buildRagReasoning(
      explanation.reasoning,
      timeline,
      retrieved
    ),
    confidence: normalizePercent(explanation.confidence + calculateZeroDayConfidenceBoost(retrieved)),
    relatedThreatIntelligence: retrieved,
    attackIntentSummary:
      retrieved.length > 0
        ? `${explanation.attackIntentSummary} Correlated families: ${Array.from(
            new Set(retrieved.map((item) => item.similar_family))
          ).join(', ')}.`
        : explanation.attackIntentSummary,
  };
}

export function getSamples(limit = 20, offset = 0): ApiResponse<Sample[]> {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, limit)) : 20;
  const safeOffset = Number.isFinite(offset) ? Math.max(0, offset) : 0;
  const data = samples.slice(safeOffset, safeOffset + safeLimit);
  return {
    success: true,
    data,
    pagination: {
      limit: safeLimit,
      offset: safeOffset,
      total: samples.length,
    },
  };
}

export function getSampleById(sampleId: string): Sample | undefined {
  return samples.find((sample) => sample.id === sampleId);
}

export function getSampleAnalysis(sampleId: string) {
  const existing = analysisStore.get(sampleId);
  if (existing) return existing;

  const sample = getSampleById(sampleId);
  if (!sample) return undefined;

  const generated: SampleAnalysis = {
    sampleId,
    behaviorSummary:
      'Sample telemetry ingested. Awaiting richer behavioral context from endpoint stream.',
    processTree: [],
    apiCallSequence: [],
    registryActivity: [],
    fileSystemChanges: [],
    networkBeaconing: [],
    anomalyScore: sample.anomalyScore,
    classification: sample.classification,
  };
  analysisStore.set(sampleId, generated);
  return generated;
}

export function getSampleTimeline(sampleId: string) {
  const existing = timelineStore.get(sampleId);
  if (existing) return existing;

  const sample = getSampleById(sampleId);
  if (!sample) return undefined;

  const now = Date.now();
  const generated: TimelineEvent[] = [
    {
      id: `${sampleId}-evt-1`,
      sampleId,
      timestamp: new Date(now - 90_000).toISOString(),
      category: 'process events',
      action: 'Initial process execution observed',
      details: `${sample.name} launched inside sandbox`,
      severity: 'medium',
    },
    {
      id: `${sampleId}-evt-2`,
      sampleId,
      timestamp: new Date(now - 60_000).toISOString(),
      category: 'registry changes',
      action: 'Registry write detected',
      details: 'Autostart path updated',
      severity: sample.anomalyScore >= 70 ? 'high' : 'medium',
    },
    {
      id: `${sampleId}-evt-3`,
      sampleId,
      timestamp: new Date(now - 30_000).toISOString(),
      category: 'network calls',
      action: 'Outbound network callback',
      details: 'Potential C2 beaconing behavior',
      severity: sample.anomalyScore >= 70 ? 'critical' : 'medium',
    },
  ];
  timelineStore.set(sampleId, generated);
  return generated;
}

export function getAttackMap(sampleId: string) {
  const existing = attackMapStore.get(sampleId);
  if (existing) {
    const prediction = getPredictionForSample(sampleId);
    const retrieved = prediction?.retrieved_intelligence ?? [];
    const merged = boostAttackMapping(
      existing.techniques.map((item) => item.id),
      retrieved
    );
    return {
      ...existing,
      techniques: merged.map((techniqueId, index) => ({
        id: techniqueId,
        name: techniqueNames()[techniqueId] ?? 'Mapped ATT&CK Technique',
        tactic:
          techniqueId.startsWith('T1547')
            ? 'Persistence'
            : techniqueId.startsWith('T1071')
              ? 'Command and Control'
              : techniqueId.startsWith('T1003')
                ? 'Credential Access'
                : techniqueId.startsWith('T1134')
                  ? 'Privilege Escalation'
                  : 'Defense Evasion',
        confidence: Math.max(70, 96 - index * 4),
      })),
      heatmap: merged.map((techniqueId, index) => ({
        tactic:
          techniqueId.startsWith('T1547')
            ? 'Persistence'
            : techniqueId.startsWith('T1071')
              ? 'Command and Control'
              : techniqueId.startsWith('T1003')
                ? 'Credential Access'
                : techniqueId.startsWith('T1134')
                  ? 'Privilege Escalation'
                  : 'Defense Evasion',
        techniqueId,
        confidence: Math.max(70, 96 - index * 4),
      })),
    };
  }

  const sample = getSampleById(sampleId);
  if (!sample) return undefined;

  const generated: AttackMap = {
    sampleId,
    techniques: [
      { id: 'T1055', name: 'Process Injection', tactic: 'Defense Evasion', confidence: 81 },
      { id: 'T1547.001', name: 'Registry Run Keys', tactic: 'Persistence', confidence: 78 },
      { id: 'T1071.001', name: 'Web Protocols', tactic: 'Command and Control', confidence: 75 },
    ],
    heatmap: [
      { tactic: 'Defense Evasion', techniqueId: 'T1055', confidence: 81 },
      { tactic: 'Persistence', techniqueId: 'T1547.001', confidence: 78 },
      { tactic: 'Command and Control', techniqueId: 'T1071.001', confidence: 75 },
    ],
  };
  attackMapStore.set(sampleId, generated);
  return generated;
}

export function getExplanation(sampleId: string) {
  const existing = explanationStore.get(sampleId);
  if (existing) return existing;

  const sample = getSampleById(sampleId);
  if (!sample) return undefined;

  const generated: ExplainabilityResult = {
    sampleId,
    reasoning:
      'The sample exhibits suspicious persistence and periodic outbound communication patterns that deviate from benign baselines.',
    confidence: Math.min(99, sample.anomalyScore + 2),
    topBehaviors: [
      'Autostart registry mutation',
      'Suspicious process ancestry',
      'Outbound callback behavior',
    ],
    attackIntentSummary:
      'Likely staged loader behavior intended to establish persistence and remote control.',
    featureImportance: [
      {
        feature: 'Process execution divergence',
        importance: Math.max(20, sample.anomalyScore),
        severity: sample.anomalyScore >= 85 ? 'critical' : sample.anomalyScore >= 70 ? 'high' : 'medium',
      },
      {
        feature: 'Persistence behavior',
        importance: Math.max(10, Math.round(sample.anomalyScore * 0.85)),
        severity: sample.anomalyScore >= 75 ? 'high' : 'medium',
      },
      {
        feature: 'Network callback pattern',
        importance: Math.max(8, Math.round(sample.anomalyScore * 0.72)),
        severity: sample.anomalyScore >= 70 ? 'high' : 'medium',
      },
    ],
  };
  explanationStore.set(sampleId, generated);
  return generated;
}

export function getRagEnhancedExplanation(sampleId: string) {
  const rag = buildRagExplainability(sampleId);
  if (rag) return rag;
  return getExplanation(sampleId);
}

export function getEmbeddingClusters() {
  const points = samples.map((sample) => {
    const hashSeed = sample.hash
      .slice(0, 12)
      .split('')
      .reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const x = round(((hashSeed % 240) - 120) / 10, 2);
    const y = round((((hashSeed * 7) % 220) - 110) / 10, 2);
    const outlier = sample.classification === 'Unknown suspicious behavior';
    const similarityScore = outlier
      ? round(Math.max(0.2, 1 - sample.anomalyScore / 120), 2)
      : round(Math.max(0.55, 1 - sample.anomalyScore / 160), 2);
    const cluster = outlier ? 'cl-out' : sample.classification === 'Benign' ? 'cl-a' : 'cl-b';
    return {
      id: `emb-${sample.id}`,
      sampleId: sample.id,
      x,
      y,
      family: sample.family,
      cluster,
      anomalyScore: sample.anomalyScore,
      outlier,
      similarityScore,
      nearestKnownFamily: outlier ? 'unknown/novel' : sample.family,
      outlierConfidence: outlier ? sample.anomalyScore : Math.max(8, 100 - sample.anomalyScore),
    };
  });

  const clusterBuckets = new Map<
    string,
    { id: string; label: string; family: string; count: number; totalX: number; totalY: number }
  >();
  for (const point of points) {
    const bucket = clusterBuckets.get(point.cluster) ?? {
      id: point.cluster,
      label:
        point.cluster === 'cl-out'
          ? 'Unknown Outliers'
          : point.cluster === 'cl-a'
            ? 'Benign Cluster'
            : 'Known Malware Cluster',
      family: point.cluster === 'cl-out' ? 'Unknown' : point.family,
      count: 0,
      totalX: 0,
      totalY: 0,
    };
    bucket.count += 1;
    bucket.totalX += point.x;
    bucket.totalY += point.y;
    clusterBuckets.set(point.cluster, bucket);
  }

  const clusters = Array.from(clusterBuckets.values()).map((cluster) => ({
    id: cluster.id,
    label: cluster.label,
    family: cluster.family,
    count: cluster.count,
    centroid: {
      x: round(cluster.totalX / Math.max(1, cluster.count), 2),
      y: round(cluster.totalY / Math.max(1, cluster.count), 2),
    },
  }));

  return { clusters, points } satisfies EmbeddingClusterPayload;
}

export function getBehaviorIntelligenceSummary(sampleId: string): BehaviorIntelligenceSignal[] {
  const analysis = getSampleAnalysis(sampleId);
  if (!analysis) return [];

  const behaviors = (
    analysis.detectedBehaviors && analysis.detectedBehaviors.length > 0
      ? analysis.detectedBehaviors
      : analysis.apiCallSequence.map((entry) => entry.call)
  ).slice(0, 5);

  return behaviors.map((behavior, index) => {
    const severity = classifySeverityFromText(behavior);
    const baseConfidence = Math.max(35, Math.round((analysis.anomalyScore ?? 0) - index * 6));
    return {
      id: `${sampleId}-sig-${index + 1}`,
      title:
        behavior.charAt(0).toUpperCase() +
        behavior.slice(1).replace(/[_-]/g, ' '),
      description: `Behavioral telemetry indicates ${behavior.toLowerCase()} during sandbox execution.`,
      severity,
      confidence: normalizePercent(baseConfidence),
    };
  });
}

export function getZeroDayEvidence(sampleId: string): ZeroDayEvidence {
  const sample = getSampleById(sampleId);
  const analysis = getSampleAnalysis(sampleId);
  if (!sample || !analysis) {
    return {
      sampleId,
      reasons: ['No zero-day evidence available for this sample yet.'],
      semanticSimilarityScore: 0,
      clusterDistanceScore: 0,
      noveltyConfidence: 0,
      relatedThreatIntelligence: [],
    };
  }

  const prediction = getPredictionForSample(sampleId);
  const retrieved = prediction?.retrieved_intelligence ?? [];
  const boost = calculateZeroDayConfidenceBoost(retrieved);
  const similarity =
    retrieved.length > 0
      ? normalizeRate(
          retrieved.reduce((sum, item) => sum + item.similarity_score, 0) /
            (retrieved.length * 100)
        )
      : normalizeRate(1 - sample.anomalyScore / 130);
  const clusterDistance = normalizeRate(sample.anomalyScore / 100);
  const reasons = [
    ...(sample.classification === 'Unknown suspicious behavior'
      ? ['Behavior diverges from known family clusters.']
      : []),
    ...(analysis.detectedBehaviors?.some((item) => /inject|credential|token/i.test(item))
      ? ['High-risk behavior includes injection or credential-access indicators.']
      : []),
    ...(analysis.detectedBehaviors?.some((item) => /registry|autorun|persistence/i.test(item))
      ? ['Persistence behavior observed through registry or startup modifications.']
      : []),
  ];

  return {
    sampleId,
    semanticSimilarityScore: round(similarity, 2),
    clusterDistanceScore: round(clusterDistance, 2),
    noveltyConfidence: Math.min(99, normalizePercent(sample.anomalyScore + boost)),
    reasons:
      retrieved.length > 0
        ? [
            ...(reasons.length > 0 ? reasons : ['No strong novelty indicators detected.']),
            `RAG correlation detected with ${retrieved[0].similar_family} (${retrieved[0].matched_attack_technique}).`,
          ]
        : reasons.length > 0
          ? reasons
          : ['No strong novelty indicators detected.'],
    relatedThreatIntelligence: retrieved,
  };
}

export function getAnomalyBreakdown(sampleId: string): AnomalyBreakdownItem[] {
  const analysis = getSampleAnalysis(sampleId);
  if (!analysis) return [];
  const base = analysis.anomalyScore;
  const behaviorCount = analysis.detectedBehaviors?.length ?? 0;

  return [
    {
      label: 'Process injection likelihood',
      score: normalizePercent(base + (analysis.detectedBehaviors?.some((b) => /inject/i.test(b)) ? 8 : -6)),
    },
    {
      label: 'Persistence indicators',
      score: normalizePercent(base + (analysis.registryActivity.length > 0 ? 6 : -8)),
    },
    {
      label: 'Command-and-control signaling probability',
      score: normalizePercent(base + (analysis.networkBeaconing.length > 0 ? 5 : -10)),
    },
    {
      label: 'Privilege escalation indicators',
      score: normalizePercent(base + (analysis.detectedBehaviors?.some((b) => /token|uac|credential/i.test(b)) ? 4 : -12)),
    },
    {
      label: 'Execution obfuscation behavior',
      score: normalizePercent(base + Math.max(-14, behaviorCount * 2 - 8)),
    },
  ];
}

export function getExecutionPatterns(sampleId: string): ExecutionPatternItem[] {
  const analysis = getSampleAnalysis(sampleId);
  if (!analysis) return [];
  const score = analysis.anomalyScore;
  const hasPersistence = analysis.registryActivity.length > 0;
  const hasNetwork = analysis.networkBeaconing.length > 0;
  const hasCred = (analysis.detectedBehaviors ?? []).some((b) => /credential|dump|lsass/i.test(b));
  const hasFileless = (analysis.detectedBehaviors ?? []).some((b) => /powershell|wmic|script/i.test(b));

  return [
    { pattern: 'Loader-style execution', confidence: normalizePercent(score + (hasNetwork ? 6 : -8)) },
    { pattern: 'Fileless attack pattern', confidence: normalizePercent(score + (hasFileless ? 5 : -12)) },
    { pattern: 'Credential harvesting attempt', confidence: normalizePercent(score + (hasCred ? 7 : -15)) },
    { pattern: 'Persistence-first malware behavior', confidence: normalizePercent(score + (hasPersistence ? 8 : -10)) },
    {
      pattern: 'Beaconing-first communication model',
      confidence: normalizePercent(score + (hasNetwork ? 9 : -14)),
    },
  ];
}

export function getAlerts(severity?: SeverityLevel) {
  if (!severity) return alerts;
  return alerts.filter((alert) => alert.severity === severity);
}

export function buildMetrics(): Metrics {
  const detectedMalware = samples.filter(
    (sample) => sample.classification === 'Known malware' || sample.classification === 'Variant malware'
  ).length;
  const unknownThreats = samples.filter(
    (sample) => sample.classification === 'Unknown suspicious behavior'
  ).length;
  const averageAnomalyScore =
    samples.reduce((sum, sample) => sum + sample.anomalyScore, 0) / Math.max(1, samples.length);
  const activeSandboxStreams = new Set(samples.map((sample) => sample.sandboxStreamId)).size;
  const weeklyIngestion = ingestionJobs.filter(
    (job) => Date.now() - new Date(job.uploadedAt).getTime() <= 7 * 24 * 60 * 60 * 1000
  ).length;
  const modelLatencyMs = Math.max(
    120,
    Math.round(
      160 +
        (averageAnomalyScore / 2) +
        Math.min(120, (samples.length % 8) * 9)
    )
  );

  return {
    totalSamplesAnalyzed: samples.length,
    detectedMalware,
    unknownThreats,
    zeroDayAlerts: alerts.filter((alert) => severityRank[alert.severity] >= severityRank.high).length,
    activeSandboxStreams,
    averageAnomalyScore: Number(averageAnomalyScore.toFixed(1)),
    weeklyIngestion,
    modelLatencyMs,
  };
}

export function getLiveEvents(limit = 50): LiveTelemetryEvent[] {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(300, limit)) : 50;
  return liveEvents.slice(0, safeLimit);
}

export function getMetricsTrend() {
  const days = 7;
  return Array.from({ length: days }, (_, index) => {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    dayStart.setDate(dayStart.getDate() - (days - 1 - index));
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const daySamples = samples.filter((sample) => {
      const ts = new Date(sample.uploadedAt).getTime();
      return ts >= dayStart.getTime() && ts < dayEnd.getTime();
    });
    const anomaly =
      daySamples.reduce((sum, sample) => sum + sample.anomalyScore, 0) /
      Math.max(1, daySamples.length);
    const unknown = daySamples.filter(
      (sample) => sample.classification === 'Unknown suspicious behavior'
    ).length;

    return {
      week: `${dayStart.getMonth() + 1}/${dayStart.getDate()}`,
      anomaly: round(anomaly, 1),
      samples: daySamples.length,
      unknown,
    };
  });
}

export function getGeneralizationMetrics(): GeneralizationMetrics {
  const total = Math.max(1, samples.length);
  const benignCount = samples.filter((sample) => sample.classification === 'Benign').length;
  const knownCount = samples.filter(
    (sample) => sample.classification === 'Known malware' || sample.classification === 'Variant malware'
  ).length;
  const unknownCount = samples.filter(
    (sample) => sample.classification === 'Unknown suspicious behavior'
  ).length;

  const knownAccuracy = knownCount / total;
  const unseenRate = unknownCount / total;
  const precision = Math.min(0.99, normalizeRate((knownAccuracy + unseenRate) * 0.78 + 0.15));
  const recall = Math.min(0.99, normalizeRate((knownAccuracy + unseenRate) * 0.74 + 0.14));
  const f1Score = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

  return {
    precision: round(precision, 2),
    recall: round(recall, 2),
    f1Score: round(f1Score, 2),
    crossFamilyAccuracy: round(Math.min(0.99, normalizeRate(knownAccuracy * 0.9 + unseenRate * 0.5)), 2),
    unseenSampleDetectionRate: round(Math.min(0.99, normalizeRate(seenUnknownBoost(unknownCount, total))), 2),
    knownFamilyAccuracy: round(Math.min(0.99, normalizeRate(knownAccuracy * 0.95 + 0.05)), 2),
    unknownBehaviorAnomalyDetectionRate: round(Math.min(0.99, normalizeRate(unseenRate * 0.92 + 0.06)), 2),
  };
}

function seenUnknownBoost(unknownCount: number, total: number): number {
  const base = unknownCount / Math.max(1, total);
  return base * 0.86 + 0.08;
}

export function getModelComparison(): ComparisonPoint[] {
  const metrics = getGeneralizationMetrics();
  const baselineLift = 0.06;
  return [
    {
      metric: 'Precision',
      baseline: round(Math.max(0, metrics.precision - baselineLift), 2),
      semanticEmbeddingModel: metrics.precision,
    },
    {
      metric: 'Recall',
      baseline: round(Math.max(0, metrics.recall - baselineLift), 2),
      semanticEmbeddingModel: metrics.recall,
    },
    {
      metric: 'F1-Score',
      baseline: round(Math.max(0, metrics.f1Score - baselineLift), 2),
      semanticEmbeddingModel: metrics.f1Score,
    },
    {
      metric: 'Cross-family',
      baseline: round(Math.max(0, metrics.crossFamilyAccuracy - baselineLift), 2),
      semanticEmbeddingModel: metrics.crossFamilyAccuracy,
    },
    {
      metric: 'Unknown Detection',
      baseline: round(Math.max(0, metrics.unknownBehaviorAnomalyDetectionRate - baselineLift), 2),
      semanticEmbeddingModel: metrics.unknownBehaviorAnomalyDetectionRate,
    },
  ];
}

export function getGeneralizationTimeline() {
  const trend = getMetricsTrend();
  return trend.map((row) => {
    const anomalyNormalized = normalizeRate(row.anomaly / 100);
    return {
      month: row.week,
      precision: round(Math.min(0.99, anomalyNormalized * 0.32 + 0.64), 2),
      recall: round(Math.min(0.99, anomalyNormalized * 0.35 + 0.6), 2),
      f1: round(Math.min(0.99, anomalyNormalized * 0.33 + 0.62), 2),
    };
  });
}

export function getThreatIntelligenceOverview(): ThreatIntelligenceOverviewData {
  const techniqueCounts = new Map<string, number>();
  for (const sample of samples) {
    const mapped = getSampleAnalysis(sample.id)?.attackMapping ?? getPredictionForSample(sample.id)?.attack_mapping ?? [];
    for (const technique of mapped) {
      techniqueCounts.set(technique, (techniqueCounts.get(technique) ?? 0) + 1);
    }
  }

  const topDetectedTechniquesToday = Array.from(techniqueCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([techniqueId, count]) => ({
      techniqueId,
      techniqueName: techniqueNames()[techniqueId] ?? 'Mapped ATT&CK Technique',
      count,
    }));

  const persistenceCounts = new Map<string, number>();
  for (const sample of samples) {
    const behaviors = getSampleAnalysis(sample.id)?.detectedBehaviors ?? [];
    for (const behavior of behaviors) {
      if (/registry|autorun/i.test(behavior)) {
        persistenceCounts.set('Registry autorun keys', (persistenceCounts.get('Registry autorun keys') ?? 0) + 1);
      } else if (/scheduled task/i.test(behavior)) {
        persistenceCounts.set('Scheduled task creation', (persistenceCounts.get('Scheduled task creation') ?? 0) + 1);
      } else if (/startup folder/i.test(behavior)) {
        persistenceCounts.set('Startup folder modification', (persistenceCounts.get('Startup folder modification') ?? 0) + 1);
      }
    }
  }

  const mostCommonPersistenceVector =
    Array.from(persistenceCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
    'No persistence indicator observed';

  const trend = getMetricsTrend();
  const unknownBehaviorFrequencyTrend = trend.map((entry) => ({
    window: entry.week,
    unknownRate: entry.samples > 0 ? round((entry.unknown / entry.samples) * 100, 1) : 0,
  }));

  const unknownSamples = samples.filter((sample) => sample.classification === 'Unknown suspicious behavior');
  const knownSamples = samples.filter(
    (sample) => sample.classification === 'Known malware' || sample.classification === 'Variant malware'
  );
  const benignSamples = samples.filter((sample) => sample.classification === 'Benign');

  const emergingExecutionPatternClusters = [
    {
      label: 'Unknown staged loader behavior',
      growth:
        trend.length >= 2
          ? Math.max(0, round(trend[trend.length - 1].unknown - trend[Math.max(0, trend.length - 2)].unknown, 1))
          : 0,
      risk: (unknownSamples.length > knownSamples.length ? 'critical' : 'high') as SeverityLevel,
    },
    {
      label: 'Known malware family overlap',
      growth: round((knownSamples.length / Math.max(1, samples.length)) * 100, 1),
      risk: (knownSamples.length > 0 ? 'high' : 'medium') as SeverityLevel,
    },
    {
      label: 'Benign baseline drift',
      growth: round((benignSamples.length / Math.max(1, samples.length)) * 100, 1),
      risk: (benignSamples.length >= knownSamples.length ? 'medium' : 'high') as SeverityLevel,
    },
  ];

  const highRiskAnomalySpikes = [...samples]
    .filter((sample) => sample.anomalyScore >= 70)
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
    .slice(0, 6)
    .map((sample) => ({
      time: new Date(sample.uploadedAt).toLocaleTimeString(),
      score: sample.anomalyScore,
      sampleId: sample.id,
    }));

  return {
    topDetectedTechniquesToday,
    mostCommonPersistenceVector,
    unknownBehaviorFrequencyTrend,
    emergingExecutionPatternClusters,
    highRiskAnomalySpikes,
  };
}

export function getIngestionJobs() {
  return ingestionJobs;
}

function pushLiveEvent(event: Omit<LiveTelemetryEvent, 'id' | 'timestamp'>) {
  const generated: LiveTelemetryEvent = {
    id: createId('evt'),
    timestamp: new Date().toISOString(),
    ...event,
  };
  liveEvents = [generated, ...liveEvents].slice(0, 300);
  return generated;
}

function createAlertForHighRiskSample(sample: Sample) {
  if (sample.anomalyScore < 70) {
    return;
  }

  const severity: SeverityLevel = sample.anomalyScore >= 88 ? 'critical' : 'high';
  alerts = [
    {
      id: createId('al'),
      sampleId: sample.id,
      sampleHash: sample.hash,
      severity,
      behaviorSummary:
        'High-risk unknown sample detected with persistence and outbound beacon sequence.',
      confidence: Math.min(99, sample.anomalyScore + 4),
      timelineSnapshot: 'Process spawn -> Persistence -> Beaconing',
      recommendedAction:
        severity === 'critical'
          ? 'Isolate endpoint immediately and trigger IR workflow.'
          : 'Escalate to Tier-2 analyst and run enriched sandbox detonation.',
      createdAt: new Date().toISOString(),
      techniqueSummary: 'T1055 + T1547.001',
      timelinePreviewSnippet: 'Injection activity followed by persistence sequence',
      similarityToKnownFamily: Number((Math.max(0.35, 1 - sample.anomalyScore / 130)).toFixed(2)),
      noveltyConfidence: Math.min(99, sample.anomalyScore + 3),
    },
    ...alerts,
  ].slice(0, 100);
}

export function uploadLog(payload: UploadLogPayload) {
  const anomalyScore = estimateAnomaly(payload);
  const classification = deriveClassification(anomalyScore);
  const sample: Sample = {
    id: createId('smp'),
    name: payload.filename,
    hash: createId('hash').replace(/-/g, '').padEnd(32, '0').slice(0, 32),
    family:
      classification === 'Benign'
        ? 'Benign'
        : classification === 'Known malware' || classification === 'Variant malware'
          ? 'Known Family'
          : 'Unknown Family',
    classification,
    anomalyScore,
    fileSize: payload.fileSize,
    uploadedAt: new Date().toISOString(),
    sandboxStreamId: createId('stream'),
  };
  samples = [sample, ...samples];

  const job: IngestionJob = {
    id: createId('job'),
    filename: payload.filename,
    uploadedAt: new Date().toISOString(),
    status: anomalyScore >= 70 ? 'embedded' : 'processing',
    items: 1,
    progress: anomalyScore >= 70 ? 100 : 62,
  };
  ingestionJobs = [job, ...ingestionJobs].slice(0, 100);

  pushLiveEvent({
    category: 'process events',
    message: `Log uploaded and parsed: ${payload.filename}`,
    level: anomalyScore >= 70 ? 'high' : 'medium',
    sampleId: sample.id,
  });

  if (payload.registryEdits?.length) {
    pushLiveEvent({
      category: 'registry changes',
      message: `Registry edits observed (${payload.registryEdits.length})`,
      level: anomalyScore >= 70 ? 'high' : 'medium',
      sampleId: sample.id,
    });
  }

  if (payload.networkConnections?.length) {
    pushLiveEvent({
      category: 'network calls',
      message: `Network connections observed (${payload.networkConnections.length})`,
      level: anomalyScore >= 70 ? 'critical' : 'medium',
      sampleId: sample.id,
    });
  }

  createAlertForHighRiskSample(sample);

  return { sample, job };
}

export function ingestAnalysisRecord(payload: AnalysisIngestionPayload) {
  const confidence = Math.max(
    0,
    Math.min(100, Math.round((payload.prediction?.confidence ?? 0.75) * 100))
  );
  const anomalyScore = Math.max(
    0,
    Math.min(100, Math.round((payload.prediction?.anomaly_score ?? 0.5) * 100))
  );
  const classification = normalizePredictionLabelToClassification(
    payload.prediction?.prediction ?? (anomalyScore >= 75 ? 'unknown malware' : anomalyScore >= 45 ? 'known malware' : 'benign')
  );

  const existing = getSampleById(payload.sample_id);
  const sample: Sample =
    existing ?? {
      id: payload.sample_id,
      name: payload.file_name,
      hash: createId('hash').replace(/-/g, '').padEnd(32, '0').slice(0, 32),
      family:
        classification === 'Benign'
          ? 'Benign'
          : classification === 'Known malware' || classification === 'Variant malware'
            ? 'Known Family'
            : 'Unknown Family',
      classification,
      anomalyScore,
      fileSize: 0,
      uploadedAt: payload.timestamp ?? new Date().toISOString(),
      sandboxStreamId: createId('stream'),
    };

  sample.name = payload.file_name;
  sample.classification = classification;
  sample.anomalyScore = anomalyScore;
  sample.uploadedAt = payload.timestamp ?? new Date().toISOString();
  sample.family =
    classification === 'Benign'
      ? 'Benign'
      : classification === 'Known malware' || classification === 'Variant malware'
        ? 'Known Family'
        : 'Unknown Family';

  if (!existing) {
    samples = [sample, ...samples];
  }

  const apiCallSequence = payload.behavior_sequence.map((behavior, index) => ({
    step: index + 1,
    call: behavior,
    risk: anomalyScore >= 85 ? 'critical' : anomalyScore >= 70 ? 'high' : anomalyScore >= 45 ? 'medium' : 'low',
    score: Math.max(25, Math.min(99, 56 + index * 9 + Math.round(anomalyScore / 5))),
  }));

  const analysis: SampleAnalysis = {
    sampleId: sample.id,
    behaviorSummary: `MCP ingestion captured ${payload.behavior_sequence.length} behavioral events for ${payload.file_name}.`,
    processTree: [
      {
        id: `${sample.id}-proc-root`,
        process: payload.file_name,
        pid: 1200,
        risk: anomalyScore >= 70 ? 'high' : 'medium',
        children: payload.behavior_sequence
          .filter((event) => /spawn|inject|powershell|explorer|cmd|dll/i.test(event))
          .map((event, idx) => ({
            id: `${sample.id}-proc-${idx}`,
            process: event.replace(/^.*?(powershell\.exe|explorer\.exe|cmd\.exe|rundll32\.exe).*$/i, '$1'),
            pid: 2200 + idx,
            parentPid: 1200,
            risk: anomalyScore >= 80 ? 'critical' : 'high',
          })),
      },
    ],
    apiCallSequence,
    registryActivity: payload.behavior_sequence
      .filter((event) => /registry|autorun|run key|reg/i.test(event))
      .map((event, idx) => ({
        key: `HKLM\\Software\\MCP\\${idx}`,
        operation: 'set',
        value: event,
        risk: anomalyScore >= 70 ? 'high' : 'medium',
      })),
    fileSystemChanges: payload.behavior_sequence
      .filter((event) => /write|drop|download|payload|file/i.test(event))
      .map((event, idx) => ({
        path: `C:\\ProgramData\\mcp\\event_${idx}.bin`,
        operation: 'write',
        risk: anomalyScore >= 70 ? 'high' : 'medium',
      })),
    networkBeaconing: payload.behavior_sequence
      .filter((event) => /https|http|network|beacon|c2|remote|dns|outbound/i.test(event))
      .map((event, idx) => ({
        destination: `simulated-endpoint-${idx}.local:443`,
        protocol: /dns/i.test(event) ? 'DNS' : 'HTTPS',
        bytes: 1200 + idx * 512,
        risk: anomalyScore >= 70 ? 'high' : 'medium',
      })),
    anomalyScore,
    classification,
    predictionLabel: payload.prediction?.prediction,
    predictionConfidence: confidence,
    detectedBehaviors: payload.prediction?.behaviors ?? payload.behavior_sequence,
    attackMapping: payload.prediction?.attack_mapping ?? [],
    simpleReport: undefined,
    incidentReport: undefined,
  };

  analysisStore.set(sample.id, analysis);
  const timelineEvents: TimelineEvent[] = payload.behavior_sequence.map((behavior, index) => ({
    id: `${sample.id}-timeline-${index + 1}`,
    sampleId: sample.id,
    timestamp: new Date(Date.now() - (payload.behavior_sequence.length - 1 - index) * 1200).toISOString(),
    category: /registry|autorun|run key|reg/i.test(behavior)
      ? 'registry changes'
      : /https|http|network|beacon|dns|outbound/i.test(behavior)
        ? 'network calls'
        : /write|drop|file/i.test(behavior)
          ? 'file writes'
          : /api|thread|memory|inject/i.test(behavior)
            ? 'api calls'
            : 'process events',
    action: behavior,
    details: `Observed via MCP telemetry (${payload.signature ?? 'unspecified signature'})`,
    severity: classifySeverityFromText(behavior),
  }));
  timelineStore.set(sample.id, timelineEvents);

  const mappedTechniques = (payload.prediction?.attack_mapping ?? []).map((techniqueId, index) => ({
    id: techniqueId,
    name: techniqueNames()[techniqueId] ?? 'Mapped ATT&CK Technique',
    tactic:
      techniqueId.startsWith('T1547')
        ? 'Persistence'
        : techniqueId.startsWith('T1071')
          ? 'Command and Control'
          : techniqueId.startsWith('T1003')
            ? 'Credential Access'
            : techniqueId.startsWith('T1134')
              ? 'Privilege Escalation'
              : 'Defense Evasion',
    confidence: Math.max(70, 95 - index * 5),
  }));
  if (mappedTechniques.length > 0) {
    attackMapStore.set(sample.id, {
      sampleId: sample.id,
      techniques: mappedTechniques,
      heatmap: mappedTechniques.map((item) => ({
        tactic: item.tactic,
        techniqueId: item.id,
        confidence: item.confidence,
      })),
    });
  }

  persistPredictionForSample(
    sample.id,
    payload.prediction ?? {
      prediction:
        classification === 'Unknown suspicious behavior'
          ? 'unknown malware'
          : classification === 'Known malware' || classification === 'Variant malware'
            ? 'known malware'
            : 'benign',
      confidence: confidence / 100,
      anomaly_score: anomalyScore / 100,
      behaviors: payload.behavior_sequence,
      attack_mapping: [],
      retrieved_intelligence: [],
    }
  );
  buildReportsForSample(sample.id);

  pushLiveEvent({
    category: 'process events',
    message: `MCP sensor ingested sample ${payload.file_name} (${payload.signature ?? 'no-signature'})`,
    level: anomalyScore >= 85 ? 'critical' : anomalyScore >= 70 ? 'high' : anomalyScore >= 45 ? 'medium' : 'low',
    sampleId: sample.id,
    confidence,
    techniqueSummary: (payload.prediction?.attack_mapping ?? []).join(', '),
    timelinePreviewSnippet: payload.behavior_sequence.slice(0, 3).join(' -> '),
  });

  return { sampleId: sample.id, sample, analysis: analysisStore.get(sample.id) };
}

export function createAlert(payload: AlertCreationPayload) {
  const sample = getSampleById(payload.sampleId);
  const alert = {
    id: createId('al'),
    sampleId: payload.sampleId,
    sampleHash: sample?.hash ?? createId('hash').replace(/-/g, '').padEnd(32, '0').slice(0, 32),
    severity: payload.severity,
    behaviorSummary: payload.behaviorSummary,
    confidence: payload.confidence,
    timelineSnapshot: payload.timelineSnapshot,
    recommendedAction: payload.recommendedAction,
    createdAt: new Date().toISOString(),
    techniqueSummary: payload.techniqueSummary,
    timelinePreviewSnippet: payload.timelinePreviewSnippet,
    similarityToKnownFamily:
      sample && sample.anomalyScore > 0 ? Number((Math.max(0.2, 1 - sample.anomalyScore / 130)).toFixed(2)) : 0.5,
    noveltyConfidence: payload.noveltyConfidence ?? payload.confidence,
  };
  alerts = [alert, ...alerts].slice(0, 100);
  return alert;
}

export function ingestStreamEvent(event: {
  category: LiveTelemetryEvent['category'];
  message: string;
  level: SeverityLevel;
  sampleId?: string;
}) {
  const ingested = pushLiveEvent(event);
  if (event.level === 'critical' && event.sampleId) {
    const linkedSample = getSampleById(event.sampleId);
    if (linkedSample && linkedSample.classification === 'Unknown suspicious behavior') {
      createAlertForHighRiskSample(linkedSample);
    }
  }
  return ingested;
}

export function nextLiveEvent(): LiveTelemetryEvent {
  if (liveEvents.length === 0) {
    return {
      id: createId('evt'),
      timestamp: new Date().toISOString(),
      category: 'process events',
      message: 'Sandbox stream heartbeat',
      level: 'low',
    };
  }

  const event = liveEvents[streamCursor % liveEvents.length];
  streamCursor += 1;
  return {
    ...event,
    // Ensure each streamed emission has a unique key-safe id for UI rendering.
    id: `${event.id}-stream-${streamCursor}`,
  };
}
