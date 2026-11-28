import React, { useState, useEffect } from 'react';
import { GlassCard } from '../../shared/ui/GlassCard';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { RgbBorder } from '../../shared/ui/RgbBorder';
import { useAuth } from '../auth/AuthContext';
import {
  runtimeTruth,
  FailedRequestEntry,
  DemoComponentEntry,
  DiagnosticProbeResult,
} from '../../shared/telemetry/runtimeTruth';
import {
  Activity,
  Database,
  Cloud,
  Cpu,
  Mic,
  Server,
  FolderArchive,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Terminal,
  ShieldAlert,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const DiagnosticsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [fallbacks, setFallbacks] = useState<DemoComponentEntry[]>([]);
  const [failedRequests, setFailedRequests] = useState<FailedRequestEntry[]>([]);

  // Probes state
  const [dbProbe, setDbProbe] = useState<DiagnosticProbeResult | null>(null);
  const [storageProbe, setStorageProbe] = useState<DiagnosticProbeResult | null>(null);
  const [functionProbes, setFunctionProbes] = useState<Record<string, DiagnosticProbeResult>>({});
  const [isRunningAll, setIsRunningAll] = useState(false);

  useEffect(() => {
    // Keep user id updated in runtimeTruth
    runtimeTruth.setAuthUserId(user?.id || null);

    setFallbacks(runtimeTruth.getDemoComponents());
    setFailedRequests(runtimeTruth.getFailedRequests());

    return runtimeTruth.subscribe(() => {
      setFallbacks(runtimeTruth.getDemoComponents());
      setFailedRequests(runtimeTruth.getFailedRequests());
    });
  }, [user]);

  const handleRunAllProbes = async () => {
    setIsRunningAll(true);
    try {
      const [dbRes, storageRes, fnRes] = await Promise.all([
        runtimeTruth.testDbRoundTrip(),
        runtimeTruth.testStorageBucket(),
        runtimeTruth.testEdgeFunctionsHealth(),
      ]);
      setDbProbe(dbRes);
      setStorageProbe(storageRes);
      setFunctionProbes(fnRes);
    } finally {
      setIsRunningAll(false);
    }
  };

  const dataSource = runtimeTruth.getDataSource();
  const supabaseHost = runtimeTruth.getSupabaseHost();
  const voiceProvider = runtimeTruth.getVoiceProvider();
  const llmModel = runtimeTruth.getLlmModel();

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/app/settings')}
            className="text-xs text-txt-muted hover:text-txt flex items-center gap-1.5 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Settings
          </button>
          <div className="flex items-center gap-3">
            <h1 className="font-head text-2xl font-bold text-txt">Runtime Truth & Forensic Diagnostics</h1>
            <Badge variant={fallbacks.length > 0 ? 'warning' : 'success'}>
              {fallbacks.length > 0 ? `${fallbacks.length} Fallbacks Active` : '100% Real Stack'}
            </Badge>
          </div>
          <p className="text-xs text-txt-2 mt-1">
            Live inspectable telemetry: zero-trust verification of database connections, storage buckets, Edge Functions, and mock leaks.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => runtimeTruth.clearFailedRequests()}
            className="text-xs"
          >
            Clear Error Log
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={isRunningAll}
            onClick={handleRunAllProbes}
            className="text-xs gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Run All Diagnostic Probes
          </Button>
        </div>
      </div>

      {/* Active Fallbacks Warning Banner */}
      {fallbacks.length > 0 && (
        <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-100 space-y-2">
          <div className="flex items-center gap-2 text-rose-300 font-bold text-xs uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>Active Silent Fallbacks Detected</span>
          </div>
          <p className="text-xs text-rose-200">
            One or more core components are executing in demo/mock fallback mode. Under G0 non-negotiables, all production paths must be backed by real infrastructure:
          </p>
          <div className="space-y-1.5 pt-1">
            {fallbacks.map((f) => (
              <div
                key={f.component}
                className="flex items-start justify-between text-xs p-2 rounded bg-black/40 border border-rose-500/20"
              >
                <div>
                  <span className="font-semibold text-rose-300">{f.component}: </span>
                  <span className="text-rose-100">{f.reason}</span>
                </div>
                <span className="text-[10px] text-rose-400/80 font-mono ml-3 shrink-0">
                  {new Date(f.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Telemetry Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Data Source & Host */}
        <GlassCard tier="gcard" className="p-4 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-txt-muted">
            <span className="flex items-center gap-1.5">
              <Database className="w-4 h-4 text-primary" /> Data Source
            </span>
            <Badge variant={dataSource === 'supabase' ? 'success' : 'demo'}>
              {dataSource.toUpperCase()}
            </Badge>
          </div>
          <div className="text-base font-bold text-txt font-mono truncate" title={supabaseHost}>
            {supabaseHost}
          </div>
          <div className="text-[11px] text-txt-muted">
            {dataSource === 'supabase' ? 'PostgreSQL via Supabase Client' : 'In-Memory LocalStorage Shim'}
          </div>
        </GlassCard>

        {/* Card 2: Auth State */}
        <GlassCard tier="gcard" className="p-4 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-txt-muted">
            <span className="flex items-center gap-1.5">
              <Server className="w-4 h-4 text-secondary" /> Auth Principal
            </span>
            <Badge variant={user ? 'success' : 'neutral'}>
              {user ? 'Authenticated' : 'Anonymous'}
            </Badge>
          </div>
          <div className="text-base font-bold text-txt font-mono truncate" title={user?.id || 'null'}>
            {user ? user.id : 'No Session'}
          </div>
          <div className="text-[11px] text-txt-muted truncate">
            {user?.email || profile?.name || 'Guest / Unsigned candidate'}
          </div>
        </GlassCard>

        {/* Card 3: Active Voice Engine */}
        <GlassCard tier="gcard" className="p-4 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-txt-muted">
            <span className="flex items-center gap-1.5">
              <Mic className="w-4 h-4 text-warning" /> Voice Engine
            </span>
            <Badge variant={voiceProvider.includes('demo') ? 'warning' : 'success'}>
              {voiceProvider}
            </Badge>
          </div>
          <div className="text-base font-bold text-txt capitalize">
            {voiceProvider}
          </div>
          <div className="text-[11px] text-txt-muted">
            {voiceProvider === 'browser-speech' ? 'Web Speech API (Real STT)' : voiceProvider}
          </div>
        </GlassCard>

        {/* Card 4: LLM Brain & Model */}
        <GlassCard tier="gcard" className="p-4 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-txt-muted">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-emerald-400" /> Interview Brain
            </span>
            <Badge variant="ai">LLM Engine</Badge>
          </div>
          <div className="text-base font-bold text-txt font-mono truncate" title={llmModel}>
            {llmModel}
          </div>
          <div className="text-[11px] text-txt-muted">
            Google Gemini API (JSON Structured Output)
          </div>
        </GlassCard>
      </div>

      {/* Probes: Database Round-trip & Storage Bucket */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Database Probe */}
        <GlassCard tier="gcard" className="p-5 border border-white/15 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-primary" />
              <h3 className="font-head font-bold text-sm text-txt">Database Write/Read/Delete Round-Trip</h3>
            </div>
            {dbProbe && (
              <Badge variant={dbProbe.status === 'passed' ? 'success' : 'warning'}>
                {dbProbe.status.toUpperCase()}
              </Badge>
            )}
          </div>
          <p className="text-xs text-txt-2">
            Performs an end-to-end write, readback, and verification query against the active database to ensure RLS policies permit transactional candidate updates.
          </p>
          {dbProbe && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                dbProbe.status === 'passed'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {dbProbe.message}
            </div>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              const res = await runtimeTruth.testDbRoundTrip();
              setDbProbe(res);
            }}
            className="text-xs w-full"
          >
            Probe Database Round-Trip
          </Button>
        </GlassCard>

        {/* Storage Bucket Probe */}
        <GlassCard tier="gcard" className="p-5 border border-white/15 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderArchive className="w-4 h-4 text-secondary" />
              <h3 className="font-head font-bold text-sm text-txt">Storage Bucket: 'resumes'</h3>
            </div>
            {storageProbe && (
              <Badge variant={storageProbe.status === 'passed' ? 'success' : 'warning'}>
                {storageProbe.status.toUpperCase()}
              </Badge>
            )}
          </div>
          <p className="text-xs text-txt-2">
            Verifies the private Supabase Storage bucket `resumes` is configured, accessible, and validates upload policies under tenant boundaries.
          </p>
          {storageProbe && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                storageProbe.status === 'passed'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {storageProbe.message}
            </div>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              const res = await runtimeTruth.testStorageBucket();
              setStorageProbe(res);
            }}
            className="text-xs w-full"
          >
            Probe Storage Bucket
          </Button>
        </GlassCard>
      </div>

      {/* Edge Functions Reachability */}
      <GlassCard tier="gcard" className="p-5 border border-white/15 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400" />
            <h3 className="font-head font-bold text-sm text-txt">Edge Functions Health & Preflight Reachability</h3>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              const res = await runtimeTruth.testEdgeFunctionsHealth();
              setFunctionProbes(res);
            }}
            className="text-xs"
          >
            Ping Functions
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            'parse-resume',
            'plan-interview',
            'next-turn',
            'record-turn',
            'evaluate-answer',
            'generate-report',
            'stt-token',
            'heartbeat',
          ].map((fn) => {
            const probe = functionProbes[fn];
            return (
              <div
                key={fn}
                className="p-3 rounded-lg bg-surface/60 border border-border/20 text-xs flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-txt text-[11px] truncate">{fn}</span>
                  {probe ? (
                    probe.status === 'passed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )
                  ) : (
                    <span className="text-[10px] text-txt-muted uppercase">Untested</span>
                  )}
                </div>
                <div className="text-[10px] text-txt-muted truncate">
                  {probe ? probe.message : 'Not checked'}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Last 20 Failed Requests Table */}
      <GlassCard tier="gcard" className="p-5 border border-white/15 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-warning" />
            <h3 className="font-head font-bold text-sm text-txt">Last 20 Failed Network Requests</h3>
          </div>
          <span className="text-xs font-mono text-txt-muted">
            {failedRequests.length} logged
          </span>
        </div>

        {failedRequests.length === 0 ? (
          <div className="p-6 text-center text-xs text-txt-muted border border-dashed border-border/20 rounded-lg">
            No failed requests recorded in this runtime session.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-elevated text-txt-muted border-b border-border/20 sticky top-0">
                <tr>
                  <th className="p-2">Timestamp</th>
                  <th className="p-2">Endpoint</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/10">
                {failedRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-surface/50 text-[11px]">
                    <td className="p-2 text-txt-muted whitespace-nowrap">
                      {new Date(req.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="p-2 text-txt max-w-xs truncate" title={req.endpoint}>
                      {req.endpoint}
                    </td>
                    <td className="p-2">
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400 font-bold">
                        {req.status}
                      </span>
                    </td>
                    <td className="p-2 text-rose-300 max-w-sm truncate" title={req.error}>
                      {req.error}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
};
