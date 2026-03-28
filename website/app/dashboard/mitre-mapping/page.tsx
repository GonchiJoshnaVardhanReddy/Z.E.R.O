'use client';

import { useEffect, useMemo, useState } from 'react';
import { AttackMap, Sample } from '@/lib/types';

export default function MitreMappingPage() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [sampleId, setSampleId] = useState('');
  const [attackMap, setAttackMap] = useState<AttackMap | null>(null);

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
    fetch(`/api/attack-map/${sampleId}`)
      .then((response) => response.json())
      .then((json) => {
        if (json.success) setAttackMap(json.data);
      });
  }, [sampleId]);

  const heatmapRows = useMemo(() => {
    return attackMap?.heatmap ?? [];
  }, [attackMap]);

  return (
    <div className="space-y-6 max-w-7xl min-w-0">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold cyber-text-gradient">MITRE ATT&CK Mapping</h1>
        <p className="text-slate-500 mt-1">Detected ATT&CK techniques and confidence heatmap</p>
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

      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80">
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">Technique ID</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">Technique Name</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">Tactic Category</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">Confidence Score</th>
              </tr>
            </thead>
            <tbody>
              {(attackMap?.techniques ?? []).length === 0 && (
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-500" colSpan={4}>
                    No ATT&CK mapping available yet.
                  </td>
                </tr>
              )}
              {(attackMap?.techniques ?? []).map((row) => (
                <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors">
                  <td className="px-6 py-4 text-sm font-mono text-blue-600 whitespace-nowrap">{row.id}</td>
                  <td className="px-6 py-4 text-sm text-slate-700">{row.name}</td>
                  <td className="px-6 py-4 text-sm text-slate-700 whitespace-nowrap">{row.tactic}</td>
                  <td className="px-6 py-4 text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            row.confidence >= 90 ? 'bg-red-500' :
                            row.confidence >= 80 ? 'bg-orange-500' :
                            'bg-yellow-500'
                          }`}
                          style={{ width: `${row.confidence}%` }}
                        />
                      </div>
                      <span className="text-slate-600">{row.confidence}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-panel panel-overlay p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">ATT&CK heatmap matrix</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {heatmapRows.map((cell) => (
            <div
              key={`${cell.tactic}-${cell.techniqueId}`}
              className="rounded-2xl p-3 border border-slate-200"
              style={{
                background:
                  cell.confidence >= 90
                    ? 'rgba(239,68,68,0.16)'
                    : cell.confidence >= 80
                      ? 'rgba(249,115,22,0.16)'
                      : 'rgba(59,130,246,0.16)',
              }}
            >
              <p className="text-xs font-semibold text-slate-800">{cell.techniqueId}</p>
              <p className="text-[11px] text-slate-600 mt-1">{cell.tactic}</p>
              <p className="text-xs mt-1 text-slate-800">{cell.confidence}%</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
