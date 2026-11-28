// Deepgram Nova-3 Streaming STT Adapter
// Connects to Deepgram Nova-3 via WebSocket with interim results, word timestamps, and smart formatting.
// Automatically falls back to BrowserSpeechAdapter if WebSocket connection is rejected.
import { SttAdapter, SttFinalTurn, SttOptions, SttState, SttWord } from './types';
import { PcmAudioStreamer } from './audioWorkletPcm';
import { BrowserSpeechAdapter } from './browserSpeechAdapter';

export class DeepgramAdapter implements SttAdapter {
  private ws: WebSocket | null = null;
  private pcmStreamer: PcmAudioStreamer;
  private state: SttState = 'inactive';
  private partialCb: ((text: string) => void) | null = null;
  private finalCb: ((turn: SttFinalTurn) => void) | null = null;
  private errorCb: ((err: string) => void) | null = null;
  private stateCb: ((state: SttState) => void) | null = null;
  private startTime = 0;
  private fallbackAdapter: BrowserSpeechAdapter | null = null;

  constructor() {
    this.pcmStreamer = new PcmAudioStreamer(16000);
  }

  getName(): string {
    return this.fallbackAdapter ? this.fallbackAdapter.getName() : 'Deepgram Nova-3';
  }

  getState(): SttState {
    return this.fallbackAdapter ? this.fallbackAdapter.getState() : this.state;
  }

  onPartial(cb: (text: string) => void) {
    this.partialCb = cb;
    if (this.fallbackAdapter) this.fallbackAdapter.onPartial(cb);
  }

  onFinal(cb: (turn: SttFinalTurn) => void) {
    this.finalCb = cb;
    if (this.fallbackAdapter) this.fallbackAdapter.onFinal(cb);
  }

  onError(cb: (err: string) => void) {
    this.errorCb = cb;
    if (this.fallbackAdapter) this.fallbackAdapter.onError(cb);
  }

  onState(cb: (state: SttState) => void) {
    this.stateCb = cb;
    if (this.fallbackAdapter) this.fallbackAdapter.onState(cb);
  }

  private setState(newState: SttState) {
    this.state = newState;
    if (this.stateCb) this.stateCb(newState);
  }

  async start(stream: MediaStream, opts?: SttOptions): Promise<void> {
    this.stop();

    const token = opts?.token;
    if (!token) {
      console.warn('Deepgram token not supplied, activating BrowserSpeechAdapter fallback');
      return this.activateFallback(stream, opts);
    }

    this.setState('connecting');
    this.startTime = Date.now();

    const wsUrl =
      opts?.websocketUrl ||
      `wss://api.deepgram.com/v1/listen?model=nova-3&encoding=linear16&sample_rate=16000&channels=1&interim_results=true&smart_format=true&endpointing=300${
        opts?.language ? `&language=${opts.language}` : ''
      }`;

    try {
      // In browsers, Deepgram accepts authentication via the Sec-WebSocket-Protocol header: ['token', token]
      this.ws = new WebSocket(wsUrl, ['token', token]);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        this.setState('listening');
        // Begin streaming 16 kHz PCM audio chunks over WebSocket
        this.pcmStreamer.start(stream, (chunk) => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(chunk);
          }
        });
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const alt = data.channel?.alternatives?.[0];
          if (!alt) return;

          const transcript = alt.transcript || '';
          const isFinal = data.is_final || data.speech_final;

          if (!transcript.trim()) return;

          if (!isFinal && this.partialCb) {
            this.partialCb(transcript.trim());
          }

          if (isFinal && this.finalCb) {
            const words: SttWord[] = (alt.words || []).map((w: any) => ({
              word: w.word || '',
              startMs: Math.round((w.start || 0) * 1000),
              endMs: Math.round((w.end || 0) * 1000),
              confidence: w.confidence,
            }));

            const durationMs = Date.now() - this.startTime;
            this.finalCb({
              text: transcript.trim(),
              words,
              durationMs,
              adapter: 'Deepgram Nova-3',
            });
            this.startTime = Date.now();
          }
        } catch (e) {
          console.warn('Deepgram message parsing error:', e);
        }
      };

      this.ws.onerror = (e) => {
        console.warn('Deepgram WebSocket error, falling back to Browser Speech API:', e);
        this.activateFallback(stream, opts);
      };

      this.ws.onclose = () => {
        if (this.state === 'listening' && !this.fallbackAdapter) {
          this.setState('inactive');
        }
      };
    } catch (err) {
      console.warn('Deepgram connection failed, activating browser speech fallback:', err);
      return this.activateFallback(stream, opts);
    }
  }

  private async activateFallback(stream: MediaStream, opts?: SttOptions): Promise<void> {
    this.pcmStreamer.stop();
    this.fallbackAdapter = new BrowserSpeechAdapter();
    if (this.partialCb) this.fallbackAdapter.onPartial(this.partialCb);
    if (this.finalCb) this.fallbackAdapter.onFinal(this.finalCb);
    if (this.errorCb) this.fallbackAdapter.onError(this.errorCb);
    if (this.stateCb) this.fallbackAdapter.onState(this.stateCb);
    return this.fallbackAdapter.start(stream, opts);
  }

  stop(): void {
    this.pcmStreamer.stop();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          // Send Deepgram close stream message
          this.ws.send(JSON.stringify({ type: 'CloseStream' }));
        }
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    if (this.fallbackAdapter) {
      this.fallbackAdapter.stop();
      this.fallbackAdapter = null;
    }
    this.setState('inactive');
  }
}
