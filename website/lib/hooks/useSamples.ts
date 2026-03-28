'use client';

import { useState, useEffect } from 'react';
import { Sample } from '@/lib/types';

interface UseSamplesOptions {
  limit?: number;
  offset?: number;
}

export function useSamples(options: UseSamplesOptions = {}) {
  const [data, setData] = useState<Sample[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSamples = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (options.limit) params.append('limit', options.limit.toString());
        if (options.offset) params.append('offset', options.offset.toString());

        const response = await fetch(`/api/samples?${params}`);
        const json = await response.json();

        if (json.success) {
          setData(json.data);
          setError(null);
        } else {
          setError(json.error || 'Failed to fetch samples');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchSamples();
  }, [options.limit, options.offset]);

  return { data, loading, error };
}
