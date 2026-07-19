import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext_simple';
import { API_URL } from '../config/api';
import toast from 'react-hot-toast';
import { 
  Sparkles, 
  Target, 
  Clock, 
  Compass, 
  BookOpen, 
  CheckCircle2, 
  X, 
  Sliders,
  Layers,
  Award
} from 'lucide-react';

const SKILL_LEVELS = [
  { value: 'beginner', title: 'Beginner', desc: 'New to the subject. Learn core concepts from first principles step-by-step.' },
  { value: 'intermediate', title: 'Intermediate', desc: 'Have basic familiarity. Focus on practical application and skill building.' },
  { value: 'advanced', title: 'Advanced', desc: 'Experienced learner. Focus on advanced techniques, mastery & theory.' }
];

const LEARNING_GOALS = [
  { value: 'career_upskill', title: 'Career & Professional', desc: 'Professional execution, workplace application & skills' },
  { value: 'academic_exam', title: 'Academic & Exam Prep', desc: 'School/university studies, formal theory & exam questions' },
  { value: 'creative_hobby', title: 'Creative & Hobby', desc: 'Personal enjoyment, creative projects & visual/audio wins' },
  { value: 'build_project', title: 'Build a Real Project', desc: 'Tangible end-to-end creation, portfolio piece or business' },
  { value: 'personal_growth', title: 'Personal Growth', desc: 'Lifestyle habits, health, productivity & self-improvement' }
];

const LEARNING_STYLES = [
  { value: 'hands_on_projects', title: 'Hands-On & Practical', desc: '70% practical exercises & projects, 30% theory' },
  { value: 'theory_first', title: 'Theory & Mechanics', desc: 'Deep mechanics & fundamental principles before practical tasks' },
  { value: 'visual_diagrams', title: 'Visual & Demonstrative', desc: 'Visual walkthroughs, diagrams & step-by-step demos' },
  { value: 'challenge_based', title: 'Challenge & Quizzes', desc: 'Problem statements, practice quizzes & exercise challenges' }
];

const WEEKLY_TIMES = [
  { value: '1_3_hours', label: '1–3 hrs / week', sub: 'Casual / Bite-sized' },
  { value: '4_7_hours', label: '4–7 hrs / week', sub: 'Steady & Balanced' },
  { value: '8_15_hours', label: '8–15 hrs / week', sub: 'In-Depth Focus' },
  { value: '15_plus_hours', label: '15+ hrs / week', sub: 'Accelerated Track' }
];

const LEARNING_DOMAINS = [
  { value: 'software_tech', label: 'Tech & Computing' },
  { value: 'arts_creative', label: 'Creative Arts & Music' },
  { value: 'business_finance', label: 'Business & Finance' },
  { value: 'health_fitness', label: 'Health & Wellness' },
  { value: 'science_humanities', label: 'Science & Humanities' },
  { value: 'languages_comm', label: 'Languages & Comm' },
  { value: 'general', label: 'General Practical' }
];

const TARGET_OUTCOMES = [
  { value: 'portfolio_project', label: 'Step-by-step Practical Project' },
  { value: 'comprehensive_guide', label: 'Comprehensive Knowledge Mastery' },
  { value: 'actionable_skills', label: 'Daily Habits & Actionable Skills' },
  { value: 'exam_mastery', label: 'Exam & Screening Preparation' }
];

const INTEREST_OPTIONS = [
  'Tech & Gadgets', 'Business & Finance', 'Arts & Media', 'Fitness & Sports', 'Daily Life & Home', 'Science & Nature', 'Gaming & Entertainment'
];

