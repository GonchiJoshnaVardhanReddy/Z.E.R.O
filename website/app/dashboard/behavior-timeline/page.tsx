'use client';

import { useEffect, useMemo, useState } from 'react';
import { Sample, TimelineEvent } from '@/lib/types';

export default function BehaviorTimelinePage() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [sampleId, setSampleId] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | TimelineEvent['severity']>('all');
  const [tacticFilter, setTacticFilter] = useState<'all' | string>('all');
  const [zoom, setZoom] = useState(100);
  const [events, setEvents] = useState<TimelineEvent[]>([]);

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
    fetch(`/api/timeline/${sampleId}`)
      .then((response) => response.json())
      .then((json) => {
        if (json.success) {
          setEvents(json.data.events);
        }
      });
  }, [sampleId]);

  const filtered = useMemo(() => {
    const bySeverity =
      severityFilter === 'all' ? events : events.filter((event) => event.severity === severityFilter);
    const byTactic =
      tacticFilter === 'all'
        ? bySeverity
        : bySeverity.filter((event) => event.tacticCategory === tacticFilter);
    const visibleCount = Math.max(2, Math.round((zoom / 100) * byTactic.length));
    return byTactic.slice(0, visibleCount);
  }, [events, severityFilter, tacticFilter, zoom]);

  const tacticCategories = useMemo(() => {
    const categories = new Set<string>();
    for (const event of events) {
      if (event.tacticCategory) categories.add(event.tacticCategory);
    }
    return Array.from(categories);
  }, [events]);

  return (
    <div className="space-y-6 max-w-7xl min-w-0">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold cyber-text-gradient">Behavior Timeline Viewer</h1>
        <p className="text-slate-500 mt-1">
          Interactive chronological execution stream with zoom and filtering
        </p>
      </div>

      <div className="glass-panel p-4 flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
        <select
          value={sampleId}
          onChange={(event) => setSampleId(event.target.value)}
          className="w-full md:w-auto rounded-2xl border border-slate-200 px-3 py-2 text-sm"
        >
          {samples.length === 0 && <option value="">No samples ingested yet</option>}
          {samples.map((sample) => (
            <option key={sample.id} value={sample.id}>
              {sample.id} • {sample.name}
            </option>
          ))}
        </select>
        <select
          value={severityFilter}
          onChange={(event) => setSeverityFilter(event.target.value as typeof severityFilter)}
          className="w-full md:w-auto rounded-2xl border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="all">All severities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
        <select
          value={tacticFilter}
          onChange={(event) => setTacticFilter(event.target.value)}
          className="w-full md:w-auto rounded-2xl border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="all">All ATT&CK tactics</option>
          {tacticCategories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <div className="flex-1">
          <label className="text-xs text-slate-500">Timeline zoom ({zoom}%)</label>
          <input
            type="range"
            min={20}
            max={100}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-full"
          />
        </div>
      </div>

      <div className="space-y-4">
        {filtered.length === 0 && (
          <div className="glass-panel p-8 text-center text-slate-500">
            No timeline events available yet.
          </div>
        )}
        {filtered.map((event, idx) => (
          <div key={event.id} className="glass-panel panel-overlay p-4 border-l-4 border-blue-500/50">
            <div className="flex items-start gap-4">
              <div className="flex flex-col items-center">
                <div className="w-3 h-3 rounded-full bg-blue-500" />
                {idx < filtered.length - 1 && <div className="w-0.5 h-16 bg-slate-300/70 mt-2" />}
              </div>
              <div className="flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                  <code className="text-xs font-mono text-slate-500 break-all">{event.timestamp}</code>
                  <span
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      event.severity === 'critical'
                        ? 'bg-red-500/20 text-red-700'
                        : event.severity === 'high'
                          ? 'bg-orange-500/20 text-orange-700'
                          : event.severity === 'medium'
                            ? 'bg-yellow-500/20 text-yellow-700'
                            : 'bg-green-500/20 text-green-700'
                    }`}
                  >
                    {event.severity.toUpperCase()}
                  </span>
                </div>
                <p className="text-sm font-mono text-slate-900">{event.category}</p>
                <p className="text-sm text-slate-700 mt-1">{event.action}</p>
                <p className="text-xs text-slate-500 mt-1">{event.details}</p>
                {event.mitreTechniqueId && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="text-[11px] px-2 py-1 rounded-full bg-purple-500/15 text-purple-700">
                      {event.mitreTechniqueId} {event.mitreTechniqueName}
                    </span>
                    {event.tacticCategory && (
                      <span className="text-[11px] px-2 py-1 rounded-full bg-blue-500/15 text-blue-700">
                        {event.tacticCategory}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
