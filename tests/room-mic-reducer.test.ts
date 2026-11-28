// Unit Test Suite: Room Reducer Mic & Voice State Transitions (Prompt 6.1 Part C)
import { describe, it, expect } from 'vitest';
import { roomReducer, initialRoomContext, RoomContext } from '../src/features/room/roomReducer';

describe('Room Reducer Mic & Voice Transitions', () => {
  it('initializes with mic in "off" state and zero interim transcript', () => {
    expect(initialRoomContext.micState).toBe('off');
    expect(initialRoomContext.interimCandidateTranscript).toBe('');
    expect(initialRoomContext.silenceWarning).toBe(false);
    expect(initialRoomContext.isMuted).toBe(false);
  });

  it('handles MIC_STATE_CHANGE across all 5 valid states: off, requesting, listening, muted, error', () => {
    let ctx = initialRoomContext;

    ctx = roomReducer(ctx, { type: 'MIC_STATE_CHANGE', micState: 'requesting' });
    expect(ctx.micState).toBe('requesting');

    ctx = roomReducer(ctx, { type: 'MIC_STATE_CHANGE', micState: 'listening' });
    expect(ctx.micState).toBe('listening');

    ctx = roomReducer(ctx, { type: 'MIC_STATE_CHANGE', micState: 'muted' });
    expect(ctx.micState).toBe('muted');

    ctx = roomReducer(ctx, {
      type: 'MIC_STATE_CHANGE',
      micState: 'error',
      errorMessage: 'Microphone permission blocked',
    });
    expect(ctx.micState).toBe('error');
    expect(ctx.micErrorMessage).toBe('Microphone permission blocked');

    ctx = roomReducer(ctx, { type: 'MIC_STATE_CHANGE', micState: 'off' });
    expect(ctx.micState).toBe('off');
  });

  it('switches to candidate_answering and listening on CANDIDATE_START_ANSWER (Spacebar press or mic click)', () => {
    let ctx: RoomContext = { ...initialRoomContext, state: 'listening' };

    ctx = roomReducer(ctx, { type: 'CANDIDATE_START_ANSWER' });
    expect(ctx.state).toBe('candidate_answering');
    expect(ctx.micState).toBe('listening');
    expect(ctx.silenceWarning).toBe(false);
  });

  it('updates live partial transcripts and clears silence warning on SET_INTERIM_TRANSCRIPT', () => {
    let ctx: RoomContext = {
      ...initialRoomContext,
      state: 'candidate_answering',
      silenceWarning: true,
      silenceReason: 'No speech detected after 5 seconds',
    };

    ctx = roomReducer(ctx, { type: 'SET_INTERIM_TRANSCRIPT', text: 'I would design a distributed rate limiter' });
    expect(ctx.interimCandidateTranscript).toBe('I would design a distributed rate limiter');
    expect(ctx.silenceWarning).toBe(false);
  });

  it('triggers 5-second silence warning banner on SET_SILENCE_WARNING', () => {
    let ctx: RoomContext = { ...initialRoomContext, state: 'candidate_answering' };

    ctx = roomReducer(ctx, {
      type: 'SET_SILENCE_WARNING',
      warning: true,
      reason: 'No speech detected after 5 seconds. Check microphone permissions or input volume, or click Type Answer to reply without voice penalty.',
    });

    expect(ctx.silenceWarning).toBe(true);
    expect(ctx.silenceReason).toContain('No speech detected after 5 seconds');
  });

  it('toggles microphone mute via MIC_TOGGLE_MUTE', () => {
    let ctx: RoomContext = { ...initialRoomContext, state: 'candidate_answering', micState: 'listening' };

    ctx = roomReducer(ctx, { type: 'MIC_TOGGLE_MUTE' });
    expect(ctx.isMuted).toBe(true);
    expect(ctx.micState).toBe('muted');

    ctx = roomReducer(ctx, { type: 'MIC_TOGGLE_MUTE' });
    expect(ctx.isMuted).toBe(false);
    expect(ctx.micState).toBe('listening');
  });

  it('records turn and resets interim speech on CANDIDATE_SUBMIT_ANSWER', () => {
    let ctx: RoomContext = {
      ...initialRoomContext,
      state: 'candidate_answering',
      interimCandidateTranscript: 'My architecture uses Redis token buckets',
      currentQuestionIndex: 0,
    };

    ctx = roomReducer(ctx, {
      type: 'CANDIDATE_SUBMIT_ANSWER',
      text: 'My architecture uses Redis token buckets',
      adapter: 'Deepgram Nova-3',
    });

    expect(ctx.state).toBe('processing');
    expect(ctx.interimCandidateTranscript).toBe('');
    expect(ctx.answers).toHaveLength(1);
    expect(ctx.answers[0].text).toBe('My architecture uses Redis token buckets');
    expect(ctx.answers[0].adapter).toBe('Deepgram Nova-3');
  });

  it('registers STT adapter name on SET_STT_ADAPTER_NAME', () => {
    let ctx = initialRoomContext;
    ctx = roomReducer(ctx, { type: 'SET_STT_ADAPTER_NAME', name: 'Deepgram Nova-3' });
    expect(ctx.sttAdapterName).toBe('Deepgram Nova-3');
  });
});
