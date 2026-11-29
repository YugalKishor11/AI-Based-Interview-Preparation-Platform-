import { NextTurnResponse, ResumableInterviewState } from '../../data/contracts';

export type RoomState =
  | 'setup'
  | 'device_check'
  | 'ready'
  | 'interviewer_speaking'
  | 'listening'
  | 'candidate_answering'
  | 'processing'
  | 'completed'
  | 'cancelled'
  | 'reconnecting';

export type MicButtonState = 'off' | 'requesting' | 'listening' | 'muted' | 'error';

export type RoomAction =
  | { type: 'START_INTERVIEW' }
  | { type: 'INTERVIEWER_SPEAK_START'; questionIndex: number; turnSeq?: number; text?: string }
  | { type: 'INTERVIEWER_SPEAK_END' }
  | { type: 'CANDIDATE_START_ANSWER' }
  | { type: 'CANDIDATE_SUBMIT_ANSWER'; text: string; adapter?: string }
  | { type: 'TURN_RESPONSE_RECEIVED'; response: NextTurnResponse }
  | { type: 'RESUME_SESSION_STATE'; state: ResumableInterviewState }
  | { type: 'BARGE_IN' }
  | { type: 'PROCESS_COMPLETE'; isLastQuestion: boolean }
  | { type: 'NETWORK_LOST' }
  | { type: 'NETWORK_RESTORED' }
  | { type: 'CANCEL_INTERVIEW' }
  | { type: 'MIC_STATE_CHANGE'; micState: MicButtonState; errorMessage?: string }
  | { type: 'MIC_TOGGLE_MUTE' }
  | { type: 'SET_INTERIM_TRANSCRIPT'; text: string }
  | { type: 'SET_SILENCE_WARNING'; warning: boolean; reason?: string }
  | { type: 'SET_STT_ADAPTER_NAME'; name: string };

export interface RoomContext {
  state: RoomState;
  previousLiveState: RoomState | null;
  currentQuestionIndex: number;
  turnSeq: number;
  activeSpeechText: string;
  fallbackActive: boolean;
  totalQuestions: number;
  answers: { qIndex: number; text: string; timestamp: string; adapter?: string }[];
  isMuted: boolean;
  isCameraOn: boolean;
  captionSize: 'sm' | 'md' | 'lg';
  micState: MicButtonState;
  micErrorMessage: string | null;
  interimCandidateTranscript: string;
  silenceWarning: boolean;
  silenceReason: string | null;
  sttAdapterName: string;
  lastLatencyMs?: number;
}

export const initialRoomContext: RoomContext = {
  state: 'ready',
  previousLiveState: null,
  currentQuestionIndex: 0,
  turnSeq: 0,
  activeSpeechText: '',
  fallbackActive: false,
  totalQuestions: 6,
  answers: [],
  isMuted: false,
  isCameraOn: false,
  captionSize: 'md',
  micState: 'off',
  micErrorMessage: null,
  interimCandidateTranscript: '',
  silenceWarning: false,
  silenceReason: null,
  sttAdapterName: 'Browser Recognition',
};

