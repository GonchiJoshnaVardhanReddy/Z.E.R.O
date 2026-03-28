'use client';

import { Brain, CheckCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ExplainabilityResult, Sample } from '@/lib/types';

export default function ExplainabilityPage() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [sampleId, setSampleId] = useState('');
  const [result, setResult] = useState<ExplainabilityResult | null>(null);

  useEffect(() => {
    fetch('/api/samples?limit=30')
      .then((response) => response.json())
      .then((json) => {
        if (json.success) {
          setSamples(json.data);
          setSampleId((prev) => prev || json.data[0]?.id || '');
        }
      });
  }, []);

  useEffect(() => {
    if (!sampleId) return;
    fetch(`/api/explanation/${sampleId}`)
      .then((response) => response.json())
      .then((json) => {
        if (json.success) setResult(json.data);
      });
  }, [sampleId]);

  const confidence = useMemo(() => result?.confidence ?? 0, [result]);

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-3xl font-bold cyber-text-gradient">Explainability Engine Panel</h1>
        <p className="text-slate-500 mt-1">
          Natural-language reasoning generated from behavioral embeddings
        </p>
      </div>

      <div className="glass-panel p-4">
        <label className="text-xs text-slate-500">Sample selector</label>
        <select
          value={sampleId}
          onChange={(event) => setSampleId(event.target.value)}
          className="mt-1 w-full md:w-96 rounded-2xl border border-slate-200 px-3 py-2 text-sm"
        >
          {samples.length === 0 && <option value="">No samples ingested yet</option>}
          {samples.map((sample) => (
            <option key={sample.id} value={sample.id}>
              {sample.id} • {sample.name}
            </option>
          ))}
        </select>
      </div>

      <div className="glass-panel panel-overlay p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Brain className="w-5 h-5 text-purple-600" />
          Analysis: {sampleId}
        </h2>

        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-slate-700">Confidence meter</span>
            <span className="text-2xl font-bold text-blue-600">{confidence}%</span>
          </div>
          <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
              style={{ width: `${confidence}%` }}
            />
          </div>
        </div>

        <div className="space-y-4 mb-6">
          <h3 className="text-sm font-semibold text-slate-700">Behavioral reasoning</h3>
          <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
            <p>{result?.reasoning}</p>
            <ul className="space-y-2 ml-4">
              {(result?.topBehaviors ?? []).map((behavior) => (
                <li key={behavior} className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>{behavior}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="glass-panel bg-orange-500/8 border-l-4 border-orange-500/40 p-4">
          <h3 className="text-sm font-semibold text-orange-700 mb-2">Detected attack intent summary</h3>
          <p className="text-sm text-orange-900/85">
            {result?.attackIntentSummary}
          </p>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Related Threat Intelligence</h3>
          <div className="space-y-3">
            {(result?.relatedThreatIntelligence ?? []).length > 0 ? (
              (result?.relatedThreatIntelligence ?? []).map((item) => (
                <div key={item.id} className="rounded-2xl border border-slate-200 bg-white/60 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">{item.similar_family}</p>
                    <span className="text-xs text-slate-600">{item.similarity_score}% similarity</span>
                  </div>
                  <p className="text-xs text-slate-700 mt-2">{item.matched_behavior}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {item.matched_attack_technique} • {item.reference_source}
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white/60 p-3 text-sm text-slate-600">
                No related intelligence correlations available for this sample.
              </div>
            )}
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">
            Top Contributing Behavioral Signals
          </h3>
          <div className="space-y-3">
            {(result?.featureImportance ?? []).map((item) => (
              <div key={item.feature}>
                <div className="flex items-center justify-between text-xs text-slate-700 mb-1">
                  <span>{item.feature}</span>
                  <span>{item.importance}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full ${
                      item.severity === 'critical'
                        ? 'bg-red-500'
                        : item.severity === 'high'
                          ? 'bg-orange-500'
                          : item.severity === 'medium'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                    }`}
                    style={{ width: `${item.importance}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
