'use client';

import { AlertTriangle, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useWebSocket } from '@/lib/hooks/useWebSocket';
import { ZeroDayAlert } from '@/lib/types';

export function FloatingAlertWidget() {
  const [alerts, setAlerts] = useState<ZeroDayAlert[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [streamAlert, setStreamAlert] = useState<{
    confidence: number;
    techniqueSummary: string;
    timelinePreviewSnippet: string;
  } | null>(null);
  const { lastMessage } = useWebSocket('/api/ws');

  useEffect(() => {
    let active = true;
    const fetchAlerts = async () => {
      const response = await fetch('/api/alerts?severity=critical');
      const json = await response.json();
      if (active && json.success) {
        setAlerts(json.data.slice(0, 2));
      }
    };

    void fetchAlerts();
    const timer = setInterval(() => {
      void fetchAlerts();
    }, 6000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!lastMessage?.data) return;
    const event = lastMessage.data;
    if (event.level !== 'critical') return;
    if (!event.confidence || event.confidence < 80) return;
    setDismissed(false);
    setStreamAlert({
      confidence: event.confidence,
      techniqueSummary: event.techniqueSummary ?? 'T1055 + T1547.001',
      timelinePreviewSnippet:
        event.timelinePreviewSnippet ?? 'Suspicious execution chain observed in live stream',
    });
  }, [lastMessage]);

  if (dismissed || (alerts.length === 0 && !streamAlert)) return null;

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:bottom-6 sm:right-6 sm:w-[430px] z-50 print:hidden">
      <div className="space-y-3">
        {streamAlert && (
          <div className="glass-panel panel-overlay border-l-4 border-l-red-600 bg-red-500/10 animate-in fade-in slide-in-from-right-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3 flex-1">
                <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 text-sm">New Zero-Day Candidate Detected</h3>
                  <p className="text-xs text-gray-700 mt-1">Confidence {streamAlert.confidence}%</p>
                  <p className="text-xs text-gray-600 mt-1">{streamAlert.techniqueSummary}</p>
                  <p className="text-xs text-gray-500 mt-1">{streamAlert.timelinePreviewSnippet}</p>
                </div>
              </div>
              <button
                onClick={() => setStreamAlert(null)}
                className="ml-2 p-1 hover:bg-gray-200 rounded transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </div>
        )}

        {alerts.map((alert) => (
          <div
            key={alert.id}
            className={`glass-panel panel-overlay border-l-4 animate-in fade-in slide-in-from-right-4 ${
              alert.severity === 'critical'
                ? 'border-l-red-500 bg-red-500/5'
                : alert.severity === 'high'
                ? 'border-l-orange-500 bg-orange-500/5'
                : 'border-l-yellow-500 bg-yellow-500/5'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3 flex-1">
                <AlertTriangle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                  alert.severity === 'critical'
                    ? 'text-red-600'
                    : alert.severity === 'high'
                    ? 'text-orange-600'
                    : 'text-yellow-600'
                }`} />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 text-sm">
                    High-risk unknown sample detected
                  </h3>
                  <p className="text-xs text-gray-600 mt-1">{alert.behaviorSummary}</p>
                  <p className="text-xs text-gray-500 mt-2">
                    Confidence {alert.confidence}% • {new Date(alert.createdAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDismissed(true)}
                className="ml-2 p-1 hover:bg-gray-200 rounded transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