export function roomReducer(context: RoomContext, action: RoomAction): RoomContext {
  switch (action.type) {
    case 'START_INTERVIEW':
      if (context.state === 'ready') {
        return {
          ...context,
          state: 'interviewer_speaking',
          currentQuestionIndex: 0,
          turnSeq: 0,
          interimCandidateTranscript: '',
          silenceWarning: false,
        };
      }
      return context;

    case 'INTERVIEWER_SPEAK_START':
      if (['listening', 'processing', 'ready'].includes(context.state)) {
        return {
          ...context,
          state: 'interviewer_speaking',
          currentQuestionIndex: action.questionIndex,
          interimCandidateTranscript: '',
          silenceWarning: false,
          ...(action.turnSeq !== undefined ? { turnSeq: action.turnSeq } : {}),
          ...(action.text ? { activeSpeechText: action.text } : {}),
        };
      }
      return context;

    case 'INTERVIEWER_SPEAK_END':
      if (context.state === 'interviewer_speaking') {
        return {
          ...context,
          state: 'listening',
          interimCandidateTranscript: '',
          silenceWarning: false,
        };
      }
      return context;

    case 'CANDIDATE_START_ANSWER':
      if (context.state === 'listening') {
        return {
          ...context,
          state: 'candidate_answering',
          micState: context.isMuted ? 'muted' : 'listening',
          silenceWarning: false,
        };
      }
      return context;

    case 'BARGE_IN':
      // Candidate speaks over interviewer; interrupts interviewer immediately
      if (context.state === 'interviewer_speaking') {
        return {
          ...context,
          state: 'candidate_answering',
          micState: context.isMuted ? 'muted' : 'listening',
          silenceWarning: false,
        };
      }
      return context;

    case 'CANDIDATE_SUBMIT_ANSWER':
      if (['listening', 'candidate_answering'].includes(context.state)) {
        const newAnswers = [
          ...context.answers,
          {
            qIndex: context.currentQuestionIndex,
            text: action.text,
            timestamp: new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
            adapter: action.adapter,
          },
        ];
        return {
          ...context,
          state: 'processing',
          answers: newAnswers,
          interimCandidateTranscript: '',
          silenceWarning: false,
        };
      }
      return context;

    case 'TURN_RESPONSE_RECEIVED': {
      const resp = action.response;
      const isWrapUp = resp.action === 'wrap_up' || resp.action === 'conclude_session';
      return {
        ...context,
        state: isWrapUp ? 'completed' : 'interviewer_speaking',
        currentQuestionIndex: resp.position,
        turnSeq: resp.turnSeq,
        activeSpeechText: resp.spokenText,
        fallbackActive: Boolean(resp.fallbackUsed),
        interimCandidateTranscript: '',
        silenceWarning: false,
        lastLatencyMs: resp.latencyMs,
      };
    }

    case 'RESUME_SESSION_STATE':
      return {
        ...context,
        state: action.state.is_completed ? 'completed' : 'listening',
        currentQuestionIndex: action.state.position,
        turnSeq: action.state.turn_seq,
        activeSpeechText: action.state.active_question_text || context.activeSpeechText,
        interimCandidateTranscript: '',
        silenceWarning: false,
      };

    case 'PROCESS_COMPLETE':
      if (action.isLastQuestion) {
        return {
          ...context,
          state: 'completed',
        };
      }
      return {
        ...context,
        state: 'interviewer_speaking',
        currentQuestionIndex: context.currentQuestionIndex + 1,
        turnSeq: context.turnSeq + 1,
        interimCandidateTranscript: '',
        silenceWarning: false,
      };

    case 'NETWORK_LOST':
      if (['interviewer_speaking', 'listening', 'candidate_answering', 'processing'].includes(context.state)) {
        return {
          ...context,
          previousLiveState: context.state,
          state: 'reconnecting',
        };
      }
      return context;

    case 'NETWORK_RESTORED':
      if (context.state === 'reconnecting') {
        return {
          ...context,
          state: context.previousLiveState || 'listening',
          previousLiveState: null,
        };
      }
      return context;

    case 'CANCEL_INTERVIEW':
      return {
        ...context,
        state: 'cancelled',
      };

    case 'MIC_STATE_CHANGE':
      return {
        ...context,
        micState: action.micState,
        micErrorMessage: action.errorMessage || (action.micState !== 'error' ? null : context.micErrorMessage),
      };

    case 'MIC_TOGGLE_MUTE': {
      const nextMuted = !context.isMuted;
      return {
        ...context,
        isMuted: nextMuted,
        micState: nextMuted ? 'muted' : context.state === 'candidate_answering' ? 'listening' : 'off',
      };
    }

    case 'SET_INTERIM_TRANSCRIPT':
      return {
        ...context,
        interimCandidateTranscript: action.text,
        // Any incoming speech cancels silence warning
        silenceWarning: false,
      };

    case 'SET_SILENCE_WARNING':
      return {
        ...context,
        silenceWarning: action.warning,
        silenceReason: action.reason || null,
      };

    case 'SET_STT_ADAPTER_NAME':
      return {
        ...context,
        sttAdapterName: action.name,
      };

    default:
      return context;
  }
}
