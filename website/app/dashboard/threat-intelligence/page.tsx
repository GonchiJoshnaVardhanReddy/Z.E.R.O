'use client';

import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThreatIntelligenceOverviewData } from '@/lib/types';

export default function ThreatIntelligenceOverviewPage() {
  const [data, setData] = useState<ThreatIntelligenceOverviewData | null>(null);

  useEffect(() => {
    fetch('/api/threat-intelligence')
      .then((response) => response.json())
      .then((json) => {
        if (json.success) setData(json.data);
      });
  }, []);

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <h1 className="text-3xl font-bold cyber-text-gradient">Threat Intelligence Overview</h1>
        <p className="text-slate-500 mt-1">
          SOC-style summary of techniques, persistence vectors, and anomaly spikes
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-5 lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Unknown behavior frequency trend</h2>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={data?.unknownBehaviorFrequencyTrend ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.2)" />
              <XAxis dataKey="window" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="unknownRate" stroke="hsl(var(--chart-1))" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-panel p-5">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Most common persistence vector</h2>
          <p className="text-sm text-slate-700">
            {data?.mostCommonPersistenceVector ?? 'No persistence vector available yet.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Top detected techniques today</h2>
          <div className="space-y-2">
            {(data?.topDetectedTechniquesToday ?? []).map((item) => (
              <div key={item.techniqueId} className="rounded-2xl border border-slate-200 p-3 bg-white/65">
                <p className="text-sm font-semibold text-slate-900">
                  {item.techniqueId} {item.techniqueName}
                </p>
                <p className="text-xs text-slate-600 mt-1">Detections: {item.count}</p>
              </div>
            ))}
            {(data?.topDetectedTechniquesToday ?? []).length === 0 && (
              <p className="text-sm text-slate-500">No technique detections yet.</p>
            )}
          </div>
        </div>

        <div className="glass-panel p-5">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Emerging execution pattern clusters</h2>
          <div className="space-y-2">
            {(data?.emergingExecutionPatternClusters ?? []).map((cluster) => (
              <div key={cluster.label} className="rounded-2xl border border-slate-200 p-3 bg-white/65">
                <p className="text-sm font-semibold text-slate-900">{cluster.label}</p>
                <p className="text-xs text-slate-600 mt-1">Growth: +{cluster.growth}%</p>
                <span
                  className={`inline-block mt-2 text-[11px] px-2 py-1 rounded-full ${
                    cluster.risk === 'critical'
                      ? 'bg-red-500/15 text-red-700'
                      : cluster.risk === 'high'
                        ? 'bg-orange-500/15 text-orange-700'
                        : 'bg-amber-500/15 text-amber-700'
                  }`}
                >
                  {cluster.risk.toUpperCase()} RISK
                </span>
              </div>
            ))}
            {(data?.emergingExecutionPatternClusters ?? []).length === 0 && (
              <p className="text-sm text-slate-500">No emerging clusters available yet.</p>
            )}
          </div>
        </div>
      </div>

      <div className="glass-panel p-5">
        <h2 className="text-lg font-semibold text-slate-900 mb-3">High-risk anomaly spikes</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(data?.highRiskAnomalySpikes ?? []).map((spike) => (
            <div key={`${spike.time}-${spike.sampleId}`} className="rounded-2xl border border-red-200 bg-red-50/70 p-3">
              <p className="text-sm font-semibold text-red-700">{spike.time}</p>
              <p className="text-xs text-red-600 mt-1">Sample {spike.sampleId}</p>
              <p className="text-xs text-red-600 mt-1">Anomaly {spike.score}</p>
            </div>
          ))}
          {(data?.highRiskAnomalySpikes ?? []).length === 0 && (
            <p className="text-sm text-slate-500">No high-risk anomaly spikes detected yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
