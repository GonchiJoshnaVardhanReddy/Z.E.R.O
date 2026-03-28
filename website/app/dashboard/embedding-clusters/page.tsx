'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmbeddingClusterPayload, EmbeddingPoint } from '@/lib/types';

export default function EmbeddingClustersPage() {
  const [payload, setPayload] = useState<EmbeddingClusterPayload | null>(null);
  const [hovered, setHovered] = useState<EmbeddingPoint | null>(null);

  useEffect(() => {
    fetch('/api/clusters')
      .then((response) => response.json())
      .then((json) => {
        if (json.success) setPayload(json.data);
      });
  }, []);

  const grouped = useMemo(() => {
    const map = new Map<string, EmbeddingPoint[]>();
    for (const point of payload?.points ?? []) {
      const current = map.get(point.cluster) ?? [];
      current.push(point);
      map.set(point.cluster, current);
    }
    return Array.from(map.entries());
  }, [payload]);

  const clusterColor = (cluster: string) => {
    if (cluster === 'cl-out') return '#dc2626';
    if (cluster === 'cl-a') return 'hsl(var(--chart-1))';
    if (cluster === 'cl-b') return 'hsl(var(--chart-2))';
    return 'hsl(var(--chart-3))';
  };

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <h1 className="text-3xl font-bold cyber-text-gradient">Embedding Cluster Visualizer</h1>
        <p className="text-slate-500 mt-1">
          2D projection of behavioral embeddings with outlier investigation
        </p>
      </div>

      <div className="glass-panel border border-red-200 bg-red-50/70 p-4">
        <p className="text-sm font-semibold text-red-700">
          Potential Zero-Day Behavioral Cluster Detected
        </p>
        <p className="text-xs text-red-600 mt-1">
          Isolated unknown samples exhibit low similarity to known malware family manifolds.
        </p>
      </div>

      <div className="glass-panel panel-overlay p-6">
        {(payload?.points ?? []).length === 0 && (
          <p className="text-sm text-slate-500 mb-4">No embedding points available yet.</p>
        )}
        <ResponsiveContainer width="100%" height={500}>
          <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
            <XAxis dataKey="x" type="number" stroke="rgba(148, 163, 184, 0.5)" />
            <YAxis type="number" dataKey="y" stroke="rgba(148, 163, 184, 0.5)" />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(15, 20, 35, 0.9)',
                border: '1px solid rgba(139, 92, 246, 0.3)',
                borderRadius: '8px',
              }}
              cursor={{ strokeDasharray: '3 3' }}
            />
            <Legend />
            {grouped.map(([cluster, points]) => (
              <Scatter
                key={cluster}
                name={cluster === 'cl-out' ? 'Unknown outliers' : `Known family ${cluster}`}
                data={points}
                fill={clusterColor(cluster)}
                onMouseOver={(event) => {
                  if (event && typeof event === 'object' && 'payload' in event) {
                    setHovered((event as { payload: EmbeddingPoint }).payload);
                  }
                }}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {(payload?.clusters ?? []).map((cluster) => (
          <div key={cluster.id} className="glass-panel p-4">
            <p className="text-sm font-semibold text-slate-700">{cluster.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-2">{cluster.count}</p>
            <p className="text-xs text-slate-500 mt-1">{cluster.family}</p>
          </div>
        ))}
      </div>

      {hovered && (
        <div className="glass-panel p-4">
          <h3 className="text-sm font-semibold text-slate-700">Hovered sample metadata</h3>
          <p className="text-sm text-slate-600 mt-2">
            {hovered.sampleId} • family {hovered.family} • anomaly {hovered.anomalyScore}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Coordinates ({hovered.x.toFixed(2)}, {hovered.y.toFixed(2)})
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Cluster similarity score: {(hovered.similarityScore * 100).toFixed(0)}%
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Nearest known family: {hovered.nearestKnownFamily}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Outlier confidence: {hovered.outlierConfidence}%
          </p>
        </div>
      )}
    </div>
  );
}
