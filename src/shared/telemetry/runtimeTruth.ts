import { dataSource } from '../../data';
import { supabase, isSupabaseConfigured, getSupabaseCredentials } from '../../data/supabase';
import { getGeminiModel } from '../ai/geminiService';

export interface FailedRequestEntry {
  id: string;
  timestamp: string;
  endpoint: string;
  status: number | string;
  error: string;
}

export interface DemoComponentEntry {
  component: string;
  reason: string;
  timestamp: string;
}

export interface DiagnosticProbeResult {
  name: string;
  status: 'passed' | 'failed' | 'running' | 'pending';
  durationMs?: number;
  message: string;
  details?: Record<string, unknown>;
}

class RuntimeTruthManager {
  private demoComponents = new Map<string, DemoComponentEntry>();
  private failedRequests: FailedRequestEntry[] = [];
  private listeners = new Set<() => void>();
  private activeVoiceProvider = 'browser-speech';
  private currentUserId: string | null = null;
  private startupLogged = false;

  constructor() {
    if (typeof window !== 'undefined') {
      // Intercept fetch errors to capture failed requests
      this.attachGlobalInterceptors();
      // Schedule startup log
      setTimeout(() => this.emitStartupLog(), 200);
    }
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private notify(): void {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch (err) {
        console.warn('RuntimeTruth listener error:', err);
      }
    });
  }

  public setVoiceProvider(name: string): void {
    this.activeVoiceProvider = name;
    if (name === 'demo' || name.toLowerCase().includes('demo')) {
      this.registerDemoFallback('VoiceProvider', 'Demo voice provider selected instead of real STT/TTS engine.');
    } else {
      this.clearDemoFallback('VoiceProvider');
    }
    this.notify();
  }

  public getVoiceProvider(): string {
    return this.activeVoiceProvider;
  }

  public setAuthUserId(userId: string | null): void {
    this.currentUserId = userId;
    this.notify();
  }

  public getAuthUserId(): string | null {
    return this.currentUserId;
  }

  public getDataSource(): 'supabase' | 'mock' {
    return dataSource as 'supabase' | 'mock';
  }

  public getSupabaseHost(): string {
    try {
      const { url } = getSupabaseCredentials();
      if (!url) return 'Not Configured';
      const u = new URL(url);
      return u.host;
    } catch {
      return 'Invalid URL';
    }
  }

  public getLlmModel(): string {
    return getGeminiModel() || import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.8-flash';
  }

  public registerDemoFallback(component: string, reason: string): void {
    this.demoComponents.set(component, {
      component,
      reason,
      timestamp: new Date().toISOString(),
    });
    console.warn(`[RuntimeTruth Alert] Demo fallback active for ${component}: ${reason}`);
    this.notify();
  }

  public clearDemoFallback(component: string): void {
    if (this.demoComponents.has(component)) {
      this.demoComponents.delete(component);
      this.notify();
    }
  }

  public getDemoComponents(): DemoComponentEntry[] {
    const list = Array.from(this.demoComponents.values());
    if (this.getDataSource() === 'mock') {
      if (!list.some((c) => c.component === 'DataSource')) {
        list.unshift({
          component: 'DataSource',
          reason: 'VITE_DATA_SOURCE is set to mock, operating on in-memory seed data.',
          timestamp: new Date().toISOString(),
        });
      }
    }
    return list;
  }

  public recordFailedRequest(endpoint: string, status: number | string, error: string): void {
    const entry: FailedRequestEntry = {
      id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      endpoint,
      status,
      error,
    };
    this.failedRequests.unshift(entry);
    if (this.failedRequests.length > 20) {
      this.failedRequests.pop();
    }
    this.notify();
  }

  public getFailedRequests(): FailedRequestEntry[] {
    return [...this.failedRequests];
  }

  public clearFailedRequests(): void {
    this.failedRequests = [];
    this.notify();
  }

  public emitStartupLog(): void {
    if (this.startupLogged) return;
    this.startupLogged = true;

    const source = this.getDataSource();
    const host = this.getSupabaseHost();
    const voice = this.getVoiceProvider();
    const llm = this.getLlmModel();
    const isMock = source === 'mock';

    const logLine = `[PrepSphere Startup Truth] Source: ${source.toUpperCase()} | Host: ${host} | Voice: ${voice} | LLM: ${llm} | FallbacksActive: ${this.demoComponents.size}`;

    if (isMock || this.demoComponents.size > 0) {
      console.warn(`%c${logLine}`, 'color: #ff5555; font-weight: bold; background: #220000; padding: 2px 6px; border-radius: 4px;');
    } else {
      console.info(`%c${logLine}`, 'color: #00ff88; font-weight: bold; background: #002211; padding: 2px 6px; border-radius: 4px;');
    }
  }

  private attachGlobalInterceptors(): void {
    if (typeof window === 'undefined' || !(window as any).fetch) return;
    const originalFetch = window.fetch;
    const self = this;

    window.fetch = async function (...args) {
      const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url || 'unknown';
      try {
        const response = await originalFetch.apply(this, args);
        if (!response.ok && response.status >= 400) {
          // Do not log routine 401 unauthenticated check as an alert
          if (response.status !== 401 || !url.includes('/auth/v1/user')) {
            self.recordFailedRequest(url, response.status, response.statusText || 'HTTP Error');
          }
        }
        return response;
      } catch (err: any) {
        self.recordFailedRequest(url, 'NETWORK_ERROR', err?.message || 'Network request failed');
        throw err;
      }
    };
  }

  // --- Real-time Probes ---

  public async testDbRoundTrip(): Promise<DiagnosticProbeResult> {
    const start = performance.now();
    if (!isSupabaseConfigured()) {
      return {
        name: 'Database Round-Trip',
        status: 'failed',
        message: 'Supabase credentials not configured in environment.',
      };
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        // Read public personas as read check
        const { data, error } = await supabase.from('interviewer_personas').select('id, name').limit(1);
        const durationMs = Math.round(performance.now() - start);
        if (error) {
          return {
            name: 'Database Round-Trip',
            status: 'failed',
            durationMs,
            message: `DB read error: ${error.message} (Code ${error.code})`,
          };
        }
        return {
          name: 'Database Round-Trip',
          status: 'passed',
          durationMs,
          message: `Public read verified in ${durationMs}ms (${data?.length || 0} personas fetched). Sign in to test write isolation.`,
        };
      }

      // Authenticated write + read + update round-trip on profiles
      const probeGoal = `probe-${Date.now()}`;
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ career_goal: probeGoal })
        .eq('id', user.id);

      if (updateErr) {
        return {
          name: 'Database Round-Trip',
          status: 'failed',
          durationMs: Math.round(performance.now() - start),
          message: `Write rejected: ${updateErr.message}`,
        };
      }

      const { data: readData, error: readErr } = await supabase
        .from('profiles')
        .select('id, career_goal')
        .eq('id', user.id)
        .single();

      const durationMs = Math.round(performance.now() - start);
      if (readErr || readData?.career_goal !== probeGoal) {
        return {
          name: 'Database Round-Trip',
          status: 'failed',
          durationMs,
          message: `Readback verification failed: ${readErr?.message || 'Value mismatch'}`,
        };
      }

      return {
        name: 'Database Round-Trip',
        status: 'passed',
        durationMs,
        message: `Write + Read round-trip verified successfully in ${durationMs}ms for user ${user.id}.`,
      };
    } catch (err: any) {
      return {
        name: 'Database Round-Trip',
        status: 'failed',
        durationMs: Math.round(performance.now() - start),
        message: `Exception: ${err?.message || 'Database probe failed'}`,
      };
    }
  }

  public async testStorageBucket(): Promise<DiagnosticProbeResult> {
    const start = performance.now();
    if (!isSupabaseConfigured()) {
      return {
        name: 'Storage Bucket Probe',
        status: 'failed',
        message: 'Supabase credentials not configured.',
      };
    }

    try {
      const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
      const durationMs = Math.round(performance.now() - start);

      if (listErr) {
        // If listBuckets is blocked by RLS, attempt direct probe against 'resumes' bucket
        const probePath = `probe-${Date.now()}.txt`;
        const testBlob = new Blob(['probe'], { type: 'text/plain' });
        const { error: uploadErr } = await supabase.storage.from('resumes').upload(probePath, testBlob);
        
        if (uploadErr && !uploadErr.message.includes('row-level security')) {
          return {
            name: 'Storage Bucket Probe',
            status: 'failed',
            durationMs,
            message: `Bucket 'resumes' inaccessible: ${uploadErr.message}`,
          };
        }
        return {
          name: 'Storage Bucket Probe',
          status: 'passed',
          durationMs,
          message: `Direct bucket probe reached 'resumes' (RLS authenticated write enforced).`,
        };
      }

      const resumesBucket = buckets?.find((b) => b.id === 'resumes' || b.name === 'resumes');
      if (!resumesBucket) {
        return {
          name: 'Storage Bucket Probe',
          status: 'failed',
          durationMs,
          message: `Bucket 'resumes' NOT found. Available buckets: ${buckets?.map((b) => b.name).join(', ') || 'none'}.`,
        };
      }

      return {
        name: 'Storage Bucket Probe',
        status: 'passed',
        durationMs,
        message: `Bucket 'resumes' exists (${resumesBucket.public ? 'Public' : 'Private'}).`,
        details: { bucket: resumesBucket },
      };
    } catch (err: any) {
      return {
        name: 'Storage Bucket Probe',
        status: 'failed',
        durationMs: Math.round(performance.now() - start),
        message: `Storage probe exception: ${err?.message}`,
      };
    }
  }

  public async testEdgeFunctionsHealth(): Promise<Record<string, DiagnosticProbeResult>> {
    const functions = [
      'parse-resume',
      'plan-interview',
      'next-turn',
      'record-turn',
      'evaluate-answer',
      'generate-report',
      'stt-token',
      'heartbeat',
    ];

    const results: Record<string, DiagnosticProbeResult> = {};
    const { url } = getSupabaseCredentials();

    for (const fn of functions) {
      const fnUrl = `${url}/functions/v1/${fn}`;
      const start = performance.now();
      try {
        const resp = await fetch(fnUrl, {
          method: 'OPTIONS',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        const durationMs = Math.round(performance.now() - start);
        if (resp.status < 500) {
          results[fn] = {
            name: fn,
            status: 'passed',
            durationMs,
            message: `Reachable (HTTP ${resp.status}) in ${durationMs}ms`,
          };
        } else {
          results[fn] = {
            name: fn,
            status: 'failed',
            durationMs,
            message: `Server Error HTTP ${resp.status}`,
          };
        }
      } catch (err: any) {
        results[fn] = {
          name: fn,
          status: 'failed',
          durationMs: Math.round(performance.now() - start),
          message: `Network failure: ${err?.message || 'Unreachable'}`,
        };
      }
    }

    return results;
  }
}

export const runtimeTruth = new RuntimeTruthManager();
