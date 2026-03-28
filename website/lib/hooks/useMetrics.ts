'use client';

import { useState, useEffect } from 'react';
import { Metrics, MetricsTrendPoint } from '@/lib/types';

interface MetricsPayload extends Metrics {
  ingestionStatus: {
    queued: number;
    processing: number;
    embedded: number;
    classified: number;
  };
  trend: MetricsTrendPoint[];
}

export function useMetrics(refreshInterval?: number) {
  const [data, setData] = useState<MetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/metrics');
        const json = await response.json();

        if (json.success) {
          setData(json.data);
          setError(null);
        } else {
          setError(json.error || 'Failed to fetch metrics');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();

    // Optional: Set up auto-refresh
    if (refreshInterval) {
      const timer = setInterval(fetchMetrics, refreshInterval);
      return () => clearInterval(timer);
    }
  }, [refreshInterval]);

  return { data, loading, error };
}
