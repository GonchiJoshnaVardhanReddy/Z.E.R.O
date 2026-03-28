import {
  AddIntelEntryRequestPayload,
  RetrievedIntelligenceMatch,
  ThreatIntelVectorEntry,
} from '@/lib/types';

const EMBEDDING_DIM = 24;

const seedEntries: Array<Omit<ThreatIntelVectorEntry, 'id' | 'embedding'>> = [
  {
    behavior_summary:
      'Loader-stage execution with process injection into rundll32 followed by registry autorun persistence and encrypted C2 beaconing.',
    malware_family: 'Emotet',
    attack_technique: 'T1055',
    reference_source: 'Mandiant threat report',
  },
  {
    behavior_summary:
      'PowerShell downloader establishes startup folder persistence and periodic HTTPS callback to external infrastructure.',
    malware_family: 'Qakbot',
    attack_technique: 'T1547.001',
    reference_source: 'CISA malware advisory',
  },
  {
    behavior_summary:
      'Credential dumping activity using LSASS memory access with command-and-control over web protocols.',
    malware_family: 'TrickBot',
    attack_technique: 'T1003',
    reference_source: 'MITRE ATT&CK evaluations',
  },
  {
    behavior_summary:
      'Scheduled task creation after unpacking stage with stealthy command polling over TLS channels.',
    malware_family: 'DarkGate',
    attack_technique: 'T1053',
    reference_source: 'Unit 42 intelligence brief',
  },
  {
    behavior_summary:
      'Registry run key persistence and staged payload transfer with suspicious DNS and HTTPS beacon patterns.',
    malware_family: 'IcedID',
    attack_technique: 'T1547',
    reference_source: 'CrowdStrike intel feed',
  },
  {
    behavior_summary:
      'UAC bypass indicators with token manipulation and process spawning chain suggest privilege escalation attempt.',
    malware_family: 'RedLine',
    attack_technique: 'T1134',
    reference_source: 'SOC internal hunting playbook',
  },
];

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function hashToken(token: string): number {
  let hash = 0;
  for (let i = 0; i < token.length; i += 1) {
    hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function generateEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  for (const token of tokens) {
    const idx = hashToken(token) % EMBEDDING_DIM;
    vector[idx] += 1 + (token.length % 4) * 0.15;
  }
  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => Number((value / magnitude).toFixed(6)));
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let aNorm = 0;
  let bNorm = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    dot += a[i] * b[i];
    aNorm += a[i] * a[i];
    bNorm += b[i] * b[i];
  }
  const denom = Math.sqrt(aNorm) * Math.sqrt(bNorm);
  if (!denom) return 0;
  return dot / denom;
}

let threatIntelVectors: ThreatIntelVectorEntry[] = seedEntries.map((entry) => ({
  ...entry,
  id: createId('intel'),
  embedding: generateEmbedding(entry.behavior_summary),
}));

export function listThreatIntelEntries(): ThreatIntelVectorEntry[] {
  return threatIntelVectors;
}

export function addThreatIntelEntry(payload: AddIntelEntryRequestPayload): ThreatIntelVectorEntry {
  const entry: ThreatIntelVectorEntry = {
    id: createId('intel'),
    behavior_summary: payload.behavior_summary,
    malware_family: payload.malware_family,
    attack_technique: payload.attack_technique,
    reference_source: payload.reference_source,
    embedding: generateEmbedding(payload.behavior_summary),
  };
  threatIntelVectors = [entry, ...threatIntelVectors];
  return entry;
}

export function retrieveThreatIntel(behaviorText: string, limit = 5): RetrievedIntelligenceMatch[] {
  const queryEmbedding = generateEmbedding(behaviorText);
  return threatIntelVectors
    .map((entry) => {
      const similarity = cosineSimilarity(queryEmbedding, entry.embedding);
      const score = Number((Math.max(0, similarity) * 100).toFixed(1));
      return {
        id: entry.id,
        similar_family: entry.malware_family,
        matched_behavior: entry.behavior_summary,
        matched_attack_technique: entry.attack_technique,
        similarity_score: score,
        confidence_boost: Number((Math.max(0, similarity) * 12).toFixed(1)),
        reference_source: entry.reference_source,
      } as RetrievedIntelligenceMatch;
    })
    .sort((a, b) => b.similarity_score - a.similarity_score)
    .slice(0, Math.max(1, Math.min(10, limit)));
}
