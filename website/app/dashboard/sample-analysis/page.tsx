'use client';

import { useEffect, useState } from 'react';
import { BarChart3, Cpu, GitBranch, Network, Upload } from 'lucide-react';
import { MetricTile } from '@/components/dashboard/metric-tile';
import { Sample } from '@/lib/types';
import {
  AnomalyBreakdownItem,
  BehaviorIntelligenceSignal,
  ExecutionPatternItem,
  ProfessionalIncidentReport,
  SampleAnalysis,
  UploadLogPayload,
  ZeroDayEvidence,
} from '@/lib/types';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function SampleAnalysisPage() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [selectedSampleId, setSelectedSampleId] = useState('');
  const [analysis, setAnalysis] = useState<SampleAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [behaviorSignals, setBehaviorSignals] = useState<BehaviorIntelligenceSignal[]>([]);
  const [zeroDayEvidence, setZeroDayEvidence] = useState<ZeroDayEvidence | null>(null);
  const [anomalyBreakdown, setAnomalyBreakdown] = useState<AnomalyBreakdownItem[]>([]);
  const [executionPatterns, setExecutionPatterns] = useState<ExecutionPatternItem[]>([]);
  const [showFullReport, setShowFullReport] = useState(false);

  useEffect(() => {
    fetch('/api/samples?limit=30')
      .then((response) => response.json())
      .then((json) => {
        if (json.success) {
          setSamples(json.data);
          setSelectedSampleId((prev) => prev || json.data[0]?.id || '');
        }
      });
  }, []);

  useEffect(() => {
    if (!selectedSampleId) {
      setAnalysis(null);
      setBehaviorSignals([]);
      setZeroDayEvidence(null);
      setAnomalyBreakdown([]);
      setExecutionPatterns([]);
      return;
    }
    setLoading(true);
    Promise.all([
      fetch(`/api/analysis/${selectedSampleId}`).then((response) => response.json()),
      fetch(`/api/behavior-intelligence/${selectedSampleId}`).then((response) => response.json()),
      fetch(`/api/zero-day-evidence/${selectedSampleId}`).then((response) => response.json()),
      fetch(`/api/anomaly-breakdown/${selectedSampleId}`).then((response) => response.json()),
      fetch(`/api/execution-patterns/${selectedSampleId}`).then((response) => response.json()),
    ])
      .then(([analysisJson, signalsJson, evidenceJson, breakdownJson, patternJson]) => {
        if (analysisJson.success) setAnalysis(analysisJson.data);
        if (signalsJson.success) setBehaviorSignals(signalsJson.data);
        if (evidenceJson.success) setZeroDayEvidence(evidenceJson.data);
        if (breakdownJson.success) setAnomalyBreakdown(breakdownJson.data);
        if (patternJson.success) setExecutionPatterns(patternJson.data);
      })
      .finally(() => setLoading(false));
  }, [selectedSampleId]);

  const anomalyZone = analysis?.anomalyScore ?? 0;
  const simpleReport = analysis?.simpleReport;
  const fullReport = analysis?.incidentReport as ProfessionalIncidentReport | undefined;

  const statusColorClass =
    simpleReport?.malwareStatus === 'Benign'
      ? 'bg-emerald-500/15 text-emerald-700'
      : simpleReport?.malwareStatus === 'Known Malware'
        ? 'bg-amber-500/15 text-amber-700'
        : 'bg-red-500/15 text-red-700';

  const severityColorClass =
    simpleReport?.severity === 'critical'
      ? 'bg-red-500/15 text-red-700'
      : simpleReport?.severity === 'high'
        ? 'bg-orange-500/15 text-orange-700'
        : simpleReport?.severity === 'medium'
          ? 'bg-amber-500/15 text-amber-700'
          : 'bg-emerald-500/15 text-emerald-700';

  const uploadMockLog = async () => {
    setUploading(true);
    const payload: UploadLogPayload = {
      filename: `sandbox_log_${Date.now()}.json`,
      fileSize: 248_512,
      processActivity: ['explorer -> svchost', 'svchost -> rundll32'],
      apiCalls: ['CreateRemoteThread', 'WriteProcessMemory'],
      registryEdits: ['HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'],
      fileWrites: ['C:\\ProgramData\\cache.dat'],
      networkConnections: ['185.193.126.41:443'],
    };
    const response = await fetch('/api/upload-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await response.json();
    if (json.success) {
      setSelectedSampleId(json.data.sample.id);
      const samplesResponse = await fetch('/api/samples?limit=30');
      const samplesJson = await samplesResponse.json();
      if (samplesJson.success) setSamples(samplesJson.data);
    }
    setUploading(false);
  };

  return (
    <div className="space-y-6 max-w-7xl min-w-0">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold cyber-text-gradient">Sample Analysis</h1>
        <p className="text-slate-500 mt-1">
          Upload sandbox logs, inspect behavioral traces, and classify threat posture
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricTile label="Files Analyzed" value={samples.length} icon={<Upload />} colorClass="blue" />
        <MetricTile
          label="Process Trees"
          value={analysis?.processTree?.length ?? 0}
          icon={<Cpu />}
          colorClass="purple"
        />
        <MetricTile
          label="API Calls"
          value={analysis?.apiCallSequence?.length ?? 0}
          icon={<Network />}
          colorClass="teal"
        />
        <MetricTile
          label="Avg Analysis Time"
          value={`${Math.max(120, 160 + Math.round((analysis?.anomalyScore ?? 0) / 3))}ms`}
          icon={<BarChart3 />}
          colorClass="orange"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 glass-panel panel-overlay p-4 sm:p-5 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Analyst controls</h2>
          <div className="space-y-2">
            <label className="text-xs text-slate-600 font-medium">Upload sandbox logs</label>
            <button
              type="button"
              onClick={uploadMockLog}
              className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 text-white py-2.5 text-sm font-medium"
            >
              {uploading ? 'Uploading...' : 'Upload log package'}
            </button>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-slate-600 font-medium">Select previous sample</label>
            <select
              value={selectedSampleId}
              onChange={(event) => setSelectedSampleId(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-800"
            >
              {samples.length === 0 && <option value="">No samples ingested yet</option>}
              {samples.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.id} • {sample.name}
                </option>
              ))}
            </select>
          </div>
          <div className="glass-panel p-3">
            <p className="text-xs text-slate-500">Classification panel</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">
              {analysis?.classification ?? 'Loading...'}
            </p>
          </div>
          <div className="glass-panel p-3">
            <p className="text-xs text-slate-500">Anomaly score meter</p>
            <div className="mt-2 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full ${
                  anomalyZone <= 30 ? 'bg-emerald-500' : anomalyZone <= 70 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${Math.max(4, anomalyZone)}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 mt-2">{anomalyZone}/100</p>
          </div>
          {samples.length === 0 && (
            <div className="glass-panel p-3 text-xs text-slate-500">
              No samples yet. Upload a sandbox log package to begin analysis.
            </div>
          )}
        </div>

        <div className="lg:col-span-3 space-y-6 min-w-0">
          <div className="glass-panel panel-overlay p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 mb-1">Simple Explanation Report</h2>
                <p className="text-xs text-slate-500">Immediate analyst-friendly detection summary</p>
              </div>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColorClass}`}>
                {simpleReport?.malwareStatus ?? 'Loading...'}
              </span>
            </div>
            <p className="text-sm text-slate-700">
              {loading
                ? 'Loading analysis...'
                : simpleReport?.summary ?? analysis?.behaviorSummary ?? 'No analysis available for the selected sample.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Confidence score</p>
                <p className="text-lg font-semibold text-slate-900">
                  {simpleReport?.confidenceScore ?? analysis?.predictionConfidence ?? 0}%
                </p>
                <div className="mt-2 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                    style={{ width: `${simpleReport?.confidenceScore ?? analysis?.predictionConfidence ?? 0}%` }}
                  />
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Anomaly score</p>
                <p className="text-lg font-semibold text-slate-900">{simpleReport?.anomalyScore ?? anomalyZone}/100</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Severity</p>
                <span className={`inline-flex mt-1 text-xs font-semibold px-2 py-1 rounded-full ${severityColorClass}`}>
                  {(simpleReport?.severity ?? 'low').toUpperCase()}
                </span>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-2">Detected behavior highlights</p>
              <ul className="space-y-1 text-sm text-slate-700 list-disc list-inside">
                {(simpleReport?.behaviorHighlights ?? analysis?.detectedBehaviors ?? []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setShowFullReport((prev) => !prev)}
              className="w-full sm:w-auto rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white px-4 py-2 text-sm font-medium"
            >
              {showFullReport ? 'Hide Full Incident Report' : 'View Full Incident Report'}
            </button>
          </div>

          {showFullReport && fullReport && (
            <div className="glass-panel panel-overlay p-4 sm:p-5 space-y-6 min-w-0">
              <h2 className="text-lg font-semibold text-slate-900">Professional Incident + Digital Forensics Report</h2>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">1. Executive Summary</h3>
                <p className="text-sm text-slate-700">{fullReport.executiveSummary}</p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">2. Behavioral Timeline</h3>
                <div className="space-y-2">
                  {fullReport.behavioralTimeline.map((event, index) => (
                    <div key={`${event.timestamp}-${index}`} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">{event.timestamp}</p>
                      <p className="text-sm font-medium text-slate-900 mt-1">{event.step}</p>
                      <p className="text-xs text-slate-600 mt-1">{event.details}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">3. ATT&CK Technique Mapping</h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600">
                        <th className="px-3 py-2 text-left">Technique ID</th>
                        <th className="px-3 py-2 text-left">Technique Name</th>
                        <th className="px-3 py-2 text-left">Confidence Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fullReport.attackTechniqueMapping.map((item) => (
                        <tr key={item.techniqueId} className="border-t border-slate-100">
                          <td className="px-3 py-2 font-mono text-blue-600">{item.techniqueId}</td>
                          <td className="px-3 py-2">{item.techniqueName}</td>
                          <td className="px-3 py-2">{item.confidenceScore}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">4. Process Tree Analysis</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-semibold text-slate-700 mb-1">Parent process</p>
                    {fullReport.processTreeAnalysis.parentProcesses.map((item) => (
                      <p key={item}>{item}</p>
                    ))}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-semibold text-slate-700 mb-1">Spawned child processes</p>
                    {fullReport.processTreeAnalysis.spawnedChildProcesses.map((item) => (
                      <p key={item}>{item}</p>
                    ))}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-semibold text-slate-700 mb-1">Injection targets</p>
                    {fullReport.processTreeAnalysis.injectionTargets.map((item) => (
                      <p key={item}>{item}</p>
                    ))}
                  </div>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">5. Network Activity Summary</h3>
                 <div className="overflow-x-auto rounded-2xl border border-slate-200">
                   <table className="w-full min-w-[720px] text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600">
                        <th className="px-3 py-2 text-left">External IP connections</th>
                        <th className="px-3 py-2 text-left">DNS requests</th>
                        <th className="px-3 py-2 text-left">Protocol usage</th>
                        <th className="px-3 py-2 text-left">Suspicious endpoints</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t border-slate-100 align-top">
                        <td className="px-3 py-2">{fullReport.networkActivitySummary.externalIpConnections.join(', ') || 'N/A'}</td>
                        <td className="px-3 py-2">{fullReport.networkActivitySummary.dnsRequests.join(', ') || 'N/A'}</td>
                        <td className="px-3 py-2">{fullReport.networkActivitySummary.protocolUsage.join(', ') || 'N/A'}</td>
                        <td className="px-3 py-2">{fullReport.networkActivitySummary.suspiciousEndpoints.join(', ') || 'N/A'}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

                <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-800">6. Persistence Mechanisms</h3>
                  <ul className="text-xs text-slate-700 list-disc list-inside space-y-1">
                    {fullReport.persistenceMechanisms.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-800">7. Privilege Escalation Indicators</h3>
                  <ul className="text-xs text-slate-700 list-disc list-inside space-y-1">
                    {fullReport.privilegeEscalationIndicators.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">8. Anomaly Score Interpretation</h3>
                <p className="text-sm text-slate-700">{fullReport.anomalyScoreInterpretation}</p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">Threat Intelligence Correlation</h3>
                <ul className="text-sm text-slate-700 list-disc list-inside space-y-1">
                  {fullReport.threatIntelligenceCorrelation.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">9. Threat Classification Confidence</h3>
                <div className="space-y-2 text-xs">
                  {[
                    { label: 'Benign likelihood', value: fullReport.threatClassificationConfidence.benignLikelihood, color: 'bg-emerald-500' },
                    { label: 'Known malware likelihood', value: fullReport.threatClassificationConfidence.knownMalwareLikelihood, color: 'bg-amber-500' },
                    { label: 'Unknown malware likelihood', value: fullReport.threatClassificationConfidence.unknownMalwareLikelihood, color: 'bg-red-500' },
                  ].map((item) => (
                    <div key={item.label}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-600">{item.label}</span>
                        <span className="text-slate-700">{item.value}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${item.value}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">10. Recommended Analyst Action</h3>
                <ul className="text-sm text-slate-700 list-disc list-inside space-y-1">
                  {fullReport.recommendedAnalystActions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <button
                type="button"
                onClick={() => window.print()}
                className="w-full sm:w-auto rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Download Incident Report (PDF)
              </button>
            </div>
          )}

          <div className="glass-panel panel-overlay p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-slate-900 mb-3">Related Threat Intelligence</h2>
            <div className="space-y-3">
              {(analysis?.predictionLabel && analysis?.incidentReport?.threatIntelligenceCorrelation?.length
                ? analysis.incidentReport.threatIntelligenceCorrelation
                : ['No active threat-intelligence correlations found for this sample yet.']
              ).map((item) => (
                <div key={item} className="rounded-2xl border border-slate-200 bg-white/60 p-3">
                  <p className="text-sm text-slate-700">{item}</p>
                </div>
              ))}
            </div>
          </div>

          {showFullReport && (
            <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-blue-600" />
                Process execution tree
              </h3>
              <div className="space-y-2 text-sm font-mono text-slate-700 break-all">
                {(analysis?.processTree ?? []).map((node) => (
                  <div key={node.id} className="rounded-xl bg-blue-50/50 px-3 py-2">
                    {node.process} ({node.pid})
                    {node.children?.map((child) => (
                      <div key={child.id} className="ml-4 mt-1 text-slate-600">
                        └ {child.process} ({child.pid})
                      </div>
                    ))}
                  </div>
                ))}
                {(analysis?.processTree ?? []).length === 0 && (
                  <p className="text-xs text-slate-500">No process tree data available.</p>
                )}
              </div>
            </div>

            <div className="glass-panel p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">API call sequence graph</h3>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={analysis?.apiCallSequence ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.2)" />
                  <XAxis dataKey="step" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="hsl(var(--chart-1))"
                    fill="hsl(var(--chart-1))"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            <div className="glass-panel p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Registry activity</h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {(analysis?.registryActivity ?? []).map((entry, index) => (
                  <li key={index} className="rounded-xl bg-slate-50 px-2 py-1.5">
                    {entry.operation.toUpperCase()} {entry.key}
                  </li>
                ))}
                {(analysis?.registryActivity ?? []).length === 0 && (
                  <li className="rounded-xl bg-slate-50 px-2 py-1.5 text-slate-500">
                    No registry activity detected.
                  </li>
                )}
              </ul>
            </div>

            <div className="glass-panel p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">File system changes</h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {(analysis?.fileSystemChanges ?? []).map((entry, index) => (
                  <li key={index} className="rounded-xl bg-slate-50 px-2 py-1.5">
                    {entry.operation.toUpperCase()} {entry.path}
                  </li>
                ))}
                {(analysis?.fileSystemChanges ?? []).length === 0 && (
                  <li className="rounded-xl bg-slate-50 px-2 py-1.5 text-slate-500">
                    No file-system changes detected.
                  </li>
                )}
              </ul>
            </div>

            <div className="glass-panel p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Network beaconing map</h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {(analysis?.networkBeaconing ?? []).map((entry, index) => (
                  <li key={index} className="rounded-xl bg-slate-50 px-2 py-1.5">
                    {entry.protocol} {entry.destination}
                  </li>
                ))}
                {(analysis?.networkBeaconing ?? []).length === 0 && (
                  <li className="rounded-xl bg-slate-50 px-2 py-1.5 text-slate-500">
                    No network beaconing detected.
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="glass-panel panel-overlay p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Behavior Intelligence Summary</h2>
            <div className="space-y-3">
              {behaviorSignals.map((signal) => (
                <div key={signal.id} className="rounded-2xl border border-slate-200 bg-white/60 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">{signal.title}</p>
                    <span
                      className={`text-xs font-semibold px-2 py-1 rounded-full ${
                        signal.severity === 'critical'
                          ? 'bg-red-500/15 text-red-700'
                          : signal.severity === 'high'
                            ? 'bg-orange-500/15 text-orange-700'
                            : signal.severity === 'medium'
                              ? 'bg-amber-500/15 text-amber-700'
                              : 'bg-emerald-500/15 text-emerald-700'
                      }`}
                    >
                      {signal.severity.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-2">{signal.description}</p>
                  <p className="text-xs text-slate-700 mt-2">Confidence: {signal.confidence}%</p>
                </div>
              ))}
              {behaviorSignals.length === 0 && (
                <p className="text-sm text-slate-500">No behavior intelligence signals available.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel panel-overlay p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-slate-900 mb-3">Zero-Day Evidence Engine</h2>
              <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside">
                {(zeroDayEvidence?.reasons ?? []).map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
                {(zeroDayEvidence?.reasons ?? []).length === 0 && (
                  <li>No zero-day evidence available.</li>
                )}
              </ul>
              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <p className="text-slate-600">Semantic similarity score vs known families</p>
                  <p className="font-semibold text-slate-900">
                    {((zeroDayEvidence?.semanticSimilarityScore ?? 0) * 100).toFixed(0)}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Cluster distance score</p>
                  <p className="font-semibold text-slate-900">
                    {((zeroDayEvidence?.clusterDistanceScore ?? 0) * 100).toFixed(0)}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Novelty confidence meter</p>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden mt-1">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-red-500"
                      style={{ width: `${Math.max(4, zeroDayEvidence?.noveltyConfidence ?? 0)}%` }}
                    />
                  </div>
                  <p className="text-xs mt-1 text-slate-700">{zeroDayEvidence?.noveltyConfidence ?? 0}%</p>
                </div>
              </div>
            </div>

            <div className="glass-panel panel-overlay p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-slate-900 mb-3">Anomaly Score Breakdown</h2>
              <div className="space-y-3">
                {anomalyBreakdown.map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs text-slate-700 mb-1">
                      <span>{item.label}</span>
                      <span>{item.score}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full ${
                          item.score >= 85 ? 'bg-red-500' : item.score >= 70 ? 'bg-orange-500' : 'bg-blue-500'
                        }`}
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                ))}
                {anomalyBreakdown.length === 0 && (
                  <p className="text-sm text-slate-500">No anomaly breakdown available.</p>
                )}
              </div>
            </div>
          </div>

          <div className="glass-panel panel-overlay p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-slate-900 mb-3">Execution Pattern Classification</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {executionPatterns.map((pattern) => (
                <div key={pattern.pattern} className="rounded-2xl border border-slate-200 bg-white/60 p-3">
                  <p className="text-sm font-medium text-slate-900">{pattern.pattern}</p>
                  <p className="text-xs text-slate-600 mt-1">Confidence: {pattern.confidence}%</p>
                </div>
              ))}
              {executionPatterns.length === 0 && (
                <p className="text-sm text-slate-500">No execution patterns available.</p>
              )}
            </div>
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
