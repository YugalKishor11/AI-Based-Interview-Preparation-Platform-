// PrepSphere STT Adapter Interface & Types (Prompt 6.1 Part C)
// Unified interface for Deepgram Nova-3, Sarvam Saaras v3, and Browser Speech API.

export type SttState = 'inactive' | 'connecting' | 'listening' | 'muted' | 'error';

export interface SttWord {
  word: string;
  startMs: number;
  endMs: number;
  confidence?: number;
}

export interface SttFinalTurn {
  text: string;
  words?: SttWord[];
  durationMs: number;
  adapter: string;
  isTyped?: boolean;
}

export interface SttOptions {
  language?: string;
  sampleRate?: number;
  token?: string;
  websocketUrl?: string;
}

export interface SttAdapter {
  start(stream: MediaStream, opts?: SttOptions): Promise<void>;
  stop(): void;
  onPartial(cb: (text: string) => void): void;
  onFinal(cb: (turn: SttFinalTurn) => void): void;
  onError(cb: (err: string) => void): void;
  onState(cb: (state: SttState) => void): void;
  getName(): string;
  getState(): SttState;
}
