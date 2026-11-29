// Conversation Turn View (Prompt 6.1 Part C)
// Displays dialogue turns in the side transcript panel with role, timestamp, adapter badge, and verified text.
import React from 'react';
import { Badge } from '../../shared/ui/Badge';
import { Bot, User, Mic, Keyboard } from 'lucide-react';

export interface TurnData {
  role: 'interviewer' | 'candidate';
  text: string;
  timestamp: string;
  adapter?: string;
  isTyped?: boolean;
  isNonAnswer?: boolean;
  isSkipped?: boolean;
  intent?: string;
  sourceTag?: string;
}

interface TranscriptTurnProps {
  turn: TurnData;
  interviewerName: string;
}

export const TranscriptTurn: React.FC<TranscriptTurnProps> = ({ turn, interviewerName }) => {
  const isInterviewer = turn.role === 'interviewer';

  return (
    <div
      className={`p-3 rounded-xl border space-y-1.5 transition-all ${
        isInterviewer
          ? 'bg-surface/90 border-primary/30 text-left'
          : 'bg-elevated/90 border-emerald-500/30 text-left'
      }`}
      data-testid="transcript-turn"
    >
      <div className="flex items-center justify-between text-[10px]">
        <div className="flex items-center gap-1.5">
          {isInterviewer ? (
            <>
              <Bot className="w-3 h-3 text-primary" />
              <span className="font-bold uppercase text-primary">
                {interviewerName} (Virtual AI)
              </span>
              {turn.sourceTag && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono">
                  {turn.sourceTag}
                </span>
              )}
            </>
          ) : (
            <>
              {turn.isTyped ? (
                <Keyboard className="w-3 h-3 text-emerald-400" />
              ) : (
                <Mic className="w-3 h-3 text-emerald-400" />
              )}
              <span className="font-bold uppercase text-emerald-400">
                Candidate
              </span>
              {turn.adapter && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-mono">
                  {turn.adapter}
                </span>
              )}
            </>
          )}
        </div>
        <span className="font-mono text-txt-muted">{turn.timestamp}</span>
      </div>

      <p className="text-txt-2 text-xs leading-relaxed whitespace-pre-wrap">{turn.text}</p>
    </div>
  );
};
