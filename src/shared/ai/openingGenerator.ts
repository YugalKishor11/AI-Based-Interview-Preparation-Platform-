// src/shared/ai/openingGenerator.ts
// Natural Opening & Rapport Generator (Prompt 6E: E2)
// Introduces the virtual AI interviewer, shares brief warm rapport, and opens with candidate's actual resume project.

import { CandidateProfile } from '../../data/contracts/resumeProfile';
import { InterviewBrief } from './interviewBrief';

export interface WarmOpeningResult {
  spokenText: string;
  isProfileMissing: boolean;
  featuredProjectTitle?: string;
  sourceTag: string;
}

/**
 * Generates Turn 0 greeting from the confirmed Candidate Profile & Brief.
 * G0 Rule: Never opens with a generic system-design puzzle.
 */
export function generateWarmOpening(params: {
  personaName: string;
  candidateName?: string;
  profile?: CandidateProfile | null;
  brief?: InterviewBrief;
}): WarmOpeningResult {
  const personaName = params.personaName || 'Aanya';
  const rawCandidateName = params.candidateName || params.profile?.name;
  const firstName = rawCandidateName ? rawCandidateName.trim().split(' ')[0] : 'there';
  const profile = params.profile;

  // 1. Check for valid projects on confirmed profile or in brief
  const projectThread = params.brief?.threads.find((t) => t.kind === 'project');
  const featuredProject =
    projectThread?.title ||
    profile?.projects?.[0]?.title;

  if (featuredProject) {
    // Warm, collegial, concise spoken greeting (<45 words, 1 question mark)
    const spokenText = `Hi ${firstName}, I'm ${personaName}, your virtual AI interviewer. Hope your day is going smoothly! I read through your resume and noticed your work on ${featuredProject}. To get us started, could you walk me through what you built and your part in it?`;

    return {
      spokenText,
      isProfileMissing: false,
      featuredProjectTitle: featuredProject,
      sourceTag: `From your resume: ${featuredProject}`,
    };
  }

  // 2. If Candidate Profile has verified skills but no explicit project titles
  if (profile?.skills && profile.skills.length > 0) {
    const featuredSkill = profile.skills[0].name;
    const spokenText = `Hi ${firstName}, I'm ${personaName}, your virtual AI interviewer. Hope you're having a good day! I saw your experience with ${featuredSkill} on your background. Could you tell me about a project where you put that into production?`;

    return {
      spokenText,
      isProfileMissing: false,
      featuredProjectTitle: featuredSkill,
      sourceTag: `Skill on resume: ${featuredSkill}`,
    };
  }

  // 3. Profile Missing Honest Fallback (G0 Non-Negotiable: Zero fake fallback to generic bank)
  const spokenText = `Hi ${firstName}, I'm ${personaName}, your virtual AI interviewer. I noticed we don't have project details on file yet. To make sure we focus on your actual work, could you tell me about a recent project you've built?`;

  return {
    spokenText,
    isProfileMissing: true,
    sourceTag: 'Candidate Self-Reported Project',
  };
}
