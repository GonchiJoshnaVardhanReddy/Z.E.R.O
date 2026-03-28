'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  Brain,
  Clock,
  FileText,
  Home,
  Shield,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';

const navItems = [
  { label: 'Overview', href: '/dashboard/overview', icon: Home },
  { label: 'Sample Analysis', href: '/dashboard/sample-analysis', icon: BarChart3 },
  { label: 'Behavior Timeline', href: '/dashboard/behavior-timeline', icon: Clock },
  { label: 'MITRE ATT&CK Mapping', href: '/dashboard/mitre-mapping', icon: Target },
  { label: 'Zero-Day Alerts', href: '/dashboard/zero-day-alerts', icon: AlertCircle },
  { label: 'Embedding Clusters', href: '/dashboard/embedding-clusters', icon: Zap },
  { label: 'Explainability Engine', href: '/dashboard/explainability', icon: Brain },
  { label: 'Generalization Report', href: '/dashboard/generalization-report', icon: FileText },
  { label: 'Threat Intelligence Overview', href: '/dashboard/threat-intelligence', icon: TrendingUp },
];

interface SidebarNavProps {
  className?: string;
  mode?: 'desktop' | 'mobile';
  onNavigate?: () => void;
}

export function SidebarNav({ className = '', mode = 'desktop', onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const isMobile = mode === 'mobile';

  return (
    <nav
      className={`${
        isMobile ? 'w-full h-full relative' : 'w-72 fixed left-0 top-0 h-screen'
      } flex flex-col border-r print:hidden ${className}`}
      style={{
        background:
          'linear-gradient(180deg, rgba(15,26,58,0.98) 0%, rgba(15,26,58,0.92) 48%, rgba(20,32,74,0.95) 100%)',
        borderColor: 'rgba(94, 126, 211, 0.28)',
      }}
    >
      <div className="p-6 border-b" style={{ borderColor: 'rgba(94, 126, 211, 0.24)' }}>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-lg">
            <Shield className="w-6 h-6 text-blue-50" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-blue-50 tracking-wide">Z.E.R.O.</h1>
            <p className="text-xs text-blue-200/80">Zero-day Execution Recognition Operator</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`group flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 ${
                  isActive
                    ? 'text-blue-50 bg-white/14 shadow-md'
                    : 'text-blue-200/85 hover:text-blue-50 hover:bg-white/8'
                }`}
              >
                <Icon
                  className={`w-5 h-5 flex-shrink-0 ${
                    isActive ? 'text-cyan-300' : 'text-blue-200/80 group-hover:text-cyan-300'
                  }`}
                />
                <span className="text-sm font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t" style={{ borderColor: 'rgba(94, 126, 211, 0.24)' }}>
        <div className="px-4 py-3 rounded-2xl bg-white/8 border border-white/10">
          <p className="text-xs font-semibold text-blue-100 mb-1">Semantic Model Runtime</p>
          <p className="text-xs text-blue-200/80">Z.E.R.O. v3.4.2 • Embedding active</p>
        </div>
      </div>
    </nav>
  );
}
