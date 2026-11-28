// PrepSphere 16 kHz Mono Linear PCM Audio Processor
// Converts Float32 browser microphone streams into 16-bit Linear PCM Little-Endian
// matching Deepgram Nova-3 and Sarvam Saaras v3 real-time WebSocket expectations.

export function downsampleAndConvertTo16BitPcm(
  input: Float32Array,
  inputSampleRate: number,
  outputSampleRate = 16000
): Int16Array {
  if (input.length === 0) return new Int16Array(0);

  if (inputSampleRate === outputSampleRate) {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return output;
  }

  const sampleRatio = inputSampleRate / outputSampleRate;
  const newLength = Math.round(input.length / sampleRatio);
  const output = new Int16Array(newLength);

  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < output.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRatio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += input[i];
      count++;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    output[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }

  return output;
}

export class PcmAudioStreamer {
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private muteGain: GainNode | null = null;
  private onPcmData: ((pcmChunk: ArrayBuffer) => void) | null = null;
  private isRunning = false;

  constructor(private targetSampleRate = 16000) {}

  start(
    stream: MediaStream,
    onChunk: (pcmChunk: ArrayBuffer) => void,
    externalCtx?: AudioContext | null
  ) {
    if (this.isRunning) {
      this.stop();
    }

    this.onPcmData = onChunk;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = externalCtx || (AudioCtx ? new AudioCtx() : null);

      if (!this.audioCtx) {
        console.warn('AudioContext unavailable for PCM streaming');
        return;
      }

      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      this.sourceNode = this.audioCtx.createMediaStreamSource(stream);
      // Buffer size 4096 frames = ~85-92ms per chunk at 44.1k/48k
      this.processorNode = this.audioCtx.createScriptProcessor(4096, 1, 1);
      const inputSampleRate = this.audioCtx.sampleRate;

      this.processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!this.isRunning) return;
        const inputData = event.inputBuffer.getChannelData(0);
        const pcm16 = downsampleAndConvertTo16BitPcm(
          inputData,
          inputSampleRate,
          this.targetSampleRate
        );
        if (this.onPcmData && pcm16.byteLength > 0) {
          this.onPcmData(pcm16.buffer as ArrayBuffer);
        }
      };

      this.sourceNode.connect(this.processorNode);

      // Connect to muted destination so the WebAudio clock processes frames continuously
      this.muteGain = this.audioCtx.createGain();
      this.muteGain.gain.value = 0;
      this.processorNode.connect(this.muteGain);
      this.muteGain.connect(this.audioCtx.destination);

      this.isRunning = true;
    } catch (err) {
      console.warn('Failed to start PCM audio streamer:', err);
    }
  }

  stop() {
    this.isRunning = false;
    if (this.processorNode) {
      try {
        this.processorNode.disconnect();
      } catch {}
      this.processorNode = null;
    }
    if (this.muteGain) {
      try {
        this.muteGain.disconnect();
      } catch {}
      this.muteGain = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }
    this.onPcmData = null;
  }
}
