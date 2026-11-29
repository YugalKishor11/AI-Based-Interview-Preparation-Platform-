// Live Caption Bar (Prompt 6.1 Part C)
// Renders live interim candidate speech, interviewer subtitles, and speech state indicator.
import React from 'react';
import { Sparkles, Mic, Volume2 } from 'lucide-react';
import { RoomState } from './roomReducer';

interface CaptionBarProps {
  state: RoomState;
  interviewerName: string;
  activeSpeechText: string;
  interimTranscript: string;
  sttAdapterName: string;
  isProcessingAi: boolean;
  currentSentence?: string;
}

export const CaptionBar: React.FC<CaptionBarProps> = ({
  state,
  interviewerName,
  activeSpeechText,
  interimTranscript,
  sttAdapterName,
  isProcessingAi,
  currentSentence,
}) => {
  return (
    <div
      aria-live="polite"
      className="w-full max-w-xl p-3.5 rounded-xl bg-black/40 border border-white/10 text-center text-xs text-txt-2 backdrop-blur-md mb-20 lg:mb-16"
      data-testid="caption-bar"
    >
      <div className="flex items-center justify-between mb-1.5 px-1">
        <span className="text-txt-muted text-[10px] uppercase font-bold tracking-wider">
          {state === 'interviewer_speaking'
            ? `${interviewerName} Speaking (Voice Synthesized)`
            : state === 'candidate_answering'
            ? 'Live Candidate Speech'
            : 'Closed Captions'}
        </span>
        <span className="text-[10px] font-mono text-txt-muted">
          {state === 'interviewer_speaking' ? 'Browser Voice' : sttAdapterName}
        </span>
      </div>

      {state === 'interviewer_speaking' && (
        <p className="italic text-txt leading-relaxed">
          "{currentSentence || activeSpeechText}"
        </p>
      )}

      {state === 'candidate_answering' && (
        <div className="space-y-1">
          {interimTranscript ? (
            <p className="text-emerald-400 font-medium leading-relaxed break-words text-left px-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse mr-2" />
              "{interimTranscript}"
            </p>
          ) : (
            <p className="text-emerald-400 font-semibold animate-pulse flex items-center justify-center gap-1.5">
              <Mic className="w-3.5 h-3.5" />
              Listening... Speak clearly or hold Spacebar. Speech renders here live.
            </p>
          )}
        </div>
      )}

      {state === 'listening' && (
        <p className="text-txt-muted">
          Listening... (Click mic, hold Spacebar, or click "Type Answer" to reply to {interviewerName.split(' ')[0]})
        </p>
      )}

      {(state === 'processing' || isProcessingAi) && (
        <p className="text-primary font-semibold flex items-center justify-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 animate-spin" />
          Gemini Agent evaluating your response & formulating next question...
        </p>
      )}
    </div>
  );
};
