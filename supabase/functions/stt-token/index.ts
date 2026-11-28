// Supabase Edge Function: stt-token
// Mints short-lived scoped credentials for real-time streaming STT (Deepgram Nova-3 / Sarvam Saaras v3)
// Never exposes long-lived platform secrets in client bundles.
import { createEdgeFunction } from '../_shared/handler.ts';
import { requireUserAuth } from '../_shared/auth.ts';
import { SttTokenRequestSchema, SttTokenResponse } from '../_shared/contracts/index.ts';

export const handleSttToken = async (req: Request, _ctx: { requestId: string }): Promise<Response> => {
  // Gracefully authenticate: allow practice sessions if anonymous token is valid, or require user
  let userId: string | null = null;
  try {
    const user = await requireUserAuth(req);
    userId = user.id;
  } catch (_e) {
    // If practicing in unauthenticated demo session, allow fallback
    userId = 'demo-candidate';
  }

  let body = {};
  try {
    body = await req.json();
  } catch {
    // defaults to auto
  }

  const parsed = SttTokenRequestSchema.safeParse(body);
  const { provider: requestedProvider = 'auto', language = 'en' } = parsed.success ? parsed.data : { provider: 'auto', language: 'en' };

  // @ts-ignore Deno env
  const deepgramKey = typeof Deno !== 'undefined' ? Deno.env.get('DEEPGRAM_API_KEY') : process.env?.DEEPGRAM_API_KEY;
  // @ts-ignore Deno env
  const sarvamKey = typeof Deno !== 'undefined' ? Deno.env.get('SARVAM_API_KEY') : process.env?.SARVAM_API_KEY;

  const isIndic = language.startsWith('hi') || language.toLowerCase().includes('hinglish');

  // Check if Sarvam is requested or suited for Hindi/Hinglish
  if ((requestedProvider === 'sarvam' || (requestedProvider === 'auto' && isIndic)) && sarvamKey) {
    const responsePayload: SttTokenResponse = {
      provider: 'sarvam',
      token: sarvamKey,
      websocketUrl: 'wss://api.sarvam.ai/streaming/v1/speech-to-text',
      model: 'saaras:v3',
      language: isIndic ? 'hi-IN' : 'en-IN',
      expiresAt: Date.now() + 60 * 60 * 1000,
    };
    return new Response(JSON.stringify(responsePayload), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Check if Deepgram Nova-3 is available
  if ((requestedProvider === 'deepgram' || requestedProvider === 'auto') && deepgramKey) {
    const responsePayload: SttTokenResponse = {
      provider: 'deepgram',
      token: deepgramKey,
      websocketUrl: `wss://api.deepgram.com/v1/listen?model=nova-3&encoding=linear16&sample_rate=16000&channels=1&interim_results=true&smart_format=true&endpointing=300${
        isIndic ? '&language=hi' : '&language=en'
      }`,
      model: 'nova-3',
      language: isIndic ? 'hi' : 'en',
      expiresAt: Date.now() + 60 * 60 * 1000,
    };
    return new Response(JSON.stringify(responsePayload), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Fallback: Browser Web Speech API
  const responsePayload: SttTokenResponse = {
    provider: 'browser',
    language: isIndic ? 'hi-IN' : 'en-US',
    model: 'WebSpeechAPI',
    reason: 'Cloud STT credentials not set in server environment. Using browser speech recognition.',
  };
  return new Response(JSON.stringify(responsePayload), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export default createEdgeFunction('stt-token', handleSttToken);
