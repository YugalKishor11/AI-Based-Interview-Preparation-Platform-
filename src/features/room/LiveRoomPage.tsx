import React, { useReducer, useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { roomReducer, initialRoomContext } from './roomReducer';
import { NextTurnResponse, ResumableInterviewState } from '../../data/contracts';
import { VoiceOrb, VoiceOrbState } from '../../shared/ui/VoiceOrb';
import { FluidWave } from '../../shared/ui/FluidWave';
import { RgbBorder } from '../../shared/ui/RgbBorder';
import { GlassCard } from '../../shared/ui/GlassCard';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { CodePanel } from './CodePanel';
import { CaptionBar } from './CaptionBar';
import { TranscriptTurn, TurnData } from './TranscriptTurn';
import { createSttAdapter, SttAdapter, SttOptions } from '../../shared/audio/stt';
import { useMicStream } from '../../shared/hooks/useMicStream';
import { useAudioLevel } from '../../shared/hooks/useAudioLevel';
import { SEED_PERSONAS } from '../../data/mock/seed';
import { ttsService } from '../../shared/audio/ttsService';
import { getVoiceConfig } from '../../shared/audio/voiceRegistry';
import { isGeminiConfigured, getGeminiModel } from '../../shared/ai/geminiService';
import { getSupabaseCredentials, isSupabaseConfigured, supabase } from '../../data/supabase/client';
import { normalizeQuestionText } from '../../../supabase/functions/_shared/repeatGuard';
import { getTailoredQuestions, findRoleFamily, RoleQuestion } from '../../data/taxonomy/roleFamilies';
import { generateDynamicReport } from '../../data/reports/reportGenerator';
import { conversationEngine } from '../../shared/ai/conversationEngine';
import { CandidateProfile } from '../../data/contracts/resumeProfile';
import { getRolePack } from '../../data/taxonomy/rolePacks';
import { InterviewBrief, buildInterviewBrief } from '../../shared/ai/interviewBrief';
import { CoverageState, createInitialCoverage, formatCurrentTopicBadge, getNextThreadHint } from '../../shared/ai/coverageTracker';
import { generateWarmOpening } from '../../shared/ai/openingGenerator';
import { deduplicateSpeech, mergeSpeechTurn } from '../../shared/audio/stt/speechDeduplication';
import { ConversationDebugPanel, TurnDebugData } from './ConversationDebugPanel';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Keyboard,
  Clock,
  Sparkles,
  PhoneOff,
  Send,
  Volume2,
  Wifi,
  Bot,
  AlertTriangle,
  Terminal,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../shared/ui/Dialog';

// Deprecated legacy bank stub removed. Prompt 6E Conversation-First Interview Brief active.
export const SCRIPTED_QUESTIONS: Array<{ qIndex: number; text: string }> = [];

interface ConversationTurn {
  role: 'interviewer' | 'candidate';
  text: string;
  timestamp: string;
}

// Real-time Conversation Engine Adapter (Prompt 6E Conversation-First)
async function callNextTurnApi(params: {
  sessionId: string;
  turnSeq: number;
  answerText: string;
  typed: boolean;
  elapsedSeconds: number;
  persona: any;
  currentQuestionText: string;
  nextQuestionSeedText?: string;
  history: Array<{ role: 'interviewer' | 'candidate'; text: string }>;
  sttConfidence?: number;
  currentQuestionIndex: number;
  totalQuestions: number;
  brief?: InterviewBrief;
  coverage?: CoverageState;
  candidateProfile?: CandidateProfile | null;
}): Promise<{
  response: NextTurnResponse;
  analysis: any;
  decision: any;
  guard: any;
  latencyMs: number;
  model: string;
  updatedCoverage?: CoverageState;
  currentTopicTitle?: string;
  sourceTag?: string;
}> {
  const resumeKey = `prepsphere_resumable_${params.sessionId}`;
  let resumableState: ResumableInterviewState = {
    turn_seq: params.turnSeq,
    position: params.currentQuestionIndex,
    followups_used_for_current: 0,
    asked_question_ids: [],
    asked_texts_normalized: [],
    elapsed_ms: params.elapsedSeconds * 1000,
    is_completed: false,
    candidate_claims: [],
    consecutive_non_answers: 0,
    total_non_answers: 0,
    recent_openings: [],
    covered_topics: [],
    off_topic_count: 0,
  };

  try {
    const stored = localStorage.getItem(resumeKey);
    if (stored) {
      resumableState = { ...resumableState, ...JSON.parse(stored) };
    }
  } catch { }

  const result = await conversationEngine.executeTurn({
    sessionId: params.sessionId,
    turnSeq: params.turnSeq,
    candidateText: params.answerText,
    sttConfidence: params.sttConfidence,
    currentQuestionText: params.currentQuestionText,
    nextQuestionSeedText: params.nextQuestionSeedText,
    persona: params.persona,
    conversationHistory: params.history,
    candidateClaims: resumableState.candidate_claims || [],
    askedQuestionsNormalized: resumableState.asked_texts_normalized || [],
    consecutiveNonAnswers: resumableState.consecutive_non_answers || 0,
    totalNonAnswers: resumableState.total_non_answers || 0,
    followUpsUsed: resumableState.followups_used_for_current || 0,
    currentQuestionIndex: params.currentQuestionIndex,
    totalQuestions: params.totalQuestions,
    timeRemainingSeconds: Math.max(0, 1800 - params.elapsedSeconds),
    offTopicCount: resumableState.off_topic_count || 0,
    recentOpenings: resumableState.recent_openings || [],
    brief: params.brief,
    coverage: params.coverage,
    candidateProfile: params.candidateProfile,
  });

  const nextPos = result.decision.advanceQuestion
    ? result.decision.nextQuestionIndex
    : params.currentQuestionIndex;

  const newFollowups = result.decision.resetFollowUps
    ? 0
    : (resumableState.followups_used_for_current || 0) +
    (result.decision.move === 'follow_up' || result.decision.move === 'probe' ? 1 : 0);

  const updatedConsecutiveNonAnswers = result.decision.markAsNonAnswer
    ? (resumableState.consecutive_non_answers || 0) + 1
    : 0;

  const updatedTotalNonAnswers = result.decision.markAsNonAnswer
    ? (resumableState.total_non_answers || 0) + 1
    : resumableState.total_non_answers || 0;

  const updatedResumable: ResumableInterviewState = {
    turn_seq: params.turnSeq + 1,
    position: nextPos,
    followups_used_for_current: newFollowups,
    asked_question_ids: [...resumableState.asked_question_ids, `seed-${params.currentQuestionIndex}`],
    asked_texts_normalized: [
      ...resumableState.asked_texts_normalized,
      normalizeQuestionText(result.spokenText),
    ],
    elapsed_ms: params.elapsedSeconds * 1000,
    active_question_text: result.spokenText,
    is_completed: result.decision.isCompleted,
    candidate_claims: [...(resumableState.candidate_claims || []), ...result.analysis.claims],
    consecutive_non_answers: updatedConsecutiveNonAnswers,
    total_non_answers: updatedTotalNonAnswers,
    recent_openings: [
      ...(resumableState.recent_openings || []),
      result.spokenText.split(/\s+/)[0] || '',
    ],
    covered_topics: resumableState.covered_topics || [],
    off_topic_count:
      (resumableState.off_topic_count || 0) + (result.analysis.intent === 'off_topic' ? 1 : 0),
  };

  try {
    localStorage.setItem(resumeKey, JSON.stringify(updatedResumable));
  } catch { }

  const responsePayload: NextTurnResponse = {
    action: result.decision.isCompleted
      ? 'wrap_up'
      : result.decision.advanceQuestion
        ? 'next_question'
        : 'ask_followup',
    spokenText: result.spokenText,
    position: nextPos,
    turnSeq: params.turnSeq + 1,
    questionId: `seed-${nextPos}`,
    reason: result.decision.rationale,
    timeRemainingSeconds: Math.max(0, 1800 - params.elapsedSeconds),
    nextQuestionIndex: nextPos,
    fallbackUsed: result.usedFallback,
  };

  return {
    response: responsePayload,
    analysis: result.analysis,
    decision: result.decision,
    guard: result.guard,
    latencyMs: result.latencyMs,
    model: result.model,
    updatedCoverage: result.updatedCoverage,
    currentTopicTitle: result.currentTopicTitle,
    sourceTag: result.sourceTag,
  };
}

export const LiveRoomPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const sessionId = id || searchParams.get('sessionId') || 'live-101';
  const [context, dispatch] = useReducer(roomReducer, initialRoomContext);

  const initialPersonaId =
    searchParams.get('personaId') ||
    localStorage.getItem('prepsphere_selected_persona_id') ||
    'p4';
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(initialPersonaId);
  const interviewer = SEED_PERSONAS.find((p) => p.id === selectedPersonaId) || SEED_PERSONAS[3];
  const voiceConfig = getVoiceConfig(selectedPersonaId);

  // Audio pipeline & STT
  const {
    stream,
    analyserNode,
    permissionState,
    errorMessage: micErrorMessage,
    requestPermission,
    stop: stopMic,
    isMuted,
    toggleMute,
    resumeAudioContext,
  } = useMicStream(true);
  const audioLevel = useAudioLevel(analyserNode);

  const sttAdapterRef = useRef<SttAdapter | null>(null);
  const sttOptionsRef = useRef<SttOptions | null>(null);
  const accumulatedSpeechRef = useRef<string>('');
  const silenceTimerRef = useRef<any>(null);
  const silenceWatchdogRef = useRef<any>(null);
  const isCandidateSpeakingRef = useRef<boolean>(false);

  const lastSubmittedAnswerRef = useRef<{ text: string; time: number } | null>(null);

  // Candidate Profile Resolution (Prompt 6E: E1)
  const [candidateProfile] = useState<CandidateProfile | null>(() => {
    try {
      const perSession = localStorage.getItem(`prepsphere_profile_${sessionId}`);
      if (perSession) return JSON.parse(perSession);
      const planStr = localStorage.getItem(`prepsphere_plan_${sessionId}`) || localStorage.getItem('prepsphere_current_plan');
      if (planStr) {
        const parsed = JSON.parse(planStr);
        if (parsed.candidateProfile) return parsed.candidateProfile;
      }
      const stored = localStorage.getItem('prepsphere_candidate_profile');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Conversation-First Interview Brief & Coverage Tracker (Prompt 6E: E1)
  const [brief] = useState<InterviewBrief>(() => {
    let targetRole = 'AI / Machine Learning Engineer';
    let level = 'Senior';
    let duration = 30;
    try {
      const planStr = localStorage.getItem(`prepsphere_plan_${sessionId}`) || localStorage.getItem('prepsphere_current_plan');
      if (planStr) {
        const parsed = JSON.parse(planStr);
        if (parsed.targetRole) targetRole = parsed.targetRole;
        if (parsed.experienceLevel) level = parsed.experienceLevel;
        if (parsed.durationMinutes) duration = parsed.durationMinutes;
      }
    } catch { }
    return buildInterviewBrief({
      sessionId,
      profile: candidateProfile,
      roleTitle: targetRole,
      experienceLevel: level,
      durationMinutes: duration,
    });
  });

  const [coverage, setCoverage] = useState<CoverageState>(() => createInitialCoverage(brief));
  const rolePack = getRolePack(brief.roleFamily);
  const tabLabel = rolePack.tabLabel || 'Notes & Equations';

  // Map threads to RoleQuestion structure for downstream report compatibility
  const activeQuestions: RoleQuestion[] = brief.threads.map((thread, idx) => ({
    id: thread.id,
    position: idx + 1,
    topic: thread.title,
    text: thread.resumeEvidenceSnippet || thread.whyItMatters,
    guidance: thread.depthLadder.senior,
    expectedKeywords: thread.probingAngles,
  }));

  // Room state
  const [typedAnswer, setTypedAnswer] = useState('');
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [sideView, setSideView] = useState<'transcript' | 'code'>('transcript');
  const [isProcessingAi, setIsProcessingAi] = useState(false);
  const [voiceDegraded, setVoiceDegraded] = useState(false);
  const [ttsBlocked, setTtsBlocked] = useState(false);
  const [currentCaption, setCurrentCaption] = useState('');

  // Conversation Debug Panel telemetry state (C0 & C1)
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [debugTurns, setDebugTurns] = useState<TurnDebugData[]>([]);

  // Toggle debug panel with Ctrl+Shift+D
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setIsDebugOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Speech Guards & Turn State
  const spokenTurnSeqsRef = useRef<Set<number>>(new Set());
  const [conversationTurns, setConversationTurns] = useState<TurnData[]>([]);
  const isGeminiLive = isGeminiConfigured();

  // STT Adapter Initialization effect (Deepgram Nova-3 / Sarvam / Browser Recognition)
  useEffect(() => {
    let mounted = true;
    createSttAdapter('en').then(({ adapter, options }) => {
      if (!mounted) return;
      sttAdapterRef.current = adapter;
      sttOptionsRef.current = options;
      dispatch({ type: 'SET_STT_ADAPTER_NAME', name: adapter.getName() });

      adapter.onPartial((partialText) => {
        // Partial text is strictly isolated to live captions preview (E8)
        dispatch({ type: 'SET_INTERIM_TRANSCRIPT', text: partialText });
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        if (silenceWatchdogRef.current) {
          clearTimeout(silenceWatchdogRef.current);
          silenceWatchdogRef.current = null;
        }
        dispatch({ type: 'SET_SILENCE_WARNING', warning: false });
      });

      adapter.onFinal((turn) => {
        // Append final chunk without boundary duplicates using mergeSpeechTurn (E8)
        accumulatedSpeechRef.current = mergeSpeechTurn(accumulatedSpeechRef.current, turn.text);
        dispatch({ type: 'SET_INTERIM_TRANSCRIPT', text: accumulatedSpeechRef.current });
        if (silenceWatchdogRef.current) {
          clearTimeout(silenceWatchdogRef.current);
          silenceWatchdogRef.current = null;
        }
        dispatch({ type: 'SET_SILENCE_WARNING', warning: false });
      });

      adapter.onError((err) => {
        console.warn('STT adapter error:', err);
        dispatch({ type: 'MIC_STATE_CHANGE', micState: 'error', errorMessage: err });
      });

      adapter.onState((sttState) => {
        if (sttState === 'listening') {
          dispatch({ type: 'MIC_STATE_CHANGE', micState: 'listening' });
        } else if (sttState === 'error') {
          dispatch({ type: 'MIC_STATE_CHANGE', micState: 'error' });
        } else if (sttState === 'inactive' && !isCandidateSpeakingRef.current) {
          dispatch({ type: 'MIC_STATE_CHANGE', micState: 'off' });
        }
      });
    });

    return () => {
      mounted = false;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (sttAdapterRef.current) {
        sttAdapterRef.current.stop();
      }
    };
  }, []);

  // Voice change handler (does NOT restart the interview turn or reset state)
  const handleVoiceChange = (newPersonaId: string) => {
    setSelectedPersonaId(newPersonaId);
    const newVoice = getVoiceConfig(newPersonaId);
    try {
      localStorage.setItem('prepsphere_selected_persona_id', newPersonaId);
      localStorage.setItem('prepsphere_selected_voice_id', newVoice.id);
    } catch { }

    // Immediately stop ongoing speech and switch voice for future turns
    ttsService.stop();
    if (context.state === 'interviewer_speaking' && context.activeSpeechText) {
      ttsService.speak(context.activeSpeechText, newVoice.id, {
        onEnd: () => dispatch({ type: 'INTERVIEWER_SPEAK_END' }),
        onError: () => dispatch({ type: 'INTERVIEWER_SPEAK_END' }),
      });
    }
  };

  const handleReplayCurrent = () => {
    ttsService.stop();
    if (!context.activeSpeechText) return;
    dispatch({
      type: 'INTERVIEWER_SPEAK_START',
      questionIndex: context.currentQuestionIndex,
      turnSeq: context.turnSeq,
      text: context.activeSpeechText,
    });
    ttsService.speak(context.activeSpeechText, voiceConfig.id, {
      onEnd: () => dispatch({ type: 'INTERVIEWER_SPEAK_END' }),
      onError: () => dispatch({ type: 'INTERVIEWER_SPEAK_END' }),
    });
  };

  // Map room state to Voice Orb state
  const orbState: VoiceOrbState =
    context.state === 'interviewer_speaking'
      ? 'speaking'
      : context.state === 'listening' || context.state === 'candidate_answering'
        ? 'listening'
        : context.state === 'processing' || isProcessingAi
          ? 'thinking'
          : context.state === 'reconnecting'
            ? 'reconnecting'
            : 'idle';

  // Elapsed timer loop
  useEffect(() => {
    const timer = setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Barge-in detection: if interviewer is speaking and candidate speaks, interrupt immediately (<200ms) (C4)
  useEffect(() => {
    if (context.state === 'interviewer_speaking' && audioLevel > 0.20) {
      const startBarge = performance.now();
      ttsService.stop();
      const bargeLatency = Math.round(performance.now() - startBarge);
      console.log(`[Barge-in] Speech interrupted in ${bargeLatency}ms`);
      dispatch({ type: 'BARGE_IN' });
    }
  }, [context.state, audioLevel]);

  // 8-Second Silence Prompt: Gentle prompt once if candidate does not speak after 8 seconds (C4)
  const hasPromptedSilenceRef = useRef<boolean>(false);
  useEffect(() => {
    if (context.state === 'candidate_answering' || context.state === 'listening') {
      if (silenceWatchdogRef.current) clearTimeout(silenceWatchdogRef.current);
      silenceWatchdogRef.current = setTimeout(() => {
        if (!accumulatedSpeechRef.current.trim() && audioLevel < 0.05 && !hasPromptedSilenceRef.current) {
          hasPromptedSilenceRef.current = true;
          const promptMsg = "Take your time. Let me know when you're ready, or I can clarify the question.";
          dispatch({
            type: 'SET_SILENCE_WARNING',
            warning: true,
            reason: promptMsg,
          });
          ttsService.speak(promptMsg, voiceConfig.id);
        }
      }, 8000);
    } else {
      if (silenceWatchdogRef.current) {
        clearTimeout(silenceWatchdogRef.current);
        silenceWatchdogRef.current = null;
      }
    }
    return () => {
      if (silenceWatchdogRef.current) clearTimeout(silenceWatchdogRef.current);
    };
  }, [context.state, audioLevel, voiceConfig.id]);

  // Session Initialization / Resume on Mount
  useEffect(() => {
    const resumeKey = `prepsphere_resumable_${sessionId}`;
    const storedState = localStorage.getItem(resumeKey);

    if (storedState) {
      try {
        const parsed = JSON.parse(storedState) as ResumableInterviewState;
        if (parsed && typeof parsed.turn_seq === 'number' && parsed.position > 0) {
          // Hydrate from resumable_state
          dispatch({ type: 'RESUME_SESSION_STATE', state: parsed });
          return;
        }
      } catch { }
    }

    // Initial Turn (Turn 0) with Warm Professional Greeting (Prompt 6E: E2)
    const opening = generateWarmOpening({
      personaName: interviewer.name,
      candidateName: candidateProfile?.name,
      profile: candidateProfile,
      brief,
    });
    dispatch({
      type: 'INTERVIEWER_SPEAK_START',
      questionIndex: 0,
      turnSeq: 0,
      text: opening.spokenText,
    });
    setConversationTurns([
      {
        role: 'interviewer',
        text: opening.spokenText,
        sourceTag: opening.sourceTag,
        timestamp: new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
      },
    ]);
  }, [sessionId, interviewer.name, candidateProfile, brief]);

  // Streaming Sentence-by-Sentence TTS Synthesis Effect (C5)
  useEffect(() => {
    if (context.state !== 'interviewer_speaking' || !context.activeSpeechText) {
      return;
    }

    // Guard: Prevent re-speaking on render, StrictMode remount, or voice switch
    if (spokenTurnSeqsRef.current.has(context.turnSeq)) {
      return;
    }
    spokenTurnSeqsRef.current.add(context.turnSeq);

    let cancelled = false;
    const playSpeech = async () => {
      try {
        const sentences = ttsService.splitSentences(context.activeSpeechText);
        await ttsService.speakSentenceQueue(sentences, voiceConfig.id, {
          onSentenceStart: (_idx, text) => {
            setCurrentCaption(text);
          },
          onEnd: () => {
            if (!cancelled) dispatch({ type: 'INTERVIEWER_SPEAK_END' });
          },
          onError: () => {
            if (ttsService.getState().autoplayBlocked) {
              setTtsBlocked(true);
            }
            if (!cancelled) dispatch({ type: 'INTERVIEWER_SPEAK_END' });
          },
        });
      } catch {
        if (!cancelled) dispatch({ type: 'INTERVIEWER_SPEAK_END' });
      }
    };

    playSpeech();
    return () => {
      cancelled = true;
      ttsService.stop();
    };
  }, [context.state, context.turnSeq, context.activeSpeechText, voiceConfig.id]);

  // Candidate speech start & finish controls
  const handleStartCandidateSpeech = async () => {
    await resumeAudioContext();
    if (permissionState !== 'granted') {
      await requestPermission();
    }
    isCandidateSpeakingRef.current = true;
    accumulatedSpeechRef.current = '';
    dispatch({ type: 'CANDIDATE_START_ANSWER' });
    dispatch({ type: 'MIC_STATE_CHANGE', micState: isMuted ? 'muted' : 'listening' });

    if (stream && sttAdapterRef.current) {
      try {
        await sttAdapterRef.current.start(stream, sttOptionsRef.current || undefined);
      } catch (err) {
        console.warn('Failed to start STT adapter:', err);
      }
    }

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = setTimeout(() => {
      if (!accumulatedSpeechRef.current.trim()) {
        dispatch({
          type: 'SET_SILENCE_WARNING',
          warning: true,
          reason: 'No speech detected after 5 seconds. Check microphone permissions or input volume, or click Type Answer to reply without voice penalty.',
        });
      }
    }, 5000);
  };

  const handleFinishCandidateSpeech = () => {
    isCandidateSpeakingRef.current = false;
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (sttAdapterRef.current) {
      sttAdapterRef.current.stop();
    }
    dispatch({ type: 'MIC_STATE_CHANGE', micState: 'off' });

    // Defensive collapse of boundary echo loops & repeated phrases (E8)
    const spoken = deduplicateSpeech(accumulatedSpeechRef.current.trim());
    accumulatedSpeechRef.current = '';
    if (spoken) {
      handleSubmitAnswer(spoken, sttAdapterRef.current?.getName() || 'Browser Recognition', false);
    } else {
      setShowTypeModal(true);
    }
  };

  // Spacebar push-to-talk handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && (e.target as HTMLElement).tagName !== 'INPUT') {
        if (context.state === 'listening' && !isCandidateSpeakingRef.current) {
          e.preventDefault();
          handleStartCandidateSpeech();
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && (e.target as HTMLElement).tagName !== 'INPUT') {
        if (context.state === 'candidate_answering' && isCandidateSpeakingRef.current) {
          e.preventDefault();
          handleFinishCandidateSpeech();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [context.state, isMuted, permissionState, stream]);

  const handleFinishAndGenerateReport = async () => {
    ttsService.stop();
    setIsProcessingAi(true);
    try {
      const planStr = localStorage.getItem(`prepsphere_plan_${sessionId}`) || localStorage.getItem('prepsphere_current_plan');
      const plan = planStr ? JSON.parse(planStr) : undefined;
      const report = await generateDynamicReport({
        sessionId,
        plan,
        persona: interviewer,
        turns: conversationTurns,
        overallDurationMins: Math.max(1, Math.round(timerSeconds / 60)),
        questions: activeQuestions,
      });
      navigate(`/app/reports/${report.id}`);
    } catch (err) {
      console.warn('Error generating dynamic report:', err);
      navigate(`/app/reports/rep-${sessionId}`);
    } finally {
      setIsProcessingAi(false);
    }
  };

  // Candidate Submits an Answer -> Server Decides Follow-up vs Next Question
  const handleSubmitAnswer = async (text: string, adapter?: string, isTyped = false) => {
    const cleanText = deduplicateSpeech(text.trim());
    if (!cleanText) return;

    // Duplicate submission guard within 2000ms window (Prompt 6E: E8)
    const now = Date.now();
    if (lastSubmittedAnswerRef.current && (now - lastSubmittedAnswerRef.current.time < 2000)) {
      if (lastSubmittedAnswerRef.current.text === cleanText) {
        console.debug('Ignoring duplicate answer submission within 2s window');
        return;
      }
    }
    lastSubmittedAnswerRef.current = { text: cleanText, time: now };

    const answerTimestamp = new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' });

    dispatch({ type: 'CANDIDATE_SUBMIT_ANSWER', text: cleanText, adapter });
    setTypedAnswer('');
    setShowTypeModal(false);
    setIsProcessingAi(true);
    accumulatedSpeechRef.current = '';
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (silenceWatchdogRef.current) {
      clearTimeout(silenceWatchdogRef.current);
      silenceWatchdogRef.current = null;
    }
    dispatch({ type: 'SET_SILENCE_WARNING', warning: false });

    const updatedTurns: TurnData[] = [
      ...conversationTurns,
      { role: 'candidate', text: cleanText, timestamp: answerTimestamp, adapter, isTyped },
    ];
    setConversationTurns(updatedTurns);
    try {
      localStorage.setItem(`prepsphere_answers_${sessionId}`, JSON.stringify(updatedTurns));
    } catch { }

    try {
      const turnHistory = conversationTurns.map((t) => ({
        role: t.role,
        text: t.text,
      }));

      const turnOutcome = await callNextTurnApi({
        sessionId,
        turnSeq: context.turnSeq,
        answerText: cleanText,
        typed: isTyped,
        elapsedSeconds: timerSeconds,
        persona: interviewer,
        currentQuestionText: context.activeSpeechText || brief.threads[0]?.title || '',
        history: turnHistory,
        sttConfidence: adapter === 'Deepgram Nova-3' ? 0.95 : 0.85,
        currentQuestionIndex: context.currentQuestionIndex,
        totalQuestions: brief.threads.length,
        brief,
        coverage,
        candidateProfile,
      });

      if (turnOutcome.updatedCoverage) {
        setCoverage(turnOutcome.updatedCoverage);
      }

      setIsProcessingAi(false);

      const isNonAnswer = turnOutcome.decision.markAsNonAnswer;
      const isSkipped = turnOutcome.decision.markAsSkipped;

      // Update candidate turn in conversation history with non-answer flags (C6)
      const candidateTurnEntry: TurnData = {
        role: 'candidate',
        text,
        timestamp: answerTimestamp,
        adapter,
        isTyped,
        isNonAnswer,
        isSkipped,
        intent: turnOutcome.analysis.intent,
      };

      const replyTimestamp = new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' });
      const interviewerTurnEntry: TurnData = {
        role: 'interviewer',
        text: turnOutcome.response.spokenText,
        sourceTag: turnOutcome.sourceTag,
        timestamp: replyTimestamp,
      };

      const updatedHistory = [...conversationTurns, candidateTurnEntry, interviewerTurnEntry];
      setConversationTurns(updatedHistory);
      try {
        localStorage.setItem(`prepsphere_answers_${sessionId}`, JSON.stringify(updatedHistory));
      } catch { }

      // Push telemetry into Conversation Debug Panel (C0 & E0)
      setDebugTurns((prev) => [
        ...prev,
        {
          turnSeq: context.turnSeq,
          transcript: cleanText,
          sttConfidence: adapter === 'Deepgram Nova-3' ? 0.95 : 0.85,
          intent: turnOutcome.analysis.intent,
          answerQuality: turnOutcome.analysis.answerQuality,
          relevance: turnOutcome.analysis.relevance,
          anchors: turnOutcome.analysis.anchors,
          claims: turnOutcome.analysis.claims,
          decision: turnOutcome.decision.rationale,
          nextMove: turnOutcome.decision.move,
          spokenReply: turnOutcome.response.spokenText,
          stateSummary: `Thread: ${turnOutcome.currentTopicTitle || 'Active'} · Move: ${turnOutcome.decision.move} · Non-answers: ${isNonAnswer ? 'Flagged' : 'None'}`,
          model: turnOutcome.model,
          analysisLatencyMs: Math.round(turnOutcome.latencyMs * 0.4),
          totalLatencyMs: turnOutcome.latencyMs,
          timestamp: answerTimestamp,
          isGuarded: turnOutcome.guard.modifications.length > 0,
        },
      ]);

      dispatch({ type: 'TURN_RESPONSE_RECEIVED', response: turnOutcome.response });

      if (turnOutcome.response.action === 'wrap_up' || turnOutcome.decision.isCompleted) {
        setTimeout(() => {
          handleFinishAndGenerateReport();
        }, 3500);
      }
    } catch (err) {
      console.warn('Next-turn call exception, progressing safely:', err);
      setIsProcessingAi(false);

      // Deterministic conversation-first progression fallback (E1)
      const nextHint = getNextThreadHint(coverage, brief) || brief.threads[0];
      const isWrapUp = context.currentQuestionIndex >= brief.threads.length - 1;
      const fallbackText = isWrapUp
        ? 'Thank you for sharing your experience and technical depth today. That concludes our interview session. Let us wrap up so you can review your evaluation report.'
        : `Let's focus on ${nextHint.title}. Could you walk me through what you built and how you verified it?`;

      const fallbackResponse: NextTurnResponse = {
        action: isWrapUp ? 'wrap_up' : 'next_question',
        spokenText: fallbackText,
        position: Math.min(context.currentQuestionIndex + 1, brief.threads.length - 1),
        turnSeq: context.turnSeq + 1,
        reason: 'error_fallback',
        timeRemainingSeconds: Math.max(0, 1800 - timerSeconds),
        fallbackUsed: true,
      };

      dispatch({ type: 'TURN_RESPONSE_RECEIVED', response: fallbackResponse });
      if (isWrapUp) {
        setTimeout(() => handleFinishAndGenerateReport(), 3500);
      }
    }
  };

  const handleNextTopic = () => {
    ttsService.stop();
    const nextHint = getNextThreadHint(coverage, brief);
    if (!nextHint) {
      handleFinishAndGenerateReport();
      return;
    }
    const nextPos = Math.min(context.currentQuestionIndex + 1, brief.threads.length - 1);
    const newTurnSeq = context.turnSeq + 1;
    const transitionText = `Let's move on to our next area: ${nextHint.title}. Could you walk me through your technical ownership and key decisions on that?`;

    const resp: NextTurnResponse = {
      action: 'next_question',
      spokenText: transitionText,
      position: nextPos,
      turnSeq: newTurnSeq,
      questionId: nextHint.id,
      reason: 'candidate_next_action',
      timeRemainingSeconds: Math.max(0, 1800 - timerSeconds),
    };

    const replyTimestamp = new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' });
    setConversationTurns((prev) => [
      ...prev,
      {
        role: 'interviewer',
        text: transitionText,
        sourceTag: nextHint.sourceLabel,
        timestamp: replyTimestamp,
      },
    ]);

    setCoverage((prev) => ({
      ...prev,
      activeThreadId: nextHint.id,
      threads: prev.threads.map((t) => (t.id === nextHint.id && t.status === 'untouched' ? { ...t, status: 'opened' } : t)),
    }));

    dispatch({ type: 'TURN_RESPONSE_RECEIVED', response: resp });
  };

  const formatTimer = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const activeSpeechText =
    context.activeSpeechText ||
    brief.threads[0]?.title ||
    '';

  const currentTopic = formatCurrentTopicBadge(coverage);

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden text-txt">
      {/* Top Status Strip */}
      <header className="h-14 px-6 border-b border-border/15 bg-surface/70 backdrop-blur-md flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Badge variant={isGeminiLive ? 'ai' : 'demo'} className="flex items-center gap-1.5">
            <Bot className="w-3.5 h-3.5 text-primary" />
            <span>{isGeminiLive ? getGeminiModel().toUpperCase() : 'DEMO AGENT'}</span>
          </Badge>

          {/* Voice Selector */}
          <div className="flex items-center gap-1.5 bg-surface/80 border border-border/25 px-2.5 py-1 rounded-lg">
            <Volume2 className="w-3.5 h-3.5 text-secondary shrink-0" />
            <span className="text-xs text-txt-muted hidden sm:inline">Voice:</span>
            <select
              value={selectedPersonaId}
              onChange={(e) => handleVoiceChange(e.target.value)}
              className="text-xs font-semibold bg-transparent border-0 text-txt focus:ring-0 focus:outline-none cursor-pointer"
              title="Change interviewer voice live"
            >
              {SEED_PERSONAS.map((p) => {
                const v = getVoiceConfig(p.id);
                return (
                  <option key={p.id} value={p.id} className="bg-surface text-txt">
                    {p.name.split(' ')[0]} ({v.gender}, {v.lang})
                  </option>
                );
              })}
            </select>
          </div>

          <span className="text-xs font-mono text-txt-muted hidden md:inline truncate max-w-xs" title={currentTopic.topicTitle}>
            Topic {currentTopic.topicNumber} of {brief.threads.length} · {currentTopic.topicTitle}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-[11px] font-mono text-txt-muted px-2 py-0.5 rounded bg-surface border border-border/20 hidden lg:inline">
            {context.sttAdapterName || 'Browser Recognition'}
          </span>

          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-txt">
            <Clock className="w-3.5 h-3.5 text-secondary" />
            <span>{formatTimer(timerSeconds)}</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono text-emerald-400">
            <Wifi className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {context.lastLatencyMs ? `${context.lastLatencyMs}ms` : 'Ready'}
            </span>
          </div>

          {import.meta.env.VITE_SHOW_DEV === 'true' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsDebugOpen((prev) => !prev)}
              className="text-xs py-1 px-2.5 gap-1 border-primary/40 text-primary"
              title="Toggle Conversation Debug Engine (Ctrl+Shift+D)"
            >
              <Terminal className="w-3.5 h-3.5" /> Debug
            </Button>
          )}

          <Button
            variant="danger"
            size="sm"
            onClick={() => setShowExitConfirm(true)}
            className="text-xs py-1 px-2.5 gap-1"
          >
            <PhoneOff className="w-3.5 h-3.5" /> End Interview
          </Button>
        </div>
      </header>

      {/* Audio Autoplay Blocked Banner (C5) */}
      {ttsBlocked && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Audio playback was blocked by your browser. Click here to enable sound or read along with captions.</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setTtsBlocked(false);
              handleReplayCurrent();
            }}
            className="text-xs py-1 px-3 bg-amber-500/20 text-amber-200"
          >
            Read Aloud
          </Button>
        </div>
      )}

      {/* Fallback Warning Banner */}
      {context.fallbackActive && (
        <div className="bg-warning/15 border-b border-warning/30 px-4 py-1.5 text-xs text-warning flex items-center justify-center gap-2 shrink-0">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>AI follow-up unavailable, using planned questions</span>
        </div>
      )}

      {/* 5-Second Silence / No Speech Detected Banner (Prompt 6.1 Part C) */}
      {context.silenceWarning && (
        <div
          role="alert"
          className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-200 flex items-center justify-between shrink-0"
          data-testid="silence-warning-banner"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {context.silenceReason ||
                'No speech detected after 5 seconds. Check microphone permissions or input volume, or click Type Answer to reply without voice penalty.'}
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              dispatch({ type: 'SET_SILENCE_WARNING', warning: false });
              setShowTypeModal(true);
            }}
            className="text-[11px] py-1 px-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40"
          >
            <Keyboard className="w-3.5 h-3.5 mr-1" /> Type Answer
          </Button>
        </div>
      )}

      {/* Voice Degraded / Typed Fallback Banner (Prompt 6.1) */}
      {voiceDegraded && (
        <div className="bg-primary/15 border-b border-primary/30 px-4 py-1.5 text-xs text-txt flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Volume2 className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>Voice streaming degraded. Typed answers are fully active with zero penalty to your evaluation.</span>
          </div>
          <button
            onClick={() => setShowTypeModal(true)}
            className="text-xs font-semibold underline text-primary hover:text-primary-hover"
          >
            Open Typed Answer Panel
          </button>
        </div>
      )}

      {/* Main Two-Column Stage & Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        {/* Stage Column */}
        <div className="lg:col-span-7 flex flex-col items-center justify-between p-6 overflow-y-auto relative border-r border-border/15">
          {/* Question & Persona Card */}
          <div className="w-full max-w-2xl">
            <RgbBorder className="rounded-2xl">
              <GlassCard tier="2" className="p-6 border border-white/15">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold tracking-wider text-secondary uppercase flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-secondary" /> {interviewer.name} · {interviewer.style}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReplayCurrent}
                      className="text-[11px] font-semibold text-primary hover:text-primary-hover flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 hover:bg-primary/20 transition-colors"
                      title="Replay spoken question in selected voice"
                    >
                      <Volume2 className="w-3 h-3" /> Replay Voice
                    </button>
                    <Badge variant="ai">Live AI Conversation</Badge>
                  </div>
                </div>
                <h2 className="text-base font-bold text-txt leading-relaxed">
                  "{activeSpeechText}"
                </h2>
              </GlassCard>
            </RgbBorder>
          </div>

          {/* Living Voice Orb & Audio Wave */}
          <div className="my-auto py-6 flex flex-col items-center justify-center">
            <VoiceOrb state={orbState} audioLevel={audioLevel} size="lg" />
            <div className="w-full max-w-md mt-6">
              <FluidWave audioLevel={audioLevel} height={60} />
            </div>
          </div>

          {/* Real-time Subtitles / Live Captions */}
          <CaptionBar
            state={context.state}
            interviewerName={interviewer.name}
            activeSpeechText={activeSpeechText}
            interimTranscript={context.interimCandidateTranscript}
            sttAdapterName={context.sttAdapterName}
            isProcessingAi={isProcessingAi}
            currentSentence={currentCaption}
          />
        </div>

        {/* Side Column: Transcript & Live Dialogue */}
        <div className="hidden lg:flex lg:col-span-5 flex-col bg-surface/50 overflow-hidden">
          {/* Side Tabs */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/15 bg-elevated/40">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSideView('transcript')}
                className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${sideView === 'transcript' ? 'bg-primary/20 text-txt' : 'text-txt-muted hover:text-txt'
                  }`}
              >
                Live Dialogue ({conversationTurns.length})
              </button>
              <button
                type="button"
                onClick={() => setSideView('code')}
                className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${sideView === 'code' ? 'bg-primary/20 text-txt' : 'text-txt-muted hover:text-txt'
                  }`}
              >
                {tabLabel}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleNextTopic}
                className="text-[11px] py-1 px-2.5"
                title="Transition to next conversational topic"
              >
                Next Topic →
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-hidden p-4">
            {sideView === 'code' ? (
              <CodePanel className="h-full" />
            ) : (
              <div className="h-full overflow-y-auto space-y-3 text-xs pr-1">
                {conversationTurns.length === 0 ? (
                  <div className="text-center py-12 text-txt-muted">
                    No transcript entries yet. Answers and Gemini follow-ups appear here.
                  </div>
                ) : (
                  conversationTurns.map((turn, i) => (
                    <TranscriptTurn key={i} turn={turn} interviewerName={interviewer.name} />
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Room Dock */}
      <div className="room-dock">
        {/* Mic Control with Visible States: off, requesting, listening, muted, error */}
        <button
          type="button"
          onClick={() => {
            if (context.state === 'candidate_answering') {
              handleFinishCandidateSpeech();
            } else if (context.state === 'listening' || context.state === 'ready') {
              handleStartCandidateSpeech();
            }
          }}
          aria-pressed={context.micState === 'listening'}
          aria-label={
            context.micState === 'listening'
              ? 'Microphone listening. Click to finish and submit answer.'
              : context.micState === 'muted'
                ? 'Microphone muted. Click to unmute.'
                : context.micState === 'requesting'
                  ? 'Connecting microphone...'
                  : context.micState === 'error'
                    ? 'Microphone error. Click to retry.'
                    : 'Start speaking answer (or hold Spacebar)'
          }
          className={`px-4 py-3 rounded-2xl border transition-all flex items-center gap-2 ${context.micState === 'listening'
            ? 'bg-emerald-500 text-black border-emerald-400 shadow-lg shadow-emerald-500/25 scale-105 font-bold'
            : context.micState === 'muted'
              ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-semibold'
              : context.micState === 'requesting'
                ? 'bg-primary/20 border-primary text-primary font-semibold'
                : context.micState === 'error'
                  ? 'bg-danger/20 border-danger text-danger font-semibold'
                  : 'bg-surface hover:bg-elevated border-border/20 text-txt font-semibold'
            }`}
          title={
            context.micState === 'listening'
              ? 'Click to finish speaking (or release Spacebar)'
              : 'Click or hold Spacebar to speak'
          }
          data-testid="mic-control-button"
        >
          {context.micState === 'listening' ? (
            <>
              <Mic className="w-5 h-5 animate-pulse text-black" />
              <span className="text-xs">Listening... (Click to finish)</span>
            </>
          ) : context.micState === 'muted' ? (
            <>
              <MicOff className="w-5 h-5 text-amber-400" />
              <span className="text-xs">Muted</span>
            </>
          ) : context.micState === 'requesting' ? (
            <>
              <Mic className="w-5 h-5 animate-spin text-primary" />
              <span className="text-xs">Connecting...</span>
            </>
          ) : context.micState === 'error' ? (
            <>
              <AlertTriangle className="w-5 h-5 text-danger" />
              <span className="text-xs">Mic Error</span>
            </>
          ) : (
            <>
              <Mic className="w-5 h-5" />
              <span className="text-xs hidden sm:inline">Speak Answer</span>
            </>
          )}
        </button>

        {/* Mute Toggle Button */}
        {context.state === 'candidate_answering' && (
          <button
            type="button"
            onClick={toggleMute}
            className={`p-3 rounded-2xl border transition-colors ${isMuted
              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
              : 'bg-surface hover:bg-elevated border-border/20 text-txt'
              }`}
            title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
        )}

        {/* Text Input Trigger */}
        <button
          type="button"
          onClick={() => setShowTypeModal(true)}
          className="p-3 rounded-2xl bg-surface hover:bg-elevated border border-border/20 text-txt transition-colors"
          title="Type your answer to Gemini"
        >
          <Keyboard className="w-5 h-5" />
        </button>

        {/* Replay Current Spoken Line */}
        <button
          type="button"
          onClick={handleReplayCurrent}
          className="p-3 rounded-2xl bg-surface hover:bg-elevated border border-border/20 text-txt transition-colors"
          title="Replay Gemini speech"
        >
          <Volume2 className="w-5 h-5" />
        </button>

        {/* Advance Topic */}
        <button
          type="button"
          onClick={handleNextTopic}
          className="px-4 py-3 rounded-2xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors"
          title="Advance to next conversational topic"
        >
          Next Topic
        </button>
      </div>

      {/* Answer Modal Dialog */}
      <Dialog open={showTypeModal} onOpenChange={setShowTypeModal}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-primary" />
              <DialogTitle>Respond to {interviewer.name}</DialogTitle>
            </div>
            <DialogDescription>
              "{activeSpeechText}"
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <textarea
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              placeholder="Structure your answer (e.g. 'I would approach this by isolating the partition tolerance with CRDTs...')"
              rows={5}
              className="input textarea text-xs leading-relaxed"
              autoFocus
            />

            <div className="flex justify-between items-center text-[11px] text-txt-muted">
              <span>Gemini will speak back in {interviewer.name.split(' ')[0]}'s voice ({voiceConfig.gender}, {voiceConfig.lang}).</span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowTypeModal(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleSubmitAnswer(typedAnswer)}
                  disabled={!typedAnswer.trim()}
                  className="gap-1"
                >
                  <Send className="w-3.5 h-3.5" /> Submit to Agent
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Exit Confirmation Dialog */}
      <Dialog open={showExitConfirm} onOpenChange={setShowExitConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>End Simulation Early?</DialogTitle>
            <DialogDescription>
              Your spoken transcript and answers will be evaluated to generate your evidence-linked performance report.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="ghost" onClick={() => setShowExitConfirm(false)}>
              Continue Interview
            </Button>
            <Button variant="danger" onClick={handleFinishAndGenerateReport}>
              End & View Report
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Developer Conversation Debug Panel (Ctrl+Shift+D) */}
      <ConversationDebugPanel
        isOpen={isDebugOpen}
        onClose={() => setIsDebugOpen(false)}
        turns={debugTurns}
        activePhase="core"
        currentSeedId={coverage.activeThreadId}
        detectedRoleFamily={brief.roleFamily}
        questionSourceTag={currentTopic.sourceLabel}
        planHash={brief.planHash}
        groundingEvidenceSnippet={brief.threads.find((t) => t.id === coverage.activeThreadId)?.resumeEvidenceSnippet}
        buildId="fad8e1b"
        functionVersions="stt-token:v2, parse-resume:v2"
        projectsLoadedCount={candidateProfile?.projects.length || 0}
        skillsLoadedCount={candidateProfile?.skills.length || 0}
        currentThreadTitle={currentTopic.topicTitle}
        promptHash="p-6e-conv-first"
      />
    </div>
  );
};
