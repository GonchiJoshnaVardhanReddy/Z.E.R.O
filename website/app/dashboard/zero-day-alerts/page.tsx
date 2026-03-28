'use client';

import { AlertCard } from '@/components/dashboard/alert-card';
import { useEffect, useMemo, useState } from 'react';
import { ZeroDayAlert } from '@/lib/types';

export default function ZeroDayAlertsPage() {
  const [alerts, setAlerts] = useState<ZeroDayAlert[]>([]);
  const [severityFilter, setSeverityFilter] = useState<'all' | ZeroDayAlert['severity']>('all');

  useEffect(() => {
    fetch('/api/alerts')
      .then((response) => response.json())
      .then((json) => {
        if (json.success) setAlerts(json.data);
      });
  }, []);

  const filteredAlerts = useMemo(() => {
    return severityFilter === 'all'
      ? alerts
      : alerts.filter((alert) => alert.severity === severityFilter);
  }, [alerts, severityFilter]);

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <h1 className="text-3xl font-bold cyber-text-gradient">Zero-Day Alert Center</h1>
        <p className="text-slate-500 mt-1">Unknown malware alerts with severity triage overlays</p>
      </div>

      <div className="glass-panel p-4 flex flex-wrap gap-2">
        {(['all', 'low', 'medium', 'high', 'critical'] as const).map((severity) => (
          <button
            key={severity}
            onClick={() => setSeverityFilter(severity)}
            className={`px-4 py-2 rounded-2xl text-sm ${
              severityFilter === severity
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {severity.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredAlerts.map((alert) => (
          <AlertCard
            key={alert.id}
            severity={alert.severity}
            title="Unknown malware behavioral alert"
            behaviorSummary={alert.behaviorSummary}
            confidence={alert.confidence}
            timestamp={alert.createdAt}
            sampleHash={alert.sampleHash}
            timelineSnapshot={alert.timelineSnapshot}
            recommendedAction={alert.recommendedAction}
          />
        ))}
        {filteredAlerts.length === 0 && (
          <div className="glass-panel p-8 text-center text-slate-500">
            No alerts for the selected severity filter.
          </div>
        )}
      </div>

      <div className="glass-panel panel-overlay p-5">
        <h2 className="text-lg font-semibold text-slate-900 mb-3">Recommended analyst action workflow</h2>
        <ol className="text-sm text-slate-700 space-y-2 list-decimal list-inside">
          <li>Validate execution timeline against endpoint telemetry.</li>
          <li>Correlate ATT&CK techniques with existing campaign indicators.</li>
          <li>Isolate high and critical endpoints and issue IOC containment rules.</li>
          <li>Escalate unknown suspicious behavior for reverse engineering.</li>
        </ol>
      </div>
    </div>
  );
}
