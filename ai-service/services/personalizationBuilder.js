/**
 * Universal Personalization Engine Builder
 * Converts raw user onboarding choices into weighted, contextual prompt directives
 * for the AI Course Planner across ANY domain (tech, music, cooking, finance, fitness, design, etc.).
 */

const FIELD_REGISTRY = {
  skillLevel: {
    tier: 1,
    weight: 0.40,
    format: (val) => {
      const labels = {
        beginner: 'BEGINNER (Assume zero prerequisite knowledge, explain foundational concepts from first principles step-by-step)',
        intermediate: 'INTERMEDIATE (Assume basic familiarity, focus on practical applications, efficiency, and best practices)',
        advanced: 'ADVANCED (Skip introductory recaps, focus on complex techniques, underlying mechanics, mastery, and optimization)'
      };
      return `• Current Knowledge Level: ${labels[val] || labels.beginner}`;
    }
  },
  learningGoal: {
    tier: 1,
    weight: 0.40,
    format: (val) => {
      const labels = {
        career_upskill: 'CAREER & PROFESSIONAL GROWTH (Focus on professional execution, industry standards, and workplace application)',
        academic_exam: 'ACADEMIC & EXAM PREPARATION (Focus on core theory, formal definitions, key principles, and test prep questions)',
        creative_hobby: 'CREATIVE & HOBBY EXPLORATION (Focus on fun projects, self-expression, visual wins, and low stress curve)',
        build_project: 'BUILD A REAL PROJECT / PORTFOLIO (Focus on tangible end-to-end project building step-by-step)',
        personal_growth: 'PERSONAL GROWTH & WELLNESS (Focus on actionable habits, lifestyle application, and self-improvement)'
      };
      return `• Primary Objective: ${labels[val] || labels.career_upskill}`;
    }
  },
  weeklyStudyTime: {
    tier: 1,
    weight: 0.40,
    format: (val) => {
      const labels = {
        '1_3_hours': '1-3 hours/week (Keep course compact, 4-6 concise high-impact lessons)',
        '4_7_hours': '4-7 hours/week (Standard pacing, 8-12 structured lessons)',
        '8_15_hours': '8-15 hours/week (In-depth course, 15-20 thorough modules)',
        '15_plus_hours': '15+ hours/week (Mastery bootcamp roadmap, 20+ granular step-by-step topics)'
      };
      return `• Weekly Time Budget: ${labels[val] || labels['4_7_hours']}`;
    }
  },
  learningStyle: {
    tier: 2,
    weight: 0.35,
    format: (val) => {
      const labels = {
        hands_on_projects: 'HANDS-ON & PRACTICAL (70% practical exercises/projects, 30% theory)',
        theory_first: 'THEORY & MECHANICS (Explain core principles and logic before practical application)',
        visual_diagrams: 'VISUAL & DEMONSTRATIVE (Focus on visual walkthroughs, diagrams, and step-by-step demonstrations)',
        challenge_based: 'CHALLENGE & PROBLEM-BASED (Include practice exercises, quizzes, edge cases, and self-testing)'
      };
      return `• Preferred Learning Style: ${labels[val] || labels.hands_on_projects}`;
    }
  },
  projectDomain: {
    tier: 2,
    weight: 0.35,
    format: (val) => {
      const labels = {
        software_tech: 'Software & Technology',
        arts_creative: 'Creative Arts, Design & Music',
        business_finance: 'Business, Finance & Entrepreneurship',
        health_fitness: 'Health, Fitness & Wellness',
        science_humanities: 'Science, Math & Humanities',
        languages_comm: 'Languages & Communication',
        general: 'General Practical Learning'
      };
      return `• Learning Field Domain: ${labels[val] || labels.general}`;
    }
  },
  targetOutcome: {
    tier: 2,
    weight: 0.35,
    format: (val) => {
      const labels = {
        portfolio_project: 'Creating a complete hands-on project / milestone outcome by the end of the course',
        comprehensive_guide: 'Building thorough mastery across all essential topic areas',
        actionable_skills: 'Developing daily actionable habits and practical skills',
        exam_mastery: 'Mastering test questions and core evaluation criteria'
      };
      return `• Target Outcome Format: ${labels[val] || labels.portfolio_project}`;
    }
  },
  interests: {
    tier: 3,
    weight: 0.25,
    format: (val) => {
      if (Array.isArray(val) && val.length > 0) {
        return `• Contextual Analogy & Scenario Pool: ${val.join(', ')}`;
      }
      return null;
    }
  }
};

/**
 * Builds a compiled personalization prompt block from user profile data.
 * Works universally for ANY subject (programming, music, cooking, public speaking, finance, etc.).
 */
function buildPersonalizationContext(rawProfile = {}) {
  if (!rawProfile || Object.keys(rawProfile).length === 0) {
    return {
      promptBlock: '',
      directives: [],
      isPersonalized: false
    };
  }

  const lines = [];
  const directives = [];

  for (const [key, config] of Object.entries(FIELD_REGISTRY)) {
    const rawVal = rawProfile[key];
    if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
      const formattedLine = config.format(rawVal);
      if (formattedLine) {
        lines.push(formattedLine);
      }
    }
  }

  if (lines.length === 0) {
    return {
      promptBlock: '',
      directives: [],
      isPersonalized: false
    };
  }

  if (rawProfile.learningGoal === 'academic_exam') {
    directives.push('- [GOAL FOCUS]: Include review concepts, foundational definitions, and practice questions.');
  } else if (rawProfile.learningGoal === 'creative_hobby') {
    directives.push('- [GOAL FOCUS]: Emphasize enjoyable, hands-on visual/audio/practical milestones and creative projects.');
  }

  if (rawProfile.interests && Array.isArray(rawProfile.interests) && rawProfile.interests.length > 0) {
    directives.push(`- [ANALOGY DIRECTIVE]: Use real-world examples and analogies drawn from these interest areas: ${rawProfile.interests.join(', ')}.`);
  }

  const promptBlock = `
=== LEARNER PERSONALIZATION PROFILE ===
${lines.join('\n')}

=== PERSONALIZATION INSTRUCTIONS ===
${directives.length > 0 ? directives.join('\n') : '- Treat personalization as contextual guidance for lesson structure, project assignments, and scenario examples without omitting essential subject knowledge.'}
- Ensure the course roadmap flows logically from introductory foundations to practical mastery tailored to this learner profile.`;

  return {
    promptBlock,
    directives,
    isPersonalized: true
  };
}

module.exports = {
  buildPersonalizationContext,
  FIELD_REGISTRY
};
