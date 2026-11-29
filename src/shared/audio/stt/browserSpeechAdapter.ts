// Browser Speech Recognition Adapter (Web Speech API)
// Provides zero-dependency native speech recognition with interim captions and final turns.
// Labelled clearly as "Browser Recognition".
import { SttAdapter, SttFinalTurn, SttOptions, SttState } from './types';

// Web Speech API interface augmentation
interface IWindowSpeech extends Window {
  webkitSpeechRecognition?: any;
  SpeechRecognition?: any;
}

export class BrowserSpeechAdapter implements SttAdapter {
  private recognition: any = null;
  private state: SttState = 'inactive';
  private partialCb: ((text: string) => void) | null = null;
  private finalCb: ((turn: SttFinalTurn) => void) | null = null;
  private errorCb: ((err: string) => void) | null = null;
  private stateCb: ((state: SttState) => void) | null = null;
  private startTime = 0;
  private shouldRestart = false;
  private activeLanguage = 'en-US';
  private instanceId = Math.random().toString(36).substring(2, 7);

  getName(): string {
    return 'Browser Recognition';
  }

  getState(): SttState {
    return this.state;
  }

  onPartial(cb: (text: string) => void) {
    this.partialCb = cb;
  }

  onFinal(cb: (turn: SttFinalTurn) => void) {
    this.finalCb = cb;
  }

  onError(cb: (err: string) => void) {
    this.errorCb = cb;
  }

  onState(cb: (state: SttState) => void) {
    this.stateCb = cb;
  }

  private setState(newState: SttState) {
    this.state = newState;
    if (this.stateCb) this.stateCb(newState);
  }

  async start(_stream: MediaStream, opts?: SttOptions): Promise<void> {
    if (typeof window === 'undefined') {
      throw new Error('BrowserSpeechAdapter requires a browser environment.');
    }

    const win = window as unknown as IWindowSpeech;
    const SpeechRecognitionClass = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      const msg = 'Web Speech API is not supported in this browser. Please use Google Chrome or Edge, or enter typed answers.';
      this.setState('error');
      if (this.errorCb) this.errorCb(msg);
      throw new Error(msg);
    }

    this.stop();

    this.activeLanguage = opts?.language || 'en-US';
    this.setState('connecting');

    try {
      this.recognition = new SpeechRecognitionClass();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = this.activeLanguage;
      this.recognition.maxAlternatives = 1;

      this.startTime = Date.now();
      this.shouldRestart = true;

      this.recognition.onstart = () => {
        this.setState('listening');
      };

      this.recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          const text = item[0]?.transcript || '';
          if (import.meta.env?.VITE_SHOW_DEV === 'true') {
            console.debug(`[STT Event] instance=${this.instanceId} idx=${i} resultIndex=${event.resultIndex} isFinal=${item.isFinal} text="${text}"`);
          }
          if (item.isFinal) {
            finalTranscript += text;
          } else {
            interimTranscript += text;
          }
        }

        if (interimTranscript && this.partialCb) {
          this.partialCb(interimTranscript.trim());
        }

        if (finalTranscript.trim()) {
          const durationMs = Date.now() - this.startTime;
          if (this.finalCb) {
            this.finalCb({
              text: finalTranscript.trim(),
              durationMs,
              adapter: 'Browser Recognition',
            });
          }
          // Reset turn start time for next turn
          this.startTime = Date.now();
        }
      };

      this.recognition.onerror = (event: any) => {
        // 'no-speech' is expected during quiet intervals, do not abort
        if (event.error === 'no-speech') {
          return;
        }
        console.warn('Browser Speech recognition warning/error:', event.error);
        if (event.error === 'not-allowed') {
          this.setState('error');
          if (this.errorCb) this.errorCb('Microphone permission blocked by browser.');
        } else if (this.errorCb) {
          this.errorCb(`Speech recognition error: ${event.error}`);
        }
      };

      this.recognition.onend = () => {
        if (this.shouldRestart && this.state === 'listening') {
          try {
            this.recognition.start();
          } catch {
            this.setState('inactive');
          }
        } else {
          this.setState('inactive');
        }
      };

      this.recognition.start();
    } catch (err: any) {
      this.setState('error');
      if (this.errorCb) this.errorCb(err.message || 'Failed to start browser speech recognition');
      throw err;
    }
  }

  stop(): void {
    this.shouldRestart = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
        this.recognition.abort();
      } catch {}
      this.recognition = null;
    }
    this.setState('inactive');
  }
}
