// tests/conversation-engine.test.ts
// Unit tests for Pre-Checks, Decision Policy, Reply Guard, and Question Seeds
process.env.ALLOW_LEGACY_BANK = 'true';

import { describe, it, expect } from 'vitest';
import { runTurnPreChecks } from '../src/shared/ai/preChecks';
import { decideNextMove, type TurnAnalysis, type ConversationStateInput } from '../src/shared/ai/decisionPolicy';
import { guardReply, cleanPraisePhrases, enforceSingleQuestionMark, calculateTextSimilarity } from '../src/shared/ai/replyGuard';
import { selectQuestionSeeds, QUESTION_SEEDS } from '../src/data/taxonomy/questionSeeds';

describe('Step 1: Deterministic Turn Pre-Checks', () => {
  it('detects empty or whitespace inputs', () => {
    const res = runTurnPreChecks({ text: '   \n  \t' });
    expect(res.hasFailed).toBe(true);
    expect(res.overrideIntent).toBe('silence_or_noise');
  });

  it('detects low STT confidence on short inputs', () => {
    const res = runTurnPreChecks({ text: 'yeah um', sttConfidence: 0.25 });
    expect(res.hasFailed).toBe(true);
    expect(res.overrideIntent).toBe('silence_or_noise');
  });

  it('detects repeat requests', () => {
    const res1 = runTurnPreChecks({ text: 'Can you repeat the question please?' });
    expect(res1.overrideIntent).toBe('repeat_request');

    const res2 = runTurnPreChecks({ text: 'pardon' });
    expect(res2.overrideIntent).toBe('repeat_request');
  });

  it('detects skip requests and "I don\'t know"', () => {
    const res1 = runTurnPreChecks({ text: "I don't know" });
    expect(res1.overrideIntent).toBe('dont_know');

    const res2 = runTurnPreChecks({ text: 'no idea' });
    expect(res2.overrideIntent).toBe('dont_know');

    const res3 = runTurnPreChecks({ text: 'can we skip this question?' });
    expect(res3.overrideIntent).toBe('skip_request');
  });

  it('detects filler-only inputs', () => {
    const res = runTurnPreChecks({ text: 'um uh like er' });
    expect(res.hasFailed).toBe(true);
    expect(res.overrideIntent).toBe('low_effort');
  });

  it('detects repeated single words and keyboard mash', () => {
    const res1 = runTurnPreChecks({ text: 'test test test test' });
    expect(res1.overrideIntent).toBe('gibberish');

    const res2 = runTurnPreChecks({ text: 'asdfghjkl zxcvbnm' });
    expect(res2.overrideIntent).toBe('gibberish');
  });

  it('passes normal substantive candidate answers', () => {
    const res = runTurnPreChecks({
      text: 'I used Redis sliding window logs to track user request rates and throttle exceeding tenants.',
    });
    expect(res.hasFailed).toBe(false);
    expect(res.wordCount).toBeGreaterThan(10);
  });
});

