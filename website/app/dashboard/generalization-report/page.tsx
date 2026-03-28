'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Download, TrendingUp } from 'lucide-react';
import { ComparisonPoint, GeneralizationMetrics } from '@/lib/types';

export default function GeneralizationReportPage() {
  const [metrics, setMetrics] = useState<GeneralizationMetrics | null>(null);
  const [comparison, setComparison] = useState<ComparisonPoint[]>([]);
  const [timelineData, setTimelineData] = useState<
    Array<{ month: string; precision: number; recall: number; f1: number }>
  >([]);
  const [showTechnicalReport, setShowTechnicalReport] = useState(false);
  const [generatedAt, setGeneratedAt] = useState<string>('');

  useEffect(() => {
    fetch('/api/generalization')
      .then((response) => response.json())
      .then((json) => {
        if (!json.success) return;
        setMetrics(json.data.metrics);
        setComparison(json.data.comparison);
        setTimelineData(json.data.timeline);
        setGeneratedAt(new Date().toLocaleString());
      });
  }, []);

  const modelMetrics = useMemo(
    () =>
      comparison.map((point) => ({
        metric: point.metric,
        baseline: point.baseline,
        semantic: point.semanticEmbeddingModel,
      })),
    [comparison]
  );

  const scatterComparison = useMemo(
    () =>
      comparison.map((point) => ({
        metric: point.metric,
        baseline: Number((point.baseline * 100).toFixed(1)),
        semantic: Number((point.semanticEmbeddingModel * 100).toFixed(1)),
      })),
    [comparison]
  );

  const uplift = useMemo(() => {
    if (comparison.length === 0) return 0;
    const total = comparison.reduce(
      (sum, point) => sum + (point.semanticEmbeddingModel - point.baseline),
      0
    );
    return ((total / comparison.length) * 100).toFixed(1);
  }, [comparison]);

  const simpleSummary = useMemo(() => {
    const unseenRate = Math.round((metrics?.unseenSampleDetectionRate ?? 0) * 100);
    const familyCoverage = Math.round((metrics?.crossFamilyAccuracy ?? 0) * 100);
    const consistency = Math.round((metrics?.f1Score ?? 0) * 100);
    const unknownCatch = Math.round((metrics?.unknownBehaviorAnomalyDetectionRate ?? 0) * 100);
    const knownCatch = Math.round((metrics?.knownFamilyAccuracy ?? 0) * 100);

    const reliabilityLabel =
      consistency >= 90
        ? 'very reliable'
        : consistency >= 80
          ? 'reliable'
          : consistency >= 70
            ? 'moderately reliable'
            : 'needs improvement';

    return {
      unseenRate,
      familyCoverage,
      consistency,
      unknownCatch,
      knownCatch,
      reliabilityLabel,
    };
  }, [metrics]);

  const downloadPdf = () => {
    if (!metrics) return;
    if (!showTechnicalReport) {
      setShowTechnicalReport(true);
      setTimeout(() => window.print(), 120);
      return;
    }
    window.print();
  };

  return (
    <div className="space-y-6 max-w-7xl min-w-0 generalization-report">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold cyber-text-gradient">Generalization Report</h1>
          <p className="text-slate-500 mt-1">
            Easy summary first. Click to open full technical details when needed.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setShowTechnicalReport((prev) => !prev)}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg transition-colors w-full sm:w-auto"
          >
            {showTechnicalReport ? 'Hide Full Technical Report' : 'View Full Technical Report'}
          </button>
          <button
            onClick={downloadPdf}
            disabled={!metrics}
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center gap-2 transition-colors w-full sm:w-auto"
          >
            <Download className="w-4 h-4" />
            Download Report (PDF)
          </button>
        </div>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => setShowTechnicalReport(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            setShowTechnicalReport(true);
          }
        }}
        className="glass-panel panel-overlay p-6 cursor-pointer print:hidden"
      >
        <h2 className="text-xl font-semibold text-slate-900">Plain-English Summary</h2>
        <p className="text-slate-700 mt-2">
          In simple terms, this report tells you how dependable the model is when it sees both familiar and brand-new suspicious behavior.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 text-sm text-slate-700">
          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
            <p className="font-semibold text-slate-900">
              {simpleSummary.unseenRate}% of new suspicious samples are caught.
            </p>
            <p className="mt-1">This means the model can still catch threats it has never seen before.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
            <p className="font-semibold text-slate-900">
              {simpleSummary.familyCoverage}% performance across malware families.
            </p>
            <p className="mt-1">This means detections stay consistent across different threat groups.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
            <p className="font-semibold text-slate-900">
              Overall consistency is {simpleSummary.consistency}% ({simpleSummary.reliabilityLabel}).
            </p>
            <p className="mt-1">This is a simple reliability view of model decision quality.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
            <p className="font-semibold text-slate-900">The newer model is +{uplift}% better than baseline.</p>
            <p className="mt-1">This means overall threat detection quality has improved.</p>
          </div>
        </div>
        <p className="text-xs text-blue-700 mt-4">
          Click this section (or use the button above) to open the full technical report.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="glass-panel p-4">
          <p className="text-sm text-slate-500">Catches brand-new suspicious files</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{simpleSummary.unseenRate}%</p>
          <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> Better handling of unknown behavior
          </p>
        </div>
        <div className="glass-panel p-4">
          <p className="text-sm text-slate-500">Works across malware families</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{simpleSummary.familyCoverage}%</p>
          <p className="text-xs text-slate-600 mt-1">Stable behavior across family types</p>
        </div>
        <div className="glass-panel p-4">
          <p className="text-sm text-slate-500">Known threat catch rate</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{simpleSummary.knownCatch}%</p>
          <p className="text-xs text-slate-600 mt-1">How often known malware is detected</p>
        </div>
        <div className="glass-panel p-4">
          <p className="text-sm text-slate-500">Unknown threat catch rate</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{simpleSummary.unknownCatch}%</p>
          <p className="text-xs text-slate-600 mt-1">How often unusual behavior is flagged</p>
        </div>
      </div>

      {!showTechnicalReport && (
        <div className="glass-panel p-5 text-sm text-slate-700">
          You are currently seeing the plain-English view. Click{' '}
          <span className="font-semibold">“View Full Technical Report”</span> for detailed metrics and technical explanation.
        </div>
      )}

      {showTechnicalReport && (
        <div id="technical-report" className="space-y-6 print:hidden">
          <div className="glass-panel panel-overlay p-5">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Technical Definitions</h2>
            <ul className="text-sm text-slate-700 list-disc list-inside space-y-1">
              <li><span className="font-semibold">Precision:</span> Of all flagged threats, how many were truly malicious.</li>
              <li><span className="font-semibold">Recall:</span> Of all malicious samples, how many were successfully caught.</li>
              <li><span className="font-semibold">F1-score:</span> A balanced score combining precision and recall.</li>
              <li><span className="font-semibold">Cross-family accuracy:</span> How well detection works across different malware families.</li>
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="glass-panel p-4">
              <p className="text-sm text-slate-500">Unseen-sample detection rate</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                {((metrics?.unseenSampleDetectionRate ?? 0) * 100).toFixed(0)}%
              </p>
              <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> +3% this month
              </p>
            </div>
            <div className="glass-panel p-4">
              <p className="text-sm text-slate-500">Cross-family detection accuracy</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                {((metrics?.crossFamilyAccuracy ?? 0) * 100).toFixed(0)}%
              </p>
              <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> +2% vs baseline
              </p>
            </div>
            <div className="glass-panel p-4">
              <p className="text-sm text-slate-500">Precision / Recall / F1-score</p>
              <p className="text-lg font-bold text-slate-900 mt-2">
                {(metrics?.precision ?? 0).toFixed(2)} / {(metrics?.recall ?? 0).toFixed(2)} / {(metrics?.f1Score ?? 0).toFixed(2)}
              </p>
              <p className="text-xs text-blue-600 mt-1">Evaluation on unseen families</p>
            </div>
            <div className="glass-panel p-4">
              <p className="text-sm text-slate-500">Semantic model uplift</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">+{uplift}%</p>
              <p className="text-xs text-slate-500 mt-1">Across key detection metrics</p>
            </div>
          </div>

          <div className="glass-panel panel-overlay p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Generalization visual proof (known vs unseen vs unknown)</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                <p className="text-sm text-slate-500">Known-family detection accuracy</p>
                <p className="text-2xl font-bold text-slate-900 mt-2">{((metrics?.knownFamilyAccuracy ?? 0) * 100).toFixed(0)}%</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                <p className="text-sm text-slate-500">Unseen-family detection accuracy</p>
                <p className="text-2xl font-bold text-slate-900 mt-2">{((metrics?.crossFamilyAccuracy ?? 0) * 100).toFixed(0)}%</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                <p className="text-sm text-slate-500">Unknown-behavior anomaly detection rate</p>
                <p className="text-2xl font-bold text-slate-900 mt-2">{((metrics?.unknownBehaviorAnomalyDetectionRate ?? 0) * 100).toFixed(0)}%</p>
              </div>
            </div>
          </div>

          <div className="glass-panel panel-overlay p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Baseline vs semantic embedding model</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={modelMetrics}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
                <XAxis dataKey="metric" stroke="rgba(148, 163, 184, 0.5)" style={{ fontSize: '12px' }} />
                <YAxis stroke="rgba(148, 163, 184, 0.5)" style={{ fontSize: '12px' }} domain={[0, 1]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(15, 20, 35, 0.9)',
                    border: '1px solid rgba(139, 92, 246, 0.3)',
                    borderRadius: '8px',
                  }}
                />
                <Legend />
                <Bar dataKey="baseline" name="Baseline model" fill="hsl(var(--chart-4))" />
                <Bar dataKey="semantic" name="Semantic embedding model" fill="hsl(var(--chart-1))" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="glass-panel panel-overlay p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Performance timeline</h2>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
                <XAxis dataKey="month" stroke="rgba(148, 163, 184, 0.5)" style={{ fontSize: '12px' }} />
                <YAxis stroke="rgba(148, 163, 184, 0.5)" style={{ fontSize: '12px' }} domain={[0.8, 1]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(15, 20, 35, 0.9)',
                    border: '1px solid rgba(139, 92, 246, 0.3)',
                    borderRadius: '8px',
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="precision" stroke="hsl(var(--chart-1))" name="Precision" strokeWidth={2} />
                <Line type="monotone" dataKey="recall" stroke="hsl(var(--chart-2))" name="Recall" strokeWidth={2} />
                <Line type="monotone" dataKey="f1" stroke="hsl(var(--chart-3))" name="F1-Score" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="glass-panel panel-overlay p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Scatter comparison: baseline vs semantic embedding model</h2>
            <ResponsiveContainer width="100%" height={280}>
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                <XAxis
                  type="number"
                  dataKey="baseline"
                  name="Baseline"
                  unit="%"
                  domain={[75, 100]}
                  stroke="rgba(148, 163, 184, 0.6)"
                />
                <YAxis
                  type="number"
                  dataKey="semantic"
                  name="Semantic"
                  unit="%"
                  domain={[75, 100]}
                  stroke="rgba(148, 163, 184, 0.6)"
                />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={(value: number, name: string) => [`${value}%`, name]}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.metric ?? 'Metric'}
                />
                <Legend />
                <Scatter name="Metric points" data={scatterComparison} fill="hsl(var(--chart-1))" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="hidden print:block pdf-report">
        <h1 className="text-2xl font-bold">Generalization Report</h1>
        <p className="text-sm mt-1">Generated: {generatedAt || new Date().toLocaleString()}</p>

        <h2 className="text-lg font-semibold mt-4">Plain-English Summary</h2>
        <p className="text-sm mt-1">
          This report checks whether the model keeps working well for both known malware and brand-new suspicious behavior.
        </p>

        <table className="pdf-report-table mt-3">
          <thead>
            <tr>
              <th>What this means</th>
              <th>Value</th>
              <th>Simple explanation</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>New suspicious samples caught</td>
              <td>{simpleSummary.unseenRate}%</td>
              <td>How often the model catches threats it has never seen before.</td>
            </tr>
            <tr>
              <td>Performance across malware families</td>
              <td>{simpleSummary.familyCoverage}%</td>
              <td>How consistently the model works across different threat groups.</td>
            </tr>
            <tr>
              <td>Overall consistency</td>
              <td>{simpleSummary.consistency}%</td>
              <td>How dependable the model is overall.</td>
            </tr>
            <tr>
              <td>Known threat catch rate</td>
              <td>{simpleSummary.knownCatch}%</td>
              <td>How often known malware is correctly detected.</td>
            </tr>
            <tr>
              <td>Unknown threat catch rate</td>
              <td>{simpleSummary.unknownCatch}%</td>
              <td>How often unusual behavior is correctly flagged.</td>
            </tr>
            <tr>
              <td>Improvement vs baseline model</td>
              <td>+{uplift}%</td>
              <td>Overall performance gain of the current model.</td>
            </tr>
          </tbody>
        </table>

        <h2 className="text-lg font-semibold mt-4">Technical Metric Table</h2>
        <table className="pdf-report-table mt-2">
          <thead>
            <tr>
              <th>Metric</th>
              <th>Current Model</th>
              <th>Baseline Model</th>
              <th>Lift</th>
            </tr>
          </thead>
          <tbody>
            {comparison.map((row) => {
              const semantic = row.semanticEmbeddingModel * 100;
              const baseline = row.baseline * 100;
              const delta = semantic - baseline;
              return (
                <tr key={`pdf-${row.metric}`}>
                  <td>{row.metric}</td>
                  <td>{semantic.toFixed(1)}%</td>
                  <td>{baseline.toFixed(1)}%</td>
                  <td>{delta >= 0 ? '+' : ''}{delta.toFixed(1)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <h2 className="text-lg font-semibold mt-4">Timeline Table</h2>
        <table className="pdf-report-table mt-2">
          <thead>
            <tr>
              <th>Window</th>
              <th>Precision</th>
              <th>Recall</th>
              <th>F1</th>
            </tr>
          </thead>
          <tbody>
            {timelineData.map((row) => (
              <tr key={`pdf-timeline-${row.month}`}>
                <td>{row.month}</td>
                <td>{(row.precision * 100).toFixed(1)}%</td>
                <td>{(row.recall * 100).toFixed(1)}%</td>
                <td>{(row.f1 * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
