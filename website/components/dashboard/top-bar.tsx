'use client';

import { Bell, ChevronDown, Menu, Moon, Search, Sun, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';

interface TopBarProps {
  onMenuClick?: () => void;
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const [hasNotifications] = useState(true);
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="h-20 sticky top-0 z-40 flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 border-b border-white/30 dark:border-white/10 bg-background/65 backdrop-blur-md print:hidden">
      <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden p-2.5 rounded-2xl glass-panel glass-hover text-slate-700 dark:text-slate-200"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            placeholder="Search samples, behaviors, ATT&CK techniques..."
            className="w-full min-w-0 pl-11 pr-4 py-3 glass-panel text-sm text-slate-700 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-400/35"
          />
        </div>
      </div>

      <div className="hidden xl:flex items-center rounded-2xl border border-blue-200/60 dark:border-slate-700 bg-white/65 dark:bg-slate-900/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
        <span className="font-semibold text-slate-900 dark:text-slate-100">Z.E.R.O.</span>
        <span className="mx-2 text-slate-400 dark:text-slate-500">•</span>
        <span>Analyst Console</span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 ml-2 sm:ml-4 lg:ml-6">
        <button
          type="button"
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          className="p-2.5 sm:p-3 rounded-2xl glass-panel glass-hover text-slate-700 dark:text-slate-200"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {mounted && isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        <button className="relative p-2.5 sm:p-3 rounded-2xl glass-panel glass-hover">
          <Bell className="w-5 h-5 text-slate-600 dark:text-slate-200 hover:text-slate-800 dark:hover:text-white" />
          {hasNotifications && (
            <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full alert-pulse" />
          )}
        </button>

        <button className="glass-panel glass-hover px-2 sm:px-3 lg:px-4 py-2.5 rounded-2xl flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
            <User className="w-4 h-4 text-white" />
          </div>
          <span className="hidden sm:inline text-sm font-medium text-slate-700 dark:text-slate-100">SOC Analyst</span>
          <ChevronDown className="hidden sm:block w-4 h-4 text-slate-500 dark:text-slate-300" />
        </button>
      </div>
    </div>
  );
}