describe('Step 2: Deterministic Decision Policy & Non-Answer Ladder', () => {
  const baseState: ConversationStateInput = {
    currentQuestionIndex: 0,
    totalQuestions: 5,
    followUpsUsed: 0,
    consecutiveNonAnswers: 0,
    totalNonAnswers: 0,
    timeRemainingSeconds: 1200,
    offTopicCount: 0,
    phase: 'core',
  };

  it('triggers ladder step 1 (ask_again) on 1st non-answer', () => {
    const analysis: TurnAnalysis = {
      intent: 'gibberish',
      answerQuality: 'none',
      relevance: 0,
      anchors: [],
      claims: [],
      gaps: ['No answer'],
      confidence: 1,
    };
    const decision = decideNextMove(analysis, { ...baseState, consecutiveNonAnswers: 0 });
    expect(decision.move).toBe('ask_again');
    expect(decision.advanceQuestion).toBe(false);
    expect(decision.markAsNonAnswer).toBe(true);
  });

  it('triggers ladder step 2 (simplify_or_hint_offer) on 2nd consecutive non-answer', () => {
    const analysis: TurnAnalysis = {
      intent: 'low_effort',
      answerQuality: 'none',
      relevance: 0,
      anchors: [],
      claims: [],
      gaps: ['No answer'],
      confidence: 1,
    };
    const decision = decideNextMove(analysis, { ...baseState, consecutiveNonAnswers: 1 });
    expect(decision.move).toBe('simplify_or_hint_offer');
    expect(decision.advanceQuestion).toBe(false);
    expect(decision.markAsNonAnswer).toBe(true);
  });

  it('triggers ladder step 3 (move_on) on 3rd consecutive non-answer and advances question', () => {
    const analysis: TurnAnalysis = {
      intent: 'silence_or_noise',
      answerQuality: 'none',
      relevance: 0,
      anchors: [],
      claims: [],
      gaps: ['No answer'],
      confidence: 1,
    };
    const decision = decideNextMove(analysis, { ...baseState, consecutiveNonAnswers: 2 });
    expect(decision.move).toBe('move_on');
    expect(decision.advanceQuestion).toBe(true);
    expect(decision.nextQuestionIndex).toBe(1);
    expect(decision.markAsNonAnswer).toBe(true);
  });

  it('probes anchor when substantive answer is provided and follow-ups < 2', () => {
    const analysis: TurnAnalysis = {
      intent: 'answer',
      answerQuality: 'strong',
      relevance: 0.9,
      anchors: ['Redis cluster with Lua scripts'],
      claims: ['implemented atomic decrement in Redis'],
      gaps: ['failure mode handling'],
      confidence: 0.95,
    };
    const decision = decideNextMove(analysis, { ...baseState, followUpsUsed: 0 });
    expect(decision.move).toBe('follow_up');
    expect(decision.targetAnchor).toBe('Redis cluster with Lua scripts');
    expect(decision.advanceQuestion).toBe(false);
  });

  it('advances question when follow-ups reach limit of 2', () => {
    const analysis: TurnAnalysis = {
      intent: 'answer',
      answerQuality: 'strong',
      relevance: 0.9,
      anchors: ['circuit breaker'],
      claims: [],
      gaps: [],
      confidence: 0.9,
    };
    const decision = decideNextMove(analysis, { ...baseState, followUpsUsed: 2 });
    expect(decision.move).toBe('acknowledge_and_move_on');
    expect(decision.advanceQuestion).toBe(true);
    expect(decision.nextQuestionIndex).toBe(1);
  });

  it('wraps up session when time remaining is < 90 seconds', () => {
    const analysis: TurnAnalysis = {
      intent: 'answer',
      answerQuality: 'adequate',
      relevance: 0.8,
      anchors: [],
      claims: [],
      gaps: [],
      confidence: 0.9,
    };
    const decision = decideNextMove(analysis, { ...baseState, timeRemainingSeconds: 60 });
    expect(decision.move).toBe('wrap_up');
    expect(decision.isCompleted).toBe(true);
  });
});

describe('Step 4: Reply Guard & Anti-Sycophancy', () => {
  it('strips all sycophantic praise phrases', () => {
    const badReply = 'Great explanation! Excellent job. Congratulations on using Redis. How did you handle cache stampedes?';
    const cleaned = cleanPraisePhrases(badReply);
    expect(cleaned.modified).toBe(true);
    expect(cleaned.cleaned).not.toMatch(/great explanation/i);
    expect(cleaned.cleaned).not.toMatch(/congratulations/i);
    expect(cleaned.cleaned).not.toMatch(/excellent job/i);
  });

  it('enforces exactly one question mark', () => {
    const multiQuestion = 'How did you scale the database? And did you use sharding?';
    const singleQ = enforceSingleQuestionMark(multiQuestion, 'follow_up');
    const qCount = (singleQ.match(/\?/g) || []).length;
    expect(qCount).toBe(1);
  });

  it('enforces anchor grounding for follow-ups', () => {
    const reply = guardReply({
      rawReply: 'How did you measure latency under peak load?',
      move: 'follow_up',
      targetAnchor: 'Kafka message queue',
    });
    expect(reply.sanitizedReply.toLowerCase()).toContain('kafka message queue');
  });

  it('detects string similarity to prevent duplicate questions', () => {
    const sim = calculateTextSimilarity(
      'How do you design a distributed rate limiter with Redis?',
      'How would you design a distributed rate limiter using Redis?'
    );
    expect(sim).toBeGreaterThanOrEqual(0.65);
  });
});

describe('Question Seeds Architecture', () => {
  it('has valid seed definitions across role families', () => {
    expect(QUESTION_SEEDS.length).toBeGreaterThanOrEqual(8);
    for (const seed of QUESTION_SEEDS) {
      expect(seed.id).toBeDefined();
      expect(seed.topic).toBeDefined();
      expect(seed.seed_question.length).toBeGreaterThan(20);
      expect(seed.follow_up_angles.length).toBeGreaterThanOrEqual(2);
      expect(seed.private_good_answer_signals.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('tailors questions dynamically to candidate resume skills', () => {
    const seeds = selectQuestionSeeds({
      roleFamily: 'backend',
      candidateSkills: ['kafka', 'go', 'redis'],
      count: 3,
    });
    expect(seeds.length).toBe(3);
    const combined = seeds.map((s) => s.seed_question).join(' ').toLowerCase();
    expect(combined).toMatch(/pipeline|redis|service/i);
  });
});
