import React from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '../../shared/ui/Sheet';
import { Badge } from '../../shared/ui/Badge';
import { Activity, Clock, Shield, Sparkles, Terminal, X } from 'lucide-react';

export interface TurnDebugData {
  turnSeq: number;
  transcript: string;
  sttConfidence: number;
  intent: string;
  answerQuality?: 'none' | 'weak' | 'adequate' | 'strong';
  relevance?: number;
  anchors: string[];
  claims?: string[];
  decision: string;
  nextMove: string;
  spokenReply: string;
  stateSummary: string;
  model: string;
  analysisLatencyMs: number;
  totalLatencyMs: number;
  timestamp: string;
  isGuarded?: boolean;
}

export interface ConversationDebugPanelProps {
  isOpen: boolean;
  onClose: () => void;
  turns: TurnDebugData[];
  activePhase?: string;
  currentSeedId?: string;
  resumeProfileId?: string;
  detectedRoleFamily?: string;
  questionSourceTag?: string;
  planHash?: string;
  groundingEvidenceSnippet?: string;
  buildId?: string;
  functionVersions?: string;
  projectsLoadedCount?: number;
  skillsLoadedCount?: number;
  currentThreadTitle?: string;
  promptHash?: string;
}

export const ConversationDebugPanel: React.FC<ConversationDebugPanelProps> = ({
  isOpen,
  onClose,
  turns,
  activePhase = 'core',
  currentSeedId = 'seed-1',
  resumeProfileId = 'res-profile-default',
  detectedRoleFamily = 'AI / Machine Learning',
  questionSourceTag = 'resume_project:rag-engine',
  planHash = 'hash-7f8a9b',
  groundingEvidenceSnippet,
  buildId = 'fad8e1b',
  functionVersions = 'stt-token:v2, parse-resume:v2',
  projectsLoadedCount = 0,
  skillsLoadedCount = 0,
  currentThreadTitle,
  promptHash = 'p-6e-conv-first',
}) => {
  // Only render if dev mode is enabled
  if (import.meta.env.VITE_SHOW_DEV !== 'true') {
    return null;
  }

  const latestTurn = turns[turns.length - 1];

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-xl bg-surface/95 backdrop-blur-xl border-l border-white/10 text-txt overflow-y-auto">
        <SheetHeader className="pb-4 border-b border-border/15">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-primary" />
              <SheetTitle className="text-base font-bold text-txt">
                Conversation Debug Engine
              </SheetTitle>
            </div>
            <Badge variant="demo">Dev Only · Ctrl+Shift+D</Badge>
          </div>
          <SheetDescription className="text-xs text-txt-muted">
            Real-time telemetry per candidate turn: intent, anchors, decision policy, grounding & latency.
          </SheetDescription>
        </SheetHeader>

        {/* Build & Runtime Truth Panel (Prompt 6E: E0) */}
        <div className="p-3 mb-3 rounded-xl bg-surface/90 border border-border/25 text-xs space-y-1 font-mono">
          <div className="flex items-center justify-between text-[11px] text-txt">
            <span>Build ID: <strong className="text-primary">{buildId}</strong></span>
            <span className="text-txt-muted">Edge: {functionVersions}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px] text-txt-muted border-t border-border/15">
            <div>Profile: <span className="text-txt font-semibold">{resumeProfileId}</span></div>
            <div>Loaded: <span className="text-emerald-400 font-semibold">{projectsLoadedCount} Projects, {skillsLoadedCount} Skills</span></div>
            <div>Thread: <span className="text-primary font-semibold truncate block">{currentThreadTitle || 'Active'}</span></div>
            <div>Prompt Hash: <span className="text-txt font-semibold">{promptHash}</span></div>
          </div>
        </div>

        {/* Global State Summary */}
        <div className="grid grid-cols-3 gap-2 my-4 text-xs">
          <div className="p-2.5 rounded-lg bg-surface border border-border/15">
            <span className="text-[10px] text-txt-muted block uppercase">Phase</span>
            <span className="font-bold text-primary capitalize">{activePhase}</span>
          </div>
          <div className="p-2.5 rounded-lg bg-surface border border-border/15">
            <span className="text-[10px] text-txt-muted block uppercase">Current Seed</span>
            <span className="font-bold text-txt">{currentSeedId}</span>
          </div>
          <div className="p-2.5 rounded-lg bg-surface border border-border/15">
            <span className="text-[10px] text-txt-muted block uppercase">Turns Logged</span>
            <span className="font-bold text-secondary">{turns.length}</span>
          </div>
        </div>

        {/* Resume Grounding Telemetry (Prompt 6D) */}
        <div className="p-3 mb-4 rounded-xl bg-primary/10 border border-primary/20 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-primary uppercase flex items-center gap-1">
              <Shield className="w-3 h-3" /> Grounding Telemetry
            </span>
            <span className="font-mono text-[10px] text-txt-muted">Plan: {planHash}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-txt-muted block text-[10px]">Detected Role Family</span>
              <span className="font-semibold text-txt">{detectedRoleFamily}</span>
            </div>
            <div>
              <span className="text-txt-muted block text-[10px]">Current Question Source</span>
              <span className="font-mono text-emerald-400 font-semibold">{questionSourceTag}</span>
            </div>
          </div>
          {groundingEvidenceSnippet && (
            <div className="pt-1 border-t border-primary/15">
              <span className="text-[10px] text-txt-muted block">Resume Grounding Evidence:</span>
              <p className="italic text-txt-2 text-[11px] leading-relaxed">"{groundingEvidenceSnippet}"</p>
            </div>
          )}
        </div>

        {/* Turn History List (Newest first) */}
        <div className="space-y-4">
          {turns.length === 0 ? (
            <div className="text-center py-16 text-txt-muted text-xs">
              No conversational turns recorded yet. Speak or type an answer to stream turn telemetry.
            </div>
          ) : (
            [...turns].reverse().map((turn) => (
              <div
                key={turn.turnSeq}
                className="p-4 rounded-xl bg-elevated/50 border border-border/20 space-y-3 text-xs"
              >
                {/* Header Strip */}
                <div className="flex items-center justify-between border-b border-border/10 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-txt">Turn #{turn.turnSeq}</span>
                    <Badge
                      variant={
                        turn.intent === 'answer'
                          ? 'ai'
                          : turn.intent === 'gibberish' || turn.intent === 'injection_attempt'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {turn.intent}
                    </Badge>
                    {turn.answerQuality && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface border border-border/20 text-txt-muted">
                        Quality: {turn.answerQuality}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
                    <Clock className="w-3 h-3" />
                    <span>{turn.totalLatencyMs}ms</span>
                  </div>
                </div>

                {/* Candidate Transcript */}
                <div>
                  <div className="flex justify-between text-[10px] text-txt-muted mb-0.5">
                    <span>Candidate Transcript:</span>
                    <span>STT Confidence: {Math.round(turn.sttConfidence * 100)}%</span>
                  </div>
                  <p className="p-2 rounded bg-surface/60 text-txt italic">
                    "{turn.transcript}"
                  </p>
                </div>

                {/* Extracted Verbatim Anchors */}
                <div>
                  <span className="text-[10px] text-txt-muted block mb-1">
                    Verified Verbatim Anchors:
                  </span>
                  {turn.anchors.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {turn.anchors.map((anchor, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-mono border border-primary/30"
                        >
                          "{anchor}"
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-txt-muted italic">None (Non-answer or no anchor)</span>
                  )}
                </div>

                {/* Policy Decision & Reply */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/10 text-[11px]">
                  <div>
                    <span className="text-txt-muted block text-[10px]">Decision Policy Move:</span>
                    <span className="font-bold text-secondary font-mono">{turn.decision}</span>
                  </div>
                  <div>
                    <span className="text-txt-muted block text-[10px]">Model & Engine:</span>
                    <span className="text-txt font-mono truncate block">{turn.model}</span>
                  </div>
                </div>

                {/* Spoken AI Reply */}
                <div>
                  <span className="text-[10px] text-txt-muted block mb-0.5">Guarded Spoken Reply:</span>
                  <p className="p-2 rounded bg-surface/60 text-secondary text-[11px]">
                    "{turn.spokenReply}"
                  </p>
                </div>

                {/* Running Summary */}
                {turn.stateSummary && (
                  <div className="pt-1 text-[10px] text-txt-muted">
                    <span className="font-semibold text-txt">Running Context: </span>
                    {turn.stateSummary}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
