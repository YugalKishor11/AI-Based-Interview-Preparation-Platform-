import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Activity } from 'lucide-react';
import { runtimeTruth, DemoComponentEntry } from '../telemetry/runtimeTruth';

export const SystemFallbackBanner: React.FC = () => {
  const [fallbacks, setFallbacks] = useState<DemoComponentEntry[]>([]);

  useEffect(() => {
    // Initial read
    setFallbacks(runtimeTruth.getDemoComponents());
    // Subscribe to reactive changes
    return runtimeTruth.subscribe(() => {
      setFallbacks(runtimeTruth.getDemoComponents());
    });
  }, []);

  if (fallbacks.length === 0) {
    return null;
  }

  return (
    <div
      role="alert"
      className="sticky top-0 z-[100] w-full bg-rose-950/95 border-b-2 border-rose-500 text-rose-100 px-4 py-2 text-xs shadow-2xl backdrop-blur-md flex flex-wrap items-center justify-between gap-3 animate-in fade-in"
    >
      <div className="flex items-center gap-2.5 flex-1 min-w-[280px]">
        <div className="w-5 h-5 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0 animate-pulse">
          <AlertTriangle className="w-3.5 h-3.5" />
        </div>
        <div className="leading-tight">
          <span className="font-bold tracking-wide uppercase text-[11px] text-rose-300 mr-2">
            Warning: Mock/Demo Fallback Active ({fallbacks.length})
          </span>
          <span className="text-rose-200">
            {fallbacks.map((f) => `${f.component}: ${f.reason}`).join(' | ')}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          to="/app/settings/diagnostics"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-900/80 hover:bg-rose-800 text-white font-semibold border border-rose-600/50 transition-colors shadow-sm text-[11px]"
        >
          <Activity className="w-3.5 h-3.5 text-rose-300" />
          <span>Inspect Truth Panel</span>
          <ChevronRight className="w-3 h-3 opacity-70" />
        </Link>
      </div>
    </div>
  );
};
