'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { LiveTelemetryEvent } from '@/lib/types';

interface WebSocketMessage {
  type: string;
  data: LiveTelemetryEvent;
  timestamp: string;
}

export function useWebSocket(url: string, enabled: boolean = true) {
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [messageHistory, setMessageHistory] = useState<WebSocketMessage[]>([]);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (!enabled || eventSourceRef.current) return;

    try {
      const source = new EventSource(url);
      eventSourceRef.current = source;

      source.onopen = () => {
        setIsConnected(true);
      };

      source.onmessage = (event) => {
        const parsed = JSON.parse(event.data) as {
          type: string;
          data?: LiveTelemetryEvent;
          timestamp?: string;
        };
        if (!parsed.data || parsed.type === 'connected') {
          return;
        }
        const message: WebSocketMessage = {
          type: parsed.type,
          data: parsed.data,
          timestamp: parsed.timestamp ?? parsed.data.timestamp,
        };
        setLastMessage(message);
        setMessageHistory((prev) => [message, ...prev.slice(0, 149)]);
      };

      source.onerror = () => {
        setIsConnected(false);
        source.close();
        eventSourceRef.current = null;
        if (enabled) {
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
          }
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 2500);
        }
      };
    } catch {
      setIsConnected(false);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 3000);
    }
  }, [url, enabled]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsConnected(false);
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
  }, []);

  useEffect(() => {
    if (enabled) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [enabled, connect, disconnect]);

  return {
    isConnected,
    lastMessage,
    messageHistory,
    disconnect,
    connect,
  };
}
