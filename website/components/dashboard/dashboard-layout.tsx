'use client';

import { useState } from 'react';
import { SidebarNav } from './sidebar-nav';
import { TopBar } from './top-bar';
import { FloatingAlertWidget } from './floating-alert-widget';
import { Sheet, SheetContent } from '@/components/ui/sheet';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background overflow-hidden print:block print:bg-white">
      <SidebarNav className="hidden lg:flex" />

      <div className="flex-1 min-w-0 flex flex-col lg:ml-72 print:ml-0">
        <TopBar onMenuClick={() => setMobileNavOpen(true)} />

        <main id="main-content" className="flex-1 overflow-auto focus:outline-none">
          <div className="relative p-4 sm:p-6 lg:p-8 print:p-0">
            <FloatingAlertWidget />
            <div className="relative z-0 max-w-[1600px] mx-auto">
              <div className="glass-panel panel-overlay p-4 sm:p-5 lg:p-6">{children}</div>
            </div>
          </div>
        </main>
      </div>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-[300px] p-0 sm:w-[320px] lg:hidden">
          <SidebarNav mode="mobile" onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