const PersonalizationModal = ({ isOpen, onClose, onUpdate }) => {
  const { user, updateUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const [personalization, setPersonalization] = useState({
    skillLevel: 'beginner',
    learningGoal: 'career_upskill',
    learningStyle: 'hands_on_projects',
    weeklyStudyTime: '4_7_hours',
    projectDomain: 'general',
    targetOutcome: 'portfolio_project',
    interests: ['Tech & Gadgets', 'Business & Finance']
  });

  useEffect(() => {
    if (isOpen && user?.token) {
      fetchPersonalization();
    }
  }, [isOpen, user]);

  const fetchPersonalization = async () => {
    try {
      const response = await fetch(`${API_URL}/api/users/onboarding-status`, {
        headers: {
          'Authorization': `Bearer ${user?.token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.personalization) {
          setPersonalization((prev) => ({
            ...prev,
            ...data.personalization
          }));
        }
      }
    } catch (error) {
      console.error('Error fetching personalization profile:', error);
    }
  };

  const updateField = (field, value) => {
    setPersonalization((prev) => ({ ...prev, [field]: value }));
  };

  const toggleInterest = (interest) => {
    setPersonalization((prev) => {
      const exists = prev.interests.includes(interest);
      return {
        ...prev,
        interests: exists 
          ? prev.interests.filter((i) => i !== interest)
          : [...prev.interests, interest]
      };
    });
  };

  const handleSkip = async () => {
    try {
      await fetch(`${API_URL}/api/users/onboarding/skip`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (updateUser) {
        updateUser({ onboarding: { completed: false, skipped: true } });
      }
    } catch (error) {
      console.error('Error skipping onboarding:', error);
    }
    onClose();
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      // 1. Save onboarding personalization profile
      const response = await fetch(`${API_URL}/api/users/onboarding`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.token}`
        },
        body: JSON.stringify({
          profileType: personalization.learningGoal === 'academic_exam' ? 'job_prep' : 'self_learner',
          personalization
        })
      });

      // 2. Also sync to learning profile for dashboard pace & style
      const computedStyle = personalization.learningStyle === 'visual_diagrams' ? 'visual' : 'kinesthetic';
      const computedPace = personalization.weeklyStudyTime === '1_3_hours' ? 'slow' : personalization.weeklyStudyTime === '15_plus_hours' ? 'fast' : 'medium';

      await fetch(`${API_URL}/api/users/learning-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.token}`
        },
        body: JSON.stringify({
          difficulty: personalization.skillLevel,
          style: computedStyle,
          pace: computedPace
        })
      });

      if (response.ok) {
        toast.success('Learning profile updated successfully!');
        if (updateUser) {
          updateUser({
            onboarding: { completed: true, skipped: false },
            learningProfile: {
              difficulty: personalization.skillLevel,
              style: computedStyle,
              pace: computedPace
            }
          });
        }
        if (onUpdate) onUpdate(personalization);
        onClose();
      } else {
        toast.error('Failed to save learning preferences');
      }
    } catch (error) {
      toast.error('Failed to update learning preferences');
      console.error('Error updating profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl text-gray-900 dark:text-gray-100 custom-scrollbar"
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-dark-700 mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-indigo-600 dark:bg-indigo-600 rounded-2xl text-white shadow-md">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Personalize Your Learning</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">Options used by AI to generate customized course roadmaps</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-6">
            {/* 1. Skill Level */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2.5 flex items-center gap-2">
                <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Current Knowledge Level
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SKILL_LEVELS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateField('skillLevel', option.value)}
                    className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer ${
                      personalization.skillLevel === option.value
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-900 ring-2 ring-indigo-500/30 dark:bg-indigo-950/40 dark:border-indigo-500 dark:text-indigo-200'
                        : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-dark-500'
                    }`}
                  >
                    <div className="font-semibold text-xs">{option.title}</div>
                    <div className="text-[11px] opacity-75 mt-1 leading-tight">{option.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Primary Learning Goal */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2.5 flex items-center gap-2">
                <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" /> Primary Learning Goal
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {LEARNING_GOALS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateField('learningGoal', option.value)}
                    className={`p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                      personalization.learningGoal === option.value
                        ? 'bg-purple-50 border-purple-600 text-purple-900 ring-2 ring-purple-500/30 dark:bg-purple-950/40 dark:border-purple-500 dark:text-purple-200'
                        : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-dark-500'
                    }`}
                  >
                    <div className="font-semibold text-xs">{option.title}</div>
                    <div className="text-[11px] opacity-75 mt-0.5">{option.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Learning Style */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2.5 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Preferred Learning Style
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {LEARNING_STYLES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateField('learningStyle', option.value)}
                    className={`p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                      personalization.learningStyle === option.value
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900 ring-2 ring-emerald-500/30 dark:bg-emerald-950/40 dark:border-emerald-500 dark:text-emerald-200'
                        : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-dark-500'
                    }`}
                  >
                    <div className="font-semibold text-xs">{option.title}</div>
                    <div className="text-[11px] opacity-75 mt-0.5">{option.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Weekly Time Budget */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2.5 flex items-center gap-2">
                <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> Weekly Available Study Time
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WEEKLY_TIMES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateField('weeklyStudyTime', option.value)}
                    className={`p-2.5 rounded-xl text-center border transition-all cursor-pointer ${
                      personalization.weeklyStudyTime === option.value
                        ? 'bg-cyan-50 border-cyan-600 text-cyan-900 ring-2 ring-cyan-500/30 dark:bg-cyan-950/40 dark:border-cyan-500 dark:text-cyan-200'
                        : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-dark-500'
                    }`}
                  >
                    <div className="font-bold text-xs">{option.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{option.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 5. Primary Learning Domain */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2.5 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Primary Learning Field / Domain
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LEARNING_DOMAINS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateField('projectDomain', option.value)}
                    className={`p-2.5 rounded-xl text-center text-xs font-medium border transition-all cursor-pointer ${
                      personalization.projectDomain === option.value
                        ? 'bg-amber-50 border-amber-600 text-amber-900 ring-2 ring-amber-500/30 dark:bg-amber-950/40 dark:border-amber-500 dark:text-amber-200'
                        : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-dark-500'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 6. Target Outcome */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-2.5 flex items-center gap-2">
                <Target className="w-4 h-4 text-rose-600 dark:text-rose-400" /> Target Course Outcome Format
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TARGET_OUTCOMES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateField('targetOutcome', option.value)}
                    className={`p-2.5 rounded-xl text-left text-xs font-medium border transition-all cursor-pointer ${
                      personalization.targetOutcome === option.value
                        ? 'bg-rose-50 border-rose-600 text-rose-900 ring-2 ring-rose-500/30 dark:bg-rose-950/40 dark:border-rose-500 dark:text-rose-200'
                        : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-dark-500'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 7. Scenario Contexts */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1 flex items-center gap-2">
                <Compass className="w-4 h-4 text-violet-600 dark:text-violet-400" /> Example Scenario Contexts
              </label>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2.5">AI draws real-world analogies and case studies from these domains in lessons.</p>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((interest) => {
                  const active = personalization.interests.includes(interest);
                  return (
                    <button
                      key={interest}
                      type="button"
                      onClick={() => toggleInterest(interest)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                          : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-dark-500'
                      }`}
                    >
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                      {interest}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex justify-between items-center mt-8 pt-4 border-t border-gray-200 dark:border-dark-700">
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer"
            >
              Skip for now
            </button>
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isLoading}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? 'Saving...' : 'Save Preferences'} <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default PersonalizationModal;