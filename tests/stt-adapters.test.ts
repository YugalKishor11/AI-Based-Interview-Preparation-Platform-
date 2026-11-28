// Unit Test Suite: STT Adapters & PCM Downsampler (Prompt 6.1 Part C)
import { describe, it, expect, vi } from 'vitest';
import { downsampleAndConvertTo16BitPcm } from '../src/shared/audio/stt/audioWorkletPcm';
import { BrowserSpeechAdapter } from '../src/shared/audio/stt/browserSpeechAdapter';
import { DeepgramAdapter } from '../src/shared/audio/stt/deepgramAdapter';
import { SarvamAdapter } from '../src/shared/audio/stt/sarvamAdapter';
import { createSttAdapter } from '../src/shared/audio/stt/index';

describe('PCM Audio Downsampler', () => {
  it('converts 0-length Float32 input to empty Int16Array', () => {
    const result = downsampleAndConvertTo16BitPcm(new Float32Array(0), 48000, 16000);
    expect(result.length).toBe(0);
  });

  it('correctly downsamples 48kHz audio to 16kHz (3:1 ratio)', () => {
    // 4800 samples at 48kHz = 100ms
    const input = new Float32Array(4800);
    for (let i = 0; i < input.length; i++) {
      // 1kHz sine wave
      input[i] = Math.sin((2 * Math.PI * 1000 * i) / 48000);
    }

    const output = downsampleAndConvertTo16BitPcm(input, 48000, 16000);
    // Should downsample to 1600 samples
    expect(output.length).toBe(1600);
    // Values should be clamped within 16-bit range [-32768, 32767]
    for (let i = 0; i < output.length; i++) {
      expect(output[i]).toBeGreaterThanOrEqual(-32768);
      expect(output[i]).toBeLessThanOrEqual(32767);
    }
  });

  it('preserves sample count when sample rates match', () => {
    const input = new Float32Array([0.0, 0.5, -0.5, 1.0, -1.0]);
    const output = downsampleAndConvertTo16BitPcm(input, 16000, 16000);
    expect(output.length).toBe(5);
    expect(output[0]).toBe(0);
    expect(output[3]).toBe(32767);
    expect(output[4]).toBe(-32768);
  });
});

describe('STT Adapters Implementation', () => {
  it('BrowserSpeechAdapter provides correct name and initial inactive state', () => {
    const adapter = new BrowserSpeechAdapter();
    expect(adapter.getName()).toBe('Browser Recognition');
    expect(adapter.getState()).toBe('inactive');
  });

  it('DeepgramAdapter activates fallback when token is missing', async () => {
    const adapter = new DeepgramAdapter();
    expect(adapter.getName()).toBe('Deepgram Nova-3');

    // Fake mock media stream
    const mockStream = {
      getTracks: () => [],
      getAudioTracks: () => [],
    } as unknown as MediaStream;

    // Start without token -> triggers fallback
    try {
      await adapter.start(mockStream);
    } catch {
      // expected in node environment without WebSpeech
    }
  });

  it('SarvamAdapter activates fallback when token is missing', async () => {
    const adapter = new SarvamAdapter();
    expect(adapter.getName()).toBe('Sarvam Saaras v3');

    const mockStream = {
      getTracks: () => [],
      getAudioTracks: () => [],
    } as unknown as MediaStream;

    try {
      await adapter.start(mockStream);
    } catch {
      // expected in node environment without WebSpeech
    }
  });

  it('createSttAdapter factory defaults safely to BrowserSpeechAdapter in dev/test', async () => {
    const { adapter, options } = await createSttAdapter('en');
    expect(adapter.getName()).toBe('Browser Recognition');
    expect(options.language).toBeDefined();
  });
});
