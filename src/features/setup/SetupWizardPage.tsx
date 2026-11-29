import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '../../shared/ui/GlassCard';
import { RgbBorder } from '../../shared/ui/RgbBorder';
import { Button } from '../../shared/ui/Button';
import { Badge } from '../../shared/ui/Badge';
import { Slider } from '../../shared/ui/Slider';
import { ConsentPanel } from '../../shared/ui/SystemStates';
import { sessionsRepo, isSupabaseConfigured } from '../../data';
import { resumeService, ParsedResumeResult } from '../../data/resumes/resumeService';
import { CandidateProfile, RoleFamily } from '../../data/contracts/resumeProfile';
import { ROLE_PACKS } from '../../data/taxonomy/rolePacks';
import {
  Layers,
  Code2,
  User,
  Terminal,
  Award,
  Activity,
  FileText,
  Upload,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  CreditCard,
  File,
  RotateCcw,
} from 'lucide-react';

const TYPES = [
  { id: 'system-design', label: 'System Design', icon: Layers, desc: 'Distributed architectures, rate limiters, caching, and scalability trade-offs.' },
  { id: 'coding', label: 'Live Coding', icon: Code2, desc: 'Algorithms, edge cases, clean code, space-time complexity.' },
  { id: 'behavioral', label: 'Behavioral & Leadership', icon: User, desc: 'STAR framework, conflict mediation, and cross-functional leadership.' },
  { id: 'technical', label: 'Deep-Dive Technical', icon: Terminal, desc: 'Language internals, concurrency race hazards, DB indexing, and networking.' },
  { id: 'hr', label: 'HR & Culture Alignment', icon: Award, desc: 'Career motivations, remote philosophy, and compensation alignment.' },
  { id: 'dsa', label: 'DSA Problem Solving', icon: Activity, desc: 'Trees, graphs, dynamic programming, and optimal data structure choices.' },
  { id: 'resume', label: 'Resume & Project Defense', icon: FileText, desc: 'Deep interrogation of past architectural decisions and metrics.' },
];

const ROLES = [
  'Staff Software Engineer',
  'Senior Distributed Systems Engineer',
  'Principal Infrastructure Architect',
  'Senior Fullstack Engineer',
  'Engineering Manager',
  'Machine Learning Infrastructure Engineer',
];

const LS_DRAFT_KEY = 'prepsphere_setup_draft';

