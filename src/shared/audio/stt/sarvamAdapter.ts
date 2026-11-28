// Sarvam Saaras v3 Streaming STT Adapter
// Connects to Sarvam Saaras v3 for Indian English, Hindi, and Hinglish streaming transcription.
// Automatically falls back to BrowserSpeechAdapter if WebSocket is unreachable.
import { SttAdapter, SttFinalTurn, SttOptions, SttState } from './types';
import { PcmAudioStreamer } from './audioWorkletPcm';
import { BrowserSpeechAdapter } from './browserSpeechAdapter';

export class SarvamAdapter implements SttAdapter {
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
    return this.fallbackAdapter ? this.fallbackAdapter.getName() : 'Sarvam Saaras v3';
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
      console.warn('Sarvam token not supplied, activating BrowserSpeechAdapter fallback');
      return this.activateFallback(stream, opts);
    }

    this.setState('connecting');
    this.startTime = Date.now();

    const wsUrl = opts?.websocketUrl || 'wss://api.sarvam.ai/streaming/v1/speech-to-text';

    try {
      this.ws = new WebSocket(wsUrl, ['api-key', token]);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        this.setState('listening');
        // Initial config message for Sarvam Saaras v3
        this.ws?.send(
          JSON.stringify({
            model: 'saaras:v3',
            language_code: opts?.language || 'hi-IN',
            sample_rate: 16000,
            encoding: 'linear16',
          })
        );

        this.pcmStreamer.start(stream, (chunk) => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(chunk);
          }
        });
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const transcript = data.transcript || data.text || '';
          const isFinal = data.is_final || data.type === 'final';

          if (!transcript.trim()) return;

          if (!isFinal && this.partialCb) {
            this.partialCb(transcript.trim());
          }

          if (isFinal && this.finalCb) {
            const durationMs = Date.now() - this.startTime;
            this.finalCb({
              text: transcript.trim(),
              durationMs,
              adapter: 'Sarvam Saaras v3',
            });
            this.startTime = Date.now();
          }
        } catch (e) {
          console.warn('Sarvam message parsing error:', e);
        }
      };

      this.ws.onerror = (_e) => {
        this.activateFallback(stream, opts);
      };

      this.ws.onclose = () => {
        if (this.state === 'listening' && !this.fallbackAdapter) {
          this.setState('inactive');
        }
      };
    } catch {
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
