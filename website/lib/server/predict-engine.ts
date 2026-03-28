import { PredictRequestPayload, PredictResponse } from '@/lib/types';

const behaviorToTechnique: Array<{ pattern: RegExp; behavior: string; technique: string }> = [
  {
    pattern: /inject|createremotethread|writeprocessmemory/i,
    behavior: 'process injection detected',
    technique: 'T1055',
  },
  {
    pattern: /registry|run key|autorun|regsetvalue/i,
    behavior: 'registry persistence established',
    technique: 'T1547',
  },
  {
    pattern: /beacon|c2|command|control|winhttp|https|tls|dns/i,
    behavior: 'outbound command-and-control beaconing',
    technique: 'T1071',
  },
  {
    pattern: /scheduled task|schtasks/i,
    behavior: 'scheduled task persistence attempt observed',
    technique: 'T1053',
  },
  {
    pattern: /startup folder/i,
    behavior: 'startup folder modification detected',
    technique: 'T1547.001',
  },
  {
    pattern: /token|uac|elevation|privilege/i,
    behavior: 'privilege escalation indicator observed',
    technique: 'T1134',
  },
  {
    pattern: /credential|lsass|cryptunprotectdata/i,
    behavior: 'credential access indicator observed',
    technique: 'T1003',
  },
];

function clampScore(score: number): number {
  return Math.max(0, Math.min(1, Number(score.toFixed(2))));
}

function parseSignals(payload: PredictRequestPayload): string[] {
  return [
    ...(payload.process_activity ?? []),
    ...(payload.api_calls ?? []),
    ...(payload.file_writes ?? []),
    ...(payload.registry_edits ?? []),
    ...(payload.network_connections ?? []),
    ...(payload.execution_log ?? []),
  ];
}

export function runPredictModel(payload: PredictRequestPayload): PredictResponse {
  const signals = parseSignals(payload);
  if (signals.length === 0) {
    throw new Error('At least one behavioral execution log signal is required.');
  }

  const lowered = signals.join(' ').toLowerCase();
  const matchedBehaviors: string[] = [];
  const mappedTechniques = new Set<string>();
  let severityPoints = 0;

  for (const rule of behaviorToTechnique) {
    if (rule.pattern.test(lowered)) {
      matchedBehaviors.push(rule.behavior);
      mappedTechniques.add(rule.technique);
    }
  }

  if (/inject|credential|c2|beacon|uac|lsass|persistence/.test(lowered)) severityPoints += 3;
  if (/registry|run|autorun|scheduled task|startup/.test(lowered)) severityPoints += 2;
  if (/https|tls|dns|network|socket|winhttp/.test(lowered)) severityPoints += 2;
  if (/powershell|encoded|obfuscat|unpack|dll/.test(lowered)) severityPoints += 2;
  severityPoints += Math.min(3, Math.floor(signals.length / 3));

  const anomaly = clampScore(0.22 + severityPoints * 0.08);
  let prediction: PredictResponse['prediction'] = 'benign';
  if (anomaly >= 0.72) prediction = 'unknown malware';
  else if (anomaly >= 0.45) prediction = 'known malware';

  const confidenceBase =
    prediction === 'unknown malware' ? 0.74 : prediction === 'known malware' ? 0.68 : 0.83;
  const confidence = clampScore(confidenceBase + matchedBehaviors.length * 0.03);

  return {
    prediction,
    confidence,
    anomaly_score: anomaly,
    behaviors:
      matchedBehaviors.length > 0
        ? matchedBehaviors.slice(0, 6)
        : ['low-risk execution profile observed'],
    attack_mapping: Array.from(mappedTechniques).slice(0, 8),
  };
}
