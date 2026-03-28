'use client';

import { useEffect, useMemo, useState } from 'react';
import { Package, AlertTriangle, Zap, TrendingUp, BarChart3 } from 'lucide-react';
import { MetricTile } from '@/components/dashboard/metric-tile';
import { AlertCard } from '@/components/dashboard/alert-card';
import { LiveTelemetryEvent, ZeroDayAlert } from '@/lib/types';
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useMetrics } from '@/lib/hooks/useMetrics';

export default function OverviewPage() {
  const { data: metrics } = useMetrics(6000);
  const [alerts, setAlerts] = useState<ZeroDayAlert[]>([]);
  const [liveEvents, setLiveEvents] = useState<LiveTelemetryEvent[]>([]);

  useEffect(() => {
    fetch('/api/alerts')
      .then((response) => response.json())
      .then((json) => {
        if (json.success) setAlerts(json.data);
      });

    const source = new EventSource('/api/ws');
    source.onmessage = (event) => {
      const payload = JSON.parse(event.data) as { type: string; data?: LiveTelemetryEvent };
      if (payload.type === 'log' && payload.data) {
        setLiveEvents((prev) => [payload.data!, ...prev].slice(0, 100));
      }
    };

    return () => {
      source.close();
    };
  }, []);

  const behaviorDistribution = useMemo(() => {
    const total = Math.max(1, metrics?.totalSamplesAnalyzed ?? 0);
    const unknown = metrics?.unknownThreats ?? 0;
    const known = metrics?.detectedMalware ?? 0;
    const benign = Math.max(0, total - unknown - known);
    return [
      { name: 'Unknown', value: Math.round((unknown / total) * 100), fill: '#ef4444' },
      { name: 'Known', value: Math.round((known / total) * 100), fill: '#f59e0b' },
      { name: 'Benign', value: Math.round((benign / total) * 100), fill: '#10b981' },
    ].filter((entry) => entry.value > 0 || total === 1);
  }, [metrics]);

  return (
    <div className="space-y-6 max-w-7xl min-w-0">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold cyber-text-gradient">Overview Dashboard</h1>
        <p className="text-slate-500 mt-1">
          Real-time malware detection and explainable analytics intelligence
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricTile
          label="Total Samples Analyzed"
          value={metrics?.totalSamplesAnalyzed ?? 0}
          icon={<Package />}
          trend={{ value: 14, direction: 'up' }}
          colorClass="blue"
        />
        <MetricTile
          label="Detected Malware"
          value={metrics?.detectedMalware ?? 0}
          icon={<AlertTriangle />}
          trend={{ value: 8, direction: 'up' }}
          colorClass="red"
        />
        <MetricTile
          label="Unknown Threats"
          value={metrics?.unknownThreats ?? 0}
          icon={<TrendingUp />}
          trend={{ value: 2, direction: 'down' }}
          colorClass="purple"
        />
        <MetricTile
          label="Zero-Day Alerts"
          value={metrics?.zeroDayAlerts ?? 0}
          icon={<AlertTriangle />}
          trend={{ value: 5, direction: 'up' }}
          colorClass="orange"
        />
        <MetricTile
          label="Active Sandbox Streams"
          value={metrics?.activeSandboxStreams ?? 0}
          icon={<Zap />}
          colorClass="teal"
        />
      </div>

      <div className="glass-panel p-4">
        <p className="text-sm text-slate-600">
          Anomaly score interpretation: <strong>0–30 benign</strong>, <strong>30–70 suspicious</strong>,{' '}
          <strong>70–100 zero-day risk</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel panel-overlay p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Weekly anomaly trend</h2>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={metrics?.trend ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(229, 231, 235, 0.4)" />
              <XAxis dataKey="week" stroke="rgba(107, 114, 128, 0.6)" style={{ fontSize: '12px' }} />
              <YAxis stroke="rgba(107, 114, 128, 0.6)" style={{ fontSize: '12px' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: '1px solid rgba(229, 231, 235, 0.8)',
                  borderRadius: '8px',
                }}
                labelStyle={{ color: '#2d2d2d' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="anomaly"
                stroke="hsl(var(--chart-1))"
                name="Avg anomaly score"
                strokeWidth={3}
              />
              <Line
                type="monotone"
                dataKey="unknown"
                stroke="hsl(var(--chart-4))"
                name="Unknown threats"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-panel panel-overlay p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Behavior distribution</h2>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
                <Pie
                  data={behaviorDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name} ${value}%`}
                  outerRadius={70}
                  fill="#8884d8"
                  dataKey="value"
                >
                {behaviorDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: '1px solid rgba(229, 231, 235, 0.8)',
                  borderRadius: '8px',
                }}
                labelStyle={{ color: '#2d2d2d' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Recent suspicious samples</h2>
          {alerts.map((alert) => (
            <AlertCard
              key={alert.id}
              severity={alert.severity}
              title="Anomalous sample behavior detected"
              behaviorSummary={alert.behaviorSummary}
              confidence={alert.confidence}
              timestamp={alert.createdAt}
              sampleHash={alert.sampleHash}
              timelineSnapshot={alert.timelineSnapshot}
              recommendedAction={alert.recommendedAction}
            />
          ))}
          {alerts.length === 0 && (
            <div className="glass-panel p-6 text-sm text-slate-500">
              No alerts yet. Ingest telemetry to generate detections.
            </div>
          )}
        </div>

        <div className="glass-panel panel-overlay p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Live ingestion activity</h2>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {liveEvents.map((activity) => (
              <div key={activity.id} className="pb-3 border-b border-gray-200 last:border-0">
                <p className="text-xs text-gray-500">{new Date(activity.timestamp).toLocaleTimeString()}</p>
                <p className="text-sm text-gray-700 mt-1">{activity.message}</p>
              </div>
            ))}
            {liveEvents.length === 0 && (
              <p className="text-sm text-slate-500">No live ingestion events yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
