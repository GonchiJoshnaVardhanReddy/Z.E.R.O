'use client';

import { AlertCircle, ChevronRight } from 'lucide-react';

interface AlertCardProps {
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  behaviorSummary: string;
  confidence: number;
  timestamp: string | Date;
  sampleHash: string;
  timelineSnapshot?: string;
  recommendedAction?: string;
}

const severityColors = {
  critical: { bg: 'bg-red-500/5', border: 'border-red-500/30', text: 'text-red-600', badge: 'alert-badge-critical' },
  high: { bg: 'bg-orange-500/5', border: 'border-orange-500/30', text: 'text-orange-600', badge: 'alert-badge-high' },
  medium: { bg: 'bg-yellow-500/5', border: 'border-yellow-500/30', text: 'text-yellow-600', badge: 'alert-badge-medium' },
  low: { bg: 'bg-green-500/5', border: 'border-green-500/30', text: 'text-green-600', badge: 'alert-badge-low' },
};

export function AlertCard({
  severity,
  title,
  behaviorSummary,
  confidence,
  timestamp,
  sampleHash,
  timelineSnapshot,
  recommendedAction,
}: AlertCardProps) {
  const colors = severityColors[severity];
  const timeLabel =
    typeof timestamp === 'string'
      ? timestamp
      : new Intl.DateTimeFormat('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }).format(timestamp);

  return (
    <div
      className={`glass-panel glass-hover ${colors.bg} ${colors.border} border-l-4 p-4 cursor-pointer transition-all`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-start gap-3 flex-1">
          <AlertCircle className={`w-5 h-5 flex-shrink-0 ${colors.text}`} />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 text-sm">{title}</h3>
            <p className="text-xs text-gray-600 mt-1">{behaviorSummary}</p>
            {timelineSnapshot && (
              <p className="text-xs text-slate-500 mt-2">Timeline: {timelineSnapshot}</p>
            )}
            {recommendedAction && (
              <p className="text-xs text-slate-600 mt-2">Action: {recommendedAction}</p>
            )}
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-gray-400 flex-shrink-0" />
      </div>
      
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`px-2 py-1 rounded text-xs font-medium ${colors.badge}`}>
            {severity.toUpperCase()}
          </span>
          <span className="text-xs text-gray-500">{timeLabel}</span>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">Confidence</p>
          <p className={`text-sm font-bold ${colors.text}`}>{confidence}%</p>
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t border-gray-200">
        <p className="text-xs text-gray-500 break-all">Hash: {sampleHash.substring(0, 16)}...</p>
      </div>
    </div>
  );
}
