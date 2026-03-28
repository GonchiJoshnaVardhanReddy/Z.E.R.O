'use client';

import { ArrowUp, ArrowDown } from 'lucide-react';
import { ReactNode } from 'react';

interface MetricTileProps {
  label: string;
  value: number | string;
  icon: ReactNode;
  trend?: {
    value: number;
    direction: 'up' | 'down';
  };
  colorClass?: 'blue' | 'purple' | 'teal' | 'red' | 'orange';
}

const colorClasses = {
  blue: 'from-blue-500/18 to-blue-600/8 text-blue-600',
  purple: 'from-purple-500/18 to-purple-600/8 text-purple-600',
  teal: 'from-teal-500/18 to-teal-600/8 text-teal-600',
  red: 'from-red-500/18 to-red-600/8 text-red-600',
  orange: 'from-orange-500/18 to-orange-600/8 text-orange-600',
};

export function MetricTile({
  label,
  value,
  icon,
  trend,
  colorClass = 'orange',
}: MetricTileProps) {
  const color = colorClasses[colorClass];
  const iconColor = color.split(' ').pop();

  return (
    <div className={`glass-panel glass-hover floating-widget p-4 sm:p-6 bg-gradient-to-br ${color}`}>
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-sm text-slate-500 mb-2">{label}</p>
          <p className="text-3xl sm:text-4xl font-bold text-slate-900 break-words">{value}</p>
          {trend && (
            <div
              className={`flex items-center gap-1 mt-2 text-xs ${
                trend.direction === 'up' ? 'text-red-500' : 'text-emerald-600'
              }`}
            >
              {trend.direction === 'up' ? (
                <ArrowUp className="w-3 h-3" />
              ) : (
                <ArrowDown className="w-3 h-3" />
              )}
              {trend.value}% vs last week
            </div>
          )}
        </div>
        <div className={`text-2xl sm:text-3xl ${iconColor} opacity-85 flex-shrink-0`}>{icon}</div>
      </div>
    </div>
  );
}
