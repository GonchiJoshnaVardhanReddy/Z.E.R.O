import {
  PredictResponse,
  RetrieveIntelResponse,
  RetrievedIntelligenceMatch,
  SampleAnalysis,
} from '@/lib/types';
import { retrieveThreatIntel } from '@/lib/server/intel-vector-store';

export function retrieveIntelForBehaviorText(behaviorText: string): RetrieveIntelResponse {
  const matches = retrieveThreatIntel(behaviorText, 5);
  return {
    behavior_text: behaviorText,
    matches,
    top_similar_behaviors: matches.map((item) => item.matched_behavior),
    matched_malware_families: Array.from(new Set(matches.map((item) => item.similar_family))),
    matched_attack_techniques: Array.from(new Set(matches.map((item) => item.matched_attack_technique))),
  };
}

export function attachRetrievedIntelligenceToPrediction(
  prediction: PredictResponse,
  behaviorText: string
): PredictResponse {
  const intel = retrieveIntelForBehaviorText(behaviorText);
  return {
    ...prediction,
    retrieved_intelligence: intel.matches,
  };
}

export function summarizeThreatIntelCorrelation(matches: RetrievedIntelligenceMatch[]): string[] {
  if (matches.length === 0) {
    return ['No high-confidence threat-intelligence correlation was found for this sample.'];
  }
  return matches.slice(0, 3).map((item) => {
    return `Execution pattern correlates with ${item.similar_family} behavior (${item.matched_attack_technique}) from ${item.reference_source} at ${item.similarity_score}% similarity.`;
  });
}

export function buildRagReasoning(
  baseReasoning: string,
  timeline: Array<{ action: string; details: string }>,
  matches: RetrievedIntelligenceMatch[]
): string {
  if (matches.length === 0) return baseReasoning;
  const top = matches[0];
  const timelineLine = timeline.slice(0, 2).map((event) => event.action).join(' -> ');
  return `${baseReasoning} Retrieved threat intelligence indicates similarity to ${top.similar_family} behavior (${top.matched_attack_technique}) from ${top.reference_source}. Timeline progression (${timelineLine}) reinforces this correlation at ${top.similarity_score}% semantic similarity.`;
}

export function boostAttackMapping(
  existing: string[],
  matches: RetrievedIntelligenceMatch[]
): string[] {
  const retrieved = matches.map((item) => item.matched_attack_technique);
  return Array.from(new Set([...existing, ...retrieved]));
}

export function calculateZeroDayConfidenceBoost(matches: RetrievedIntelligenceMatch[]): number {
  if (matches.length === 0) return 0;
  const avgBoost = matches.reduce((sum, item) => sum + item.confidence_boost, 0) / matches.length;
  return Number(Math.min(15, avgBoost).toFixed(1));
}

export function buildBehaviorTextFromAnalysis(analysis: SampleAnalysis): string {
  return [
    analysis.behaviorSummary,
    ...analysis.apiCallSequence.map((item) => item.call),
    ...analysis.registryActivity.map((item) => item.key),
    ...analysis.networkBeaconing.map((item) => item.destination),
  ].join(' ');
}