export const SetupWizardPage: React.FC = () => {
  const navigate = useNavigate();

  // Load draft or initialize defaults
  const [step, setStep] = useState(1);
  const [type, setType] = useState('system-design');
  const [role, setRole] = useState('Staff Software Engineer');
  const [level, setLevel] = useState<'Fresher' | 'Junior' | 'Mid' | 'Senior' | 'Staff'>('Staff');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Hard');
  const [duration, setDuration] = useState(45);
  const [questionCount, setQuestionCount] = useState(5);
  const [language, setLanguage] = useState('English');
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [parsedResume, setParsedResume] = useState<ParsedResumeResult | null>(null);
  const [consentAgreed, setConsentAgreed] = useState(true);
  const [pasteTextMode, setPasteTextMode] = useState(false);
  const [directTextInput, setDirectTextInput] = useState('');
  const [isParsingDirectText, setIsParsingDirectText] = useState(false);
  const [newSkillInput, setNewSkillInput] = useState('');
  const [personaTone, setPersonaTone] = useState<'friendly' | 'neutral' | 'challenging'>('friendly');
  const [emphasizedProjects, setEmphasizedProjects] = useState<string[]>([]);
  const [excludedProjects, setExcludedProjects] = useState<string[]>([]);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile | null>(() => {
    try {
      const stored = localStorage.getItem('prepsphere_candidate_profile');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const abortControllerRef = useRef<AbortController | null>(null);

  // Autosave draft to localStorage
  useEffect(() => {
    try {
      const draft = {
        type, role, level, difficulty, duration, questionCount, language, resumeFileName,
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(LS_DRAFT_KEY, JSON.stringify(draft));
    } catch {}
  }, [type, role, level, difficulty, duration, questionCount, language, resumeFileName]);

  const estimatedCredits = Math.round((duration / 10) * 3 + (difficulty === 'Hard' ? 4 : 2));

  // Resume upload & parse pipeline
  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setResumeFileName(file.name);
    setUploadProgress(10);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await resumeService.uploadAndParseResume(file, {
        onProgress: (p) => setUploadProgress(p),
        signal: controller.signal,
      });

      setParsedResume(result);
      if (result.candidateProfile) {
        setCandidateProfile(result.candidateProfile);
      }
      setUploadProgress(100);
      try {
        localStorage.setItem('prepsphere_resume_summary', result.summary);
        localStorage.setItem('prepsphere_resume_tech', JSON.stringify(result.technologies));
      } catch {}
    } catch (err: any) {
      if (err?.message?.includes('cancelled')) {
        setUploadProgress(null);
        setResumeFileName(null);
      } else {
        const msg = err?.message || 'Failed to parse resume document.';
        setUploadError(msg);
        setUploadProgress(null);
        if (msg.includes('Scanned') || msg.includes('text layer') || msg.includes('paste')) {
          setPasteTextMode(true);
        }
      }
    }
  };

  const handleDirectTextSubmit = async () => {
    if (!directTextInput.trim()) return;
    setIsParsingDirectText(true);
    setUploadError(null);
    try {
      const res = await resumeService.parseDirectText(directTextInput);
      setParsedResume(res);
      if (res.candidateProfile) {
        setCandidateProfile(res.candidateProfile);
      }
      setResumeFileName('pasted-resume-text');
      setUploadProgress(100);
      setPasteTextMode(false);
      try {
        localStorage.setItem('prepsphere_resume_summary', res.summary);
        localStorage.setItem('prepsphere_resume_tech', JSON.stringify(res.skills));
      } catch {}
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to parse pasted resume text.');
    } finally {
      setIsParsingDirectText(false);
    }
  };

  const handleRoleFamilyChange = (newFamily: RoleFamily) => {
    if (!candidateProfile) return;
    const updated: CandidateProfile = { ...candidateProfile, roleFamily: newFamily };
    setCandidateProfile(updated);
    try {
      localStorage.setItem('prepsphere_candidate_profile', JSON.stringify(updated));
      localStorage.setItem('prepsphere_resume_role_family', newFamily);
    } catch {}
  };

  const handleToggleRolePackMode = () => {
    if (!candidateProfile) return;
    const updated: CandidateProfile = {
      ...candidateProfile,
      isRolePackMode: !candidateProfile.isRolePackMode,
    };
    setCandidateProfile(updated);
    try {
      localStorage.setItem('prepsphere_candidate_profile', JSON.stringify(updated));
    } catch {}
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    if (!parsedResume) return;
    const updatedSkills = parsedResume.skills.filter((s) => s !== skillToRemove);
    setParsedResume({
      ...parsedResume,
      skills: updatedSkills,
      technologies: updatedSkills,
    });
    if (candidateProfile) {
      const updatedProfile: CandidateProfile = {
        ...candidateProfile,
        skills: candidateProfile.skills.filter((s) => s.name !== skillToRemove),
      };
      setCandidateProfile(updatedProfile);
      try {
        localStorage.setItem('prepsphere_candidate_profile', JSON.stringify(updatedProfile));
      } catch {}
    }
    try {
      localStorage.setItem('prepsphere_resume_tech', JSON.stringify(updatedSkills));
    } catch {}
  };

  const handleAddSkill = () => {
    if (!newSkillInput.trim() || !parsedResume) return;
    const trimmed = newSkillInput.trim();
    if (!parsedResume.skills.includes(trimmed)) {
      const updatedSkills = [...parsedResume.skills, trimmed];
      setParsedResume({
        ...parsedResume,
        skills: updatedSkills,
        technologies: updatedSkills,
      });
      if (candidateProfile) {
        const updatedProfile: CandidateProfile = {
          ...candidateProfile,
          skills: [...candidateProfile.skills, { name: trimmed, category: 'tool', verified: true }],
        };
        setCandidateProfile(updatedProfile);
        try {
          localStorage.setItem('prepsphere_candidate_profile', JSON.stringify(updatedProfile));
        } catch {}
      }
      try {
        localStorage.setItem('prepsphere_resume_tech', JSON.stringify(updatedSkills));
      } catch {}
    }
    setNewSkillInput('');
  };

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort();
    setResumeFileName(null);
    setUploadProgress(null);
    setUploadError(null);
    setParsedResume(null);
    setCandidateProfile(null);
    try {
      localStorage.removeItem('prepsphere_candidate_profile');
      localStorage.removeItem('prepsphere_resume_summary');
      localStorage.removeItem('prepsphere_resume_tech');
      localStorage.removeItem('prepsphere_resume_role_family');
    } catch {}
  };

  const handleProceedToInterviewer = () => {
    const plan = {
      type: type as any,
      targetRole: role,
      experienceLevel: level as any,
      difficulty: difficulty as any,
      durationMinutes: duration,
      questionCount: questionCount,
      language: language || 'English',
      resumeText: parsedResume?.rawTextHash ? parsedResume.summary : undefined,
      resumeFileName: resumeFileName || undefined,
      estimatedCredits,
      isDemo: false,
      candidateProfile: candidateProfile || undefined,
      personaTone,
      emphasizedProjects,
      excludedProjects,
    };
    try {
      localStorage.setItem('prepsphere_current_plan', JSON.stringify(plan));
      localStorage.setItem('prepsphere_selected_role', role);
      localStorage.setItem('prepsphere_selected_type', type);
      localStorage.setItem('prepsphere_persona_tone', personaTone);
      if (candidateProfile) {
        localStorage.setItem('prepsphere_candidate_profile', JSON.stringify(candidateProfile));
        localStorage.setItem('prepsphere_resume_role_family', candidateProfile.roleFamily);
      }
      if (parsedResume?.skills) {
        localStorage.setItem('prepsphere_resume_tech', JSON.stringify(parsedResume.skills));
      }
    } catch {}
    navigate('/app/interview/new/interviewer');
  };

  return (
    <div className="flex flex-col gap-8 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Badge variant="demo">Step {step} of 5</Badge>
          <span className="text-xs text-txt-muted">Draft automatically saved locally</span>
        </div>
        <h1 className="font-head text-3xl font-extrabold text-txt tracking-tight">
          Configure Interview Simulation
        </h1>
      </div>

      {/* Stepper Bar */}
      <div className="flex items-center justify-between px-2 overflow-x-auto pb-2">
        {[
          { num: 1, label: 'Type' },
          { num: 2, label: 'Role & Level' },
          { num: 3, label: 'Format' },
          { num: 4, label: 'Resume' },
          { num: 5, label: 'Review' },
        ].map((s) => (
          <div
            key={s.num}
            onClick={() => s.num < step && setStep(s.num)}
            className={`flex items-center gap-2 cursor-pointer ${
              s.num === step ? 'text-primary' : s.num < step ? 'text-emerald-400' : 'text-txt-muted'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                s.num === step
                  ? 'bg-primary text-white ring-2 ring-primary/40'
                  : s.num < step
                  ? 'bg-emerald-500 text-white'
                  : 'bg-elevated text-txt-muted border border-border/30'
              }`}
            >
              {s.num < step ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.num}
            </div>
            <span className="text-xs font-semibold whitespace-nowrap hidden sm:inline">
              {s.label}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Step Content Form (Span 8) */}
        <div className="lg:col-span-8">
          <GlassCard tier="2" className="p-7 border border-white/15 shadow-lift">
            {/* Step 1: Interview Type */}
            {step === 1 && (
              <div className="space-y-4">
                <h3 className="font-head text-lg font-bold text-txt">1. Select Interview Discipline</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {TYPES.map((t) => {
                    const Icon = t.icon;
                    const isSelected = type === t.id;
                    return (
                      <div
                        key={t.id}
                        onClick={() => setType(t.id)}
                        className={`p-4 rounded-xl border cursor-pointer text-left transition-all ${
                          isSelected
                            ? 'bg-primary/20 border-primary ring-1 ring-primary shadow-sm'
                            : 'bg-surface/50 border-border/20 hover:border-border/50'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1.5 text-txt">
                          <Icon className="w-4 h-4 text-primary" />
                          <span className="font-bold text-xs">{t.label}</span>
                        </div>
                        <p className="text-[11px] text-txt-2 leading-relaxed">{t.desc}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-end pt-4">
                  <Button variant="primary" onClick={() => setStep(2)}>
                    Next: Role & Seniority <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Role & Level */}
            {step === 2 && (
              <div className="space-y-5">
                <h3 className="font-head text-lg font-bold text-txt">2. Target Role & Calibration</h3>
                <div>
                  <label className="block text-xs font-semibold text-txt mb-2">Target Title</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ROLES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`p-3 rounded-xl border text-left text-xs font-semibold transition-all ${
                          role === r
                            ? 'bg-primary/20 border-primary text-txt'
                            : 'bg-surface/60 border-border/20 text-txt-2 hover:text-txt'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-txt mb-2">Experience Bracket</label>
                  <div className="grid grid-cols-5 gap-2">
                    {(['Fresher', 'Junior', 'Mid', 'Senior', 'Staff'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setLevel(lvl)}
                        className={`py-2 rounded-lg border text-xs font-bold transition-all ${
                          level === lvl
                            ? 'bg-primary text-white border-primary shadow-sm'
                            : 'bg-surface/60 border-border/20 text-txt-muted hover:text-txt'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-txt mb-2">Interviewer Probing Rigor</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Easy', 'Medium', 'Hard'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        className={`py-2 rounded-lg border text-xs font-bold transition-all ${
                          difficulty === d
                            ? 'bg-secondary text-black border-secondary shadow-sm'
                            : 'bg-surface/60 border-border/20 text-txt-muted hover:text-txt'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between pt-4 border-t border-border/15">
                  <Button variant="ghost" onClick={() => setStep(1)}>
                    <ArrowLeft className="w-4 h-4 mr-1" /> Back
                  </Button>
                  <Button variant="primary" onClick={() => setStep(3)}>
                    Next: Format & Timers <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Format (Sliders) */}
            {step === 3 && (
              <div className="space-y-6">
                <h3 className="font-head text-lg font-bold text-txt">3. Simulation Duration & Language</h3>

                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <label className="font-semibold text-txt">Session Duration</label>
                    <span className="font-mono font-bold text-primary tabular-nums">{duration} Minutes</span>
                  </div>
                  <Slider
                    min={10}
                    max={60}
                    step={5}
                    value={[duration]}
                    onValueChange={(v) => setDuration(v[0])}
                  />
                  <div className="flex justify-between text-[10px] text-txt-muted font-mono">
                    <span>10m (Quick Drill)</span>
                    <span>30m (Standard)</span>
                    <span>60m (Comprehensive)</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <label className="font-semibold text-txt">Question Allocation</label>
                    <span className="font-mono font-bold text-secondary tabular-nums">{questionCount} Questions</span>
                  </div>
                  <Slider
                    min={3}
                    max={15}
                    step={1}
                    value={[questionCount]}
                    onValueChange={(v) => setQuestionCount(v[0])}
                  />
                  <div className="flex justify-between text-[10px] text-txt-muted font-mono">
                    <span>3 (Deep-dive)</span>
                    <span>7 (Standard)</span>
                    <span>15 (Rapid fire)</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-txt mb-2">Speech Language Calibration</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['English', 'Indian English (Tolerant)', 'Hinglish (Preview)'].map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLanguage(l)}
                        className={`p-2.5 rounded-lg border text-xs font-semibold transition-all ${
                          language === l
                            ? 'bg-primary/20 border-primary text-txt'
                            : 'bg-surface/50 border-border/20 text-txt-muted hover:text-txt'
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between pt-4 border-t border-border/15">
                  <Button variant="ghost" onClick={() => setStep(2)}>
                    <ArrowLeft className="w-4 h-4 mr-1" /> Back
                  </Button>
                  <Button variant="primary" onClick={() => setStep(4)}>
                    Next: Resume Upload <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Resume Dropzone (Simulated) */}
            {step === 4 && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-head text-lg font-bold text-txt">4. Upload Resume / Project Specs</h3>
                  <Badge variant={isSupabaseConfigured() ? 'ai' : 'demo'}>
                    {isSupabaseConfigured() ? 'Private Storage' : 'Demo Upload'}
                  </Badge>
                </div>

                <div className="p-8 border-2 border-dashed border-border/40 rounded-2xl text-center flex flex-col items-center justify-center bg-surface/40 hover:bg-surface/70 transition-colors relative">
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleResumeUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <div className="w-12 h-12 rounded-full bg-primary/20 text-primary flex items-center justify-center mb-3">
                    <Upload className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-txt mb-1">
                    Drag and drop resume PDF, or click to browse
                  </h4>
                  <p className="text-xs text-txt-muted max-w-sm mb-4">
                    Extracted projects and metrics are parsed locally to seed tailored interviewer probing questions.
                  </p>
                  <span className="text-[10px] text-txt-muted font-mono">
                    Supports PDF, DOCX, TXT up to 5MB (Private encrypted bucket)
                  </span>
                </div>

                {uploadError && (
                  <div className="p-3.5 rounded-xl bg-danger/10 border border-danger/25 text-xs text-danger space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{uploadError}</span>
                      <Button variant="ghost" size="sm" onClick={() => setUploadError(null)} className="text-xs">
                        Dismiss
                      </Button>
                    </div>
                    {!pasteTextMode && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPasteTextMode(true)}
                        className="text-xs w-full py-1.5"
                      >
                        Paste Resume Text Directly
                      </Button>
                    )}
                  </div>
                )}

                {/* Direct Text Paste Mode for Scanned PDFs */}
                {pasteTextMode && (
                  <div className="p-4 rounded-xl bg-surface/80 border border-border/25 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-txt">Paste Resume Content Directly</h4>
                      <button
                        onClick={() => setPasteTextMode(false)}
                        className="text-[10px] text-txt-muted hover:text-txt"
                      >
                        Cancel
                      </button>
                    </div>
                    <textarea
                      value={directTextInput}
                      onChange={(e) => setDirectTextInput(e.target.value)}
                      placeholder="Paste your resume or project defense text here..."
                      rows={5}
                      className="w-full text-xs font-mono p-3 bg-surface border border-border/25 rounded-lg text-txt focus:outline-none focus:border-primary/50 resize-y"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-txt-muted">
                        {directTextInput.trim().split(/\s+/).filter(Boolean).length} words
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={isParsingDirectText || directTextInput.trim().length < 20}
                        onClick={handleDirectTextSubmit}
                        className="text-xs"
                      >
                        {isParsingDirectText ? 'Extracting...' : 'Extract Capabilities'}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Profile Grounding Confirmation Card (Prompt 6D: D1) */}
                {parsedResume && (
                  <div className="p-4 rounded-xl bg-surface/90 border border-border/25 space-y-4">
                    <div className="flex items-center justify-between border-b border-border/15 pb-2.5">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-primary shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-txt">
                            Confirm Your Profile Grounding
                          </div>
                          <div className="text-[10px] text-txt-muted font-mono">
                            {parsedResume.fileName} · Parsed at {parsedResume.parsedAt} ({parsedResume.rawWordCount} words)
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={candidateProfile?.isRolePackMode ? 'demo' : 'ai'}>
                          {candidateProfile?.isRolePackMode
                            ? 'Role Pack Mode'
                            : `${Math.round((candidateProfile?.groundingConfidence || 0.95) * 100)}% Grounded`}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleCancelUpload}
                          className="text-xs text-danger py-0.5 px-2"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>

                    {/* Candidate Name & Seniority */}
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <span className="text-txt-muted mr-1">Candidate:</span>
                        <span className="font-bold text-txt">{candidateProfile?.name || parsedResume.name}</span>
                      </div>
                      <div>
                        <span className="text-txt-muted mr-1">Estimated Level:</span>
                        <span className="font-semibold text-secondary uppercase text-[10px]">
                          {candidateProfile?.seniorityEstimate || 'Mid'}
                        </span>
                      </div>
                    </div>

                    {/* Detected Role Family (Editable Selector) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-txt-muted">
                          Calibrated Domain / Track
                        </span>
                        <span className="text-[10px] text-txt-muted font-mono">
                          Click to adjust if misclassified
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(ROLE_PACKS) as RoleFamily[]).map((familyKey) => {
                          const pack = ROLE_PACKS[familyKey];
                          const isActive = (candidateProfile?.roleFamily || 'ai_ml') === familyKey;
                          return (
                            <button
                              key={familyKey}
                              type="button"
                              onClick={() => handleRoleFamilyChange(familyKey)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                                isActive
                                  ? 'bg-primary/20 border-primary text-txt ring-1 ring-primary/40'
                                  : 'bg-surface/60 border-border/20 text-txt-muted hover:text-txt hover:border-border/50'
                              }`}
                            >
                              {pack.displayName}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Detected Sub-areas */}
                    {candidateProfile?.detectedSubAreas && candidateProfile.detectedSubAreas.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-txt-muted">
                          Detected Sub-Specializations:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {candidateProfile.detectedSubAreas.map((area) => (
                            <span
                              key={area}
                              className="px-1.5 py-0.5 rounded bg-surface border border-border/20 text-[9px] font-mono text-txt-2 uppercase"
                            >
                              {area.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Grounded Projects & Evidence Snippets */}
                    {candidateProfile?.projects && candidateProfile.projects.length > 0 && (
                      <div className="pt-2 border-t border-border/15 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-txt-muted">
                            Grounded Resume Projects ({candidateProfile.projects.length})
                          </span>
                          <span className="text-[10px] text-emerald-400 font-mono">
                            Verbatim snippets verified
                          </span>
                        </div>
                        <div className="space-y-2">
                          {candidateProfile.projects.map((proj) => (
                            <div
                              key={proj.id}
                              className="p-2.5 rounded-lg bg-surface/50 border border-border/20 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-txt">{proj.title}</span>
                                {proj.specificity === 'high' && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">
                                    High Specificity
                                  </span>
                                )}
                              </div>
                              {proj.modelsTechniques && proj.modelsTechniques.length > 0 && (
                                <div className="text-[10px] text-txt-muted font-mono">
                                  Tech: {proj.modelsTechniques.join(', ')}
                                </div>
                              )}
                              {proj.evidenceSnippet && (
                                <blockquote className="text-[10px] italic border-l-2 border-primary/50 pl-2 text-txt-2 bg-primary/5 py-1 rounded-r leading-relaxed">
                                  "{proj.evidenceSnippet}"
                                </blockquote>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Editable Verified Skills */}
                    <div className="space-y-1.5 pt-2 border-t border-border/15">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-txt-muted">
                          Verified Grounded Skills ({parsedResume.skills.length})
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono">
                          Grounded in document text
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {parsedResume.skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-[10px] text-primary font-mono"
                          >
                            <span>{skill}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSkill(skill)}
                              className="text-txt-muted hover:text-danger ml-0.5"
                              title={`Remove ${skill}`}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>

                      {/* Add Custom Skill Tag */}
                      <div className="flex items-center gap-2 pt-2">
                        <input
                          type="text"
                          value={newSkillInput}
                          onChange={(e) => setNewSkillInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                          placeholder="Add another verified skill..."
                          className="text-xs px-2.5 py-1 bg-surface border border-border/25 rounded-md text-txt focus:outline-none focus:border-primary/50 flex-1 font-mono"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleAddSkill}
                          className="text-xs py-1 px-2.5"
                        >
                          Add
                        </Button>
                      </div>
                    </div>

                    {/* Explicit Skip to Role Pack Mode Option */}
                    <div className="pt-2 border-t border-border/15 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-txt">Prefer standard role questions?</span>
                        <p className="text-[10px] text-txt-muted">
                          Switch to role pack questions if you do not want probing on your resume.
                        </p>
                      </div>
                      <Button
                        variant={candidateProfile?.isRolePackMode ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={handleToggleRolePackMode}
                        className="text-xs"
                      >
                        {candidateProfile?.isRolePackMode ? '✓ Role Pack Active' : 'Skip to Role Pack Mode'}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex justify-between pt-4 border-t border-border/15">
                  <Button variant="ghost" onClick={() => setStep(3)}>
                    <ArrowLeft className="w-4 h-4 mr-1" /> Back
                  </Button>
                  <Button variant="primary" onClick={() => setStep(5)}>
                    Next: Review & Confirm <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 5: Interview Focus & Consent Calibration (Prompt 6E: E9) */}
            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-head text-lg font-bold text-txt">5. Interview Focus & Calibration</h3>
                  <p className="text-xs text-txt-muted mt-0.5">
                    Fine-tune how your AI interviewer probes your resume projects, persona tone, and focus areas.
                  </p>
                </div>

                {/* Interview Focus Controls (Prompt 6E: E9) */}
                <div className="p-4 rounded-xl bg-surface/90 border border-border/25 space-y-4 text-xs">
                  {/* Detected Domain Family */}
                  <div className="flex items-center justify-between pb-3 border-b border-border/15">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-txt-muted block">Detected Role Track</span>
                      <span className="font-bold text-sm text-primary">
                        {candidateProfile?.roleFamily === 'ai_ml'
                          ? 'AI & Machine Learning Track'
                          : candidateProfile?.roleFamily === 'software_backend'
                          ? 'Backend Distributed Systems Track'
                          : candidateProfile?.roleFamily === 'software_frontend'
                          ? 'Frontend Web Architecture Track'
                          : `${role} Track`}
                      </span>
                    </div>
                    <Badge variant="ai">Role Pack Grounded</Badge>
                  </div>

                  {/* Projects Focus & Avoidance Chips */}
                  {candidateProfile?.projects && candidateProfile.projects.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[11px] font-semibold text-txt block">
                        Resume Projects (click to emphasize or deprioritize):
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {candidateProfile.projects.map((proj) => {
                          const isEmphasized = emphasizedProjects.includes(proj.title);
                          const isExcluded = excludedProjects.includes(proj.title);

                          return (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => {
                                if (!isEmphasized && !isExcluded) {
                                  setEmphasizedProjects([...emphasizedProjects, proj.title]);
                                } else if (isEmphasized) {
                                  setEmphasizedProjects(emphasizedProjects.filter((t) => t !== proj.title));
                                  setExcludedProjects([...excludedProjects, proj.title]);
                                } else {
                                  setExcludedProjects(excludedProjects.filter((t) => t !== proj.title));
                                }
                              }}
                              className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all flex items-center gap-1.5 ${
                                isEmphasized
                                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold'
                                  : isExcluded
                                  ? 'bg-danger/20 border-danger text-danger line-through opacity-70'
                                  : 'bg-elevated border-border/30 text-txt hover:border-primary/50'
                              }`}
                              title={
                                isEmphasized
                                  ? 'Emphasized: Primary interview focus'
                                  : isExcluded
                                  ? 'Avoided: Off-limits for this session'
                                  : 'Click to prioritize or deprioritize'
                              }
                            >
                              <span>{proj.title}</span>
                              <span className="text-[10px] text-txt-muted">
                                {isEmphasized ? '★ Focus' : isExcluded ? '✕ Skip' : '• Normal'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Persona Tone Selector */}
                  <div className="space-y-1.5 pt-2 border-t border-border/15">
                    <span className="text-[11px] font-semibold text-txt block">Interviewer Persona Tone:</span>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'friendly', label: 'Friendly', desc: 'Warm, collaborative & supportive' },
                        { id: 'neutral', label: 'Neutral', desc: 'Objective, calm & direct' },
                        { id: 'challenging', label: 'Challenging', desc: 'Rigorous edge-case probing (respectful)' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setPersonaTone(t.id as any)}
                          className={`p-2 rounded-lg border text-left transition-all ${
                            personaTone === t.id
                              ? 'bg-primary/20 border-primary text-txt ring-1 ring-primary/40'
                              : 'bg-elevated/50 border-border/20 text-txt-muted hover:text-txt'
                          }`}
                        >
                          <span className="font-bold text-xs block text-txt">{t.label}</span>
                          <span className="text-[10px] text-txt-muted">{t.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Duration Selector */}
                  <div className="flex items-center justify-between pt-2 border-t border-border/15">
                    <span className="font-semibold text-txt">Session Duration:</span>
                    <div className="flex gap-1.5">
                      {[15, 30, 45].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setDuration(mins)}
                          className={`px-2.5 py-1 text-xs rounded-md border font-mono font-bold transition-all ${
                            duration === mins
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface border-border/20 text-txt-muted hover:text-txt'
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <ConsentPanel
                  agreed={consentAgreed}
                  onToggle={setConsentAgreed}
                />

                <div className="flex justify-between pt-4 border-t border-border/15">
                  <Button variant="ghost" onClick={() => setStep(4)}>
                    <ArrowLeft className="w-4 h-4 mr-1" /> Back
                  </Button>
                  <Button
                    variant="primary"
                    disabled={!consentAgreed}
                    disabledReason={!consentAgreed ? 'Please agree to the practice consent' : undefined}
                    onClick={handleProceedToInterviewer}
                  >
                    Select Virtual Interviewer <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </GlassCard>
        </div>

        {/* Sticky Desktop Summary Rail (Span 4) */}
        <div className="lg:col-span-4 sticky top-24">
          <GlassCard tier="gcard" className="p-6 border border-white/20 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border/20">
              <span className="text-xs font-bold uppercase tracking-wider text-txt">
                Simulation Summary
              </span>
              <Badge variant="demo">Preview</Badge>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-txt-muted block text-[11px]">Track</span>
                <span className="font-bold text-txt">{type}</span>
              </div>
              <div>
                <span className="text-txt-muted block text-[11px]">Seniority & Role</span>
                <span className="font-bold text-txt">{role} ({level})</span>
              </div>
              <div className="flex justify-between">
                <div>
                  <span className="text-txt-muted block text-[11px]">Duration</span>
                  <span className="font-mono font-bold text-txt">{duration}m</span>
                </div>
                <div>
                  <span className="text-txt-muted block text-[11px]">Questions</span>
                  <span className="font-mono font-bold text-txt">{questionCount} Qs</span>
                </div>
                <div>
                  <span className="text-txt-muted block text-[11px]">Rigor</span>
                  <span className="font-mono font-bold text-secondary">{difficulty}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-border/15 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                <CreditCard className="w-4 h-4" /> Estimated Cost:
              </div>
              <span className="text-sm font-mono font-extrabold text-emerald-400 tabular-nums">
                {estimatedCredits} Credits
              </span>
            </div>

            <p className="text-[11px] text-txt-muted leading-relaxed">
              Credits are only deducted once the live audio stream successfully initializes in the room.
            </p>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
