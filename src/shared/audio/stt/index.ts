// PrepSphere STT Factory & Provider Selection
// Automatically resolves short-lived token via stt-token Edge Function and instantiates Deepgram, Sarvam, or Browser Recognition.
import { SttAdapter, SttOptions } from './types';
import { DeepgramAdapter } from './deepgramAdapter';
import { SarvamAdapter } from './sarvamAdapter';
import { BrowserSpeechAdapter } from './browserSpeechAdapter';
import { getSupabaseCredentials, isSupabaseConfigured, supabase } from '../../../data/supabase/client';
import { SttTokenResponse } from '../../../data/contracts';

export * from './types';
export * from './audioWorkletPcm';
export * from './browserSpeechAdapter';
export * from './deepgramAdapter';
export * from './sarvamAdapter';

export async function fetchSttCredentials(language = 'en'): Promise<SttTokenResponse> {
  const isSupabase = isSupabaseConfigured();
  const creds = getSupabaseCredentials();

  if (isSupabase && creds.url) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || creds.anonKey;
      const res = await fetch(`${creds.url}/functions/v1/stt-token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          provider: 'auto',
          language,
        }),
      });

      if (res.ok) {
        return (await res.json()) as SttTokenResponse;
      }
    } catch (e) {
      console.warn('Unable to reach stt-token Edge Function, falling back to Browser Recognition:', e);
    }
  }

  return {
    provider: 'browser',
    language,
    model: 'WebSpeechAPI',
    reason: 'Offline or local development mode. Defaulting to browser speech recognition.',
  };
}

export async function createSttAdapter(language = 'en'): Promise<{ adapter: SttAdapter; options: SttOptions }> {
  const credentials = await fetchSttCredentials(language);

  if (credentials.provider === 'deepgram' && credentials.token) {
    return {
      adapter: new DeepgramAdapter(),
      options: {
        token: credentials.token,
        websocketUrl: credentials.websocketUrl,
        language: credentials.language,
      },
    };
  }

  if (credentials.provider === 'sarvam' && credentials.token) {
    return {
      adapter: new SarvamAdapter(),
      options: {
        token: credentials.token,
        websocketUrl: credentials.websocketUrl,
        language: credentials.language,
      },
    };
  }

  return {
    adapter: new BrowserSpeechAdapter(),
    options: {
      language: credentials.language || 'en-US',
    },
  };
}
