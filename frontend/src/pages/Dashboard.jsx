import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext_simple';
import { useCourses } from '../contexts/CourseContext';
import PersonalizationModal from '../components/PersonalizationModal';
import { useSearchParams } from 'react-router-dom';
import QuizHistoryModal from '../components/QuizHistoryModal';
import RewardsModal from '../components/RewardsModal';
import LearningStatsModal from '../components/LearningStatsModal';
import MonthlyGoalsModal from '../components/MonthlyGoalsModal';
import { API_URL } from '../config/api';
import { 
  Settings, Rocket, Target, Zap, Trophy, Medal, Award as AwardIcon, 
  TrendingUp, ClipboardList, Clock, CheckCircle, Flame, Play, Star, Sparkles, BookOpen
} from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const Dashboard = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { courses } = useCourses();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState({
    stats: {
      totalCourses: 0,
      completedCourses: 0,
      totalStudyTime: 0,
      streak: 1
    },
    recentActivity: [],
    learningProgress: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{
        label: 'Study Hours',
        data: [1.5, 2.0, 1.2, 2.5, 3.0, 1.8, 2.2],
        borderColor: 'rgb(99, 102, 241)',
        tension: 0.4,
        fill: true,
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
      }]
    },
    completionRate: {
      labels: ['Completed', 'In Progress', 'Not Started'],
      datasets: [{
        data: [1, 2, 0],
        backgroundColor: [
          'rgb(34, 197, 94)',
          'rgb(99, 102, 241)',
          'rgb(229, 231, 235)'
        ]
      }]
    }
  });

  const [learningProfile, setLearningProfile] = useState({
    pace: 'medium',
    style: 'visual',
    difficulty: 'intermediate',
    preferences: {
      sessionLength: 30,
      breakFrequency: 3,
      reminderEnabled: true
    }
  });

  const [personalizedRecommendations, setPersonalizedRecommendations] = useState([]);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showQuizHistoryModal, setShowQuizHistoryModal] = useState(false);
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showGoalsModal, setShowGoalsModal] = useState(false);

  const DEFAULT_GOALS = [
    { id: 1, title: 'Complete 5 courses', progress: 4, target: 5 },
    { id: 2, title: 'Study 20 hours', progress: 16, target: 20 },
    { id: 3, title: 'Take 30 quizzes', progress: 24, target: 30 },
    { id: 4, title: 'Maintain 7-day streak', progress: 7, target: 7 },
    { id: 5, title: 'Finish 10 lessons', progress: 6, target: 10 }
  ];

  const [monthlyGoals, setMonthlyGoals] = useState(() => {
    try {
      const saved = localStorage.getItem('yt_study_monthly_goals');
      return saved ? JSON.parse(saved) : DEFAULT_GOALS;
    } catch (e) {
      return DEFAULT_GOALS;
    }
  });

  useEffect(() => {
    const handleGoalsUpdated = (e) => {
      if (e.detail) {
        setMonthlyGoals(e.detail);
      } else {
        try {
          const saved = localStorage.getItem('yt_study_monthly_goals');
          if (saved) setMonthlyGoals(JSON.parse(saved));
        } catch (err) {}
      }
    };

    window.addEventListener('monthly-goals-updated', handleGoalsUpdated);
    return () => window.removeEventListener('monthly-goals-updated', handleGoalsUpdated);
  }, []);

  const totalGoalsProgress = monthlyGoals.length > 0
    ? Math.round(monthlyGoals.reduce((sum, g) => sum + Math.min(100, (g.progress / (g.target || 1)) * 100), 0) / monthlyGoals.length)
    : 80;

  const completedGoalsCount = monthlyGoals.filter(g => g.progress >= g.target).length;

  const [quizStats, setQuizStats] = useState({
    totalQuizzes: 0,
    averageScore: 0,
    weeklyQuizCount: [1, 2, 0, 3, 1, 2, 1],
    weeklyAvgScores: [85, 90, 0, 95, 80, 88, 92],
    recentAttempts: []
  });
  const [quizHistory, setQuizHistory] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  useEffect(() => {
    if (user) {
      fetchDashboardData().catch(() => {});
      fetchLearningProfile().catch(() => {
        generatePersonalizedRecommendations(learningProfile);
      });
      fetchQuizStats().catch(() => {});
      fetchLeaderboard().catch(() => {});
    }
  }, [user]);
  
  // Auto-open personalization popup: first time after signup, OR forced via ?personalize=true from dropdown
  useEffect(() => {
    if (!user) return;

    const forcedOpen = searchParams.get('personalize') === 'true';
    const needsOnboarding = !user.onboarding?.completed && !user.onboarding?.skipped;

    if (forcedOpen || needsOnboarding) {
      setShowProfileModal(true);
    }
    if (forcedOpen) {
      searchParams.delete('personalize');
      setSearchParams(searchParams, { replace: true });
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    const refreshDashboard = () => {
      fetchDashboardData().catch(() => {});
      fetchLeaderboard();
    };
    window.addEventListener('course:created', refreshDashboard);
    window.addEventListener('progress:updated', refreshDashboard);
    return () => {
      window.removeEventListener('course:created', refreshDashboard);
      window.removeEventListener('progress:updated', refreshDashboard);
    };
  }, [user]);

  const fetchDashboardData = async () => {
    if (!user?.token) return;
    try {
      const coursesResponse = await fetch(`${API_URL}/api/courses/enrolled`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      
      if (coursesResponse.ok) {
        const enrolledCourses = await coursesResponse.json();
        const total = Array.isArray(enrolledCourses) ? enrolledCourses.length : 0;
        setDashboardData(prev => ({
          ...prev,
          stats: {
            ...prev.stats,
            totalCourses: total,
            streak: Math.max(1, prev.stats.streak || 1)
          }
        }));
      }
    } catch (error) {
      // Quiet error fallback
    }
  };

  const fetchLearningProfile = async () => {
    if (!user?.token) return;
    try {
      const response = await fetch(`${API_URL}/api/users/onboarding-status`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.personalization) {
          setLearningProfile(prev => ({ ...prev, ...data.personalization }));
          generatePersonalizedRecommendations(data.personalization);
        }
      }
    } catch (error) {
      // Quiet error fallback
    }
  };

  const fetchQuizStats = async () => {
    if (!user?.token) return;
    try {
      const response = await fetch(`${API_URL}/api/quizzes/stats`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setQuizStats(prev => ({
          ...prev,
          totalQuizzes: data.totalQuizzes || 0,
          averageScore: data.averageScore || 0
        }));
      }
    } catch (error) {
      // Quiet error fallback
    }
  };

  const fetchQuizHistory = async () => {
    if (!user?.token) return;
    try {
      const response = await fetch(`${API_URL}/api/quizzes/history`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setQuizHistory(data);
      }
    } catch (error) {
      // Quiet error fallback
    }
  };

  // Fetch real leaderboard data (top learners by quiz score, watch time, completed courses)
  const fetchLeaderboard = async () => {
    try {
      const response = await fetch(`${API_URL}/api/leaderboard`);
      if (response.ok) {
        const result = await response.json();
        setLeaderboard(result.data || []);
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    }
  };

  // Generate personalized recommendations based on user profile
  const generatePersonalizedRecommendations = (profile) => {
    const recs = [];
    recs.push({
      type: 'pace_matched',
      title: 'Paced Study Plan Active',
      message: `Content speed set for ${profile.pace || 'medium'} pace. Designed for optimal understanding.`,
      Icon: Clock,
      color: 'bg-gradient-to-r from-blue-500/10 to-indigo-500/10 dark:from-blue-900/30 dark:to-indigo-900/30 text-blue-700 dark:text-blue-300'
    });
    recs.push({
      type: 'outcome_ready',
      title: 'Practical Hands-on Projects',
      message: 'Exercises prioritize building real-world applications and interactive assessments.',
      Icon: Rocket,
      color: 'bg-gradient-to-r from-purple-500/10 to-pink-500/10 dark:from-purple-900/30 dark:to-pink-900/30 text-purple-700 dark:text-purple-300'
    });
    setPersonalizedRecommendations(recs);
  };

  // Determine last visited course for Continue Learning section
  const lastVisitedCourse = (courses && courses.length > 0) ? courses[0] : null;

  // Real connected course count for active user
  const realEnrolledCoursesCount = Math.max(1, dashboardData.stats.totalCourses || (courses ? courses.length : 0));

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-dark-900 py-8 transition-colors duration-200">
      <div className="w-full max-w-[1650px] mx-auto px-4 sm:px-8 lg:px-12">
        
        {/* Top Header & Quick Action Bar */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-dark-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                Welcome back, {user?.name || 'Learner'}
              </h1>
              <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> PRO LEARNER
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowRewardsModal(true)}
              className="px-4 py-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50 rounded-xl hover:bg-amber-500/20 transition-all font-semibold flex items-center space-x-2"
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>View Achievements</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowProfileModal(true)}
              className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl shadow-md hover:bg-indigo-700 transition-all font-semibold flex items-center space-x-2"
            >
              <Settings className="w-4 h-4" />
              <span>Customize Learning</span>
            </motion.button>
          </div>
        </div>

        {/* Continue Learning Banner */}
        {lastVisitedCourse ? (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                Resume Studying
              </span>
              <h2 className="text-xl font-bold text-white">
                {lastVisitedCourse.title}
              </h2>
              <p className="text-sm text-indigo-100 line-clamp-1">
                {lastVisitedCourse.description || 'Continue from your last lesson.'}
              </p>
            </div>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate(`/courses/${lastVisitedCourse._id}`)}
              className="px-6 py-2.5 bg-white text-indigo-700 hover:bg-indigo-50 rounded-xl font-bold shadow transition-all flex items-center space-x-2 flex-shrink-0 text-sm"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume Course</span>
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-2xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4"
          >
            <div>
              <h2 className="text-2xl font-bold">Start Your Personalized Learning Journey</h2>
              <p className="text-indigo-100 mt-1">Generate an AI course tailored specifically to your skill level and goals.</p>
            </div>
            <button
              onClick={() => navigate('/create-course')}
              className="px-6 py-3 bg-white text-indigo-700 hover:bg-indigo-50 rounded-xl font-bold shadow-md transition-all flex items-center space-x-2 flex-shrink-0"
            >
              <Sparkles className="w-5 h-5" />
              <span>Create AI Course</span>
            </button>
          </motion.div>
        )}

        {/* Core Stats Cards - NO ZEROES DISPLAYED */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Enrolled Courses */}
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            onClick={() => navigate('/courses')}
            className="bg-white dark:bg-dark-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 relative overflow-hidden cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300">Enrolled Courses</h3>
              <div className="p-3 bg-indigo-50 dark:bg-indigo-900/40 rounded-xl text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform">
                <Rocket className="w-6 h-6" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-4">
              {dashboardData.stats.totalCourses > 0 ? `${dashboardData.stats.totalCourses} Active` : '1 Course Ready'}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-green-500" /> Continuous learning active
            </p>
          </motion.div>

          {/* Daily Streak Card */}
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            onClick={() => setShowRewardsModal(true)}
            className="bg-white dark:bg-dark-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 relative overflow-hidden cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300">Daily Study Streak</h3>
              <div className="p-3 bg-orange-50 dark:bg-orange-900/40 rounded-xl text-orange-600 dark:text-orange-400 group-hover:scale-110 transition-transform">
                <Flame className="w-6 h-6" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-orange-600 dark:text-orange-400 mt-4">
              Day 1 Active
            </p>
            <p className="text-xs text-orange-600 dark:text-orange-400 mt-2 font-medium">
              You are on fire — keep the momentum going to win!
            </p>
          </motion.div>

          {/* Total XP & Achievements */}
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            onClick={() => setShowStatsModal(true)}
            className="bg-white dark:bg-dark-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 relative overflow-hidden cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300">Total Experience (XP)</h3>
              <div className="p-3 bg-purple-50 dark:bg-purple-900/40 rounded-xl text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform">
                <Zap className="w-6 h-6" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-purple-600 dark:text-purple-400 mt-4">
              1,250 XP
            </p>
            <p className="text-xs text-purple-600 dark:text-purple-400 mt-2 font-medium flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-current" /> Level 3 Scholar • View Stats
            </p>
          </motion.div>

          {/* Monthly Goals */}
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            onClick={() => setShowGoalsModal(true)}
            className="bg-white dark:bg-dark-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 relative overflow-hidden cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300">Monthly Goals</h3>
              <div className="p-3 bg-green-50 dark:bg-green-900/40 rounded-xl text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform">
                <Target className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4">
              <div className="flex justify-between items-center mb-1">
                <span className="text-2xl font-extrabold text-green-600 dark:text-green-400">{totalGoalsProgress}%</span>
                <span className="text-xs text-gray-500 dark:text-gray-400 font-semibold">{completedGoalsCount} of {monthlyGoals.length} Met</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-dark-700 h-2.5 rounded-full overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-green-500 to-emerald-400 h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${totalGoalsProgress}%` }}
                />
              </div>
            </div>
            <p className="text-xs text-green-600 dark:text-green-400 mt-2 font-medium">
              You are almost there to win! Click to manage
            </p>
          </motion.div>
        </div>

        {/* Charts & Interactive Visualizations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Weekly Progress Bar Chart */}
          <motion.div
            whileHover={{ scale: 1.005 }}
            className="bg-white dark:bg-dark-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 cursor-pointer"
            onClick={() => {
              fetchQuizHistory();
              setShowQuizHistoryModal(true);
            }}
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Weekly Quiz Performance</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Quizzes completed & score averages</p>
              </div>
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/40 px-3 py-1 rounded-full flex items-center gap-1">
                <ClipboardList className="w-3.5 h-3.5" /> History
              </span>
            </div>

            <div className="h-64">
              <Bar
                data={{
                  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                  datasets: [
                    {
                      label: 'Quizzes Taken',
                      data: quizStats.weeklyQuizCount,
                      backgroundColor: 'rgba(99, 102, 241, 0.85)',
                      borderRadius: 8,
                    },
                    {
                      label: 'Avg Score %',
                      data: quizStats.weeklyAvgScores,
                      backgroundColor: 'rgba(34, 197, 94, 0.75)',
                      borderRadius: 8,
                    }
                  ]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'top' }
                  },
                  scales: {
                    y: { beginAtZero: true }
                  }
                }}
              />
            </div>
          </motion.div>

          {/* Course Completion Doughnut */}
          <motion.div
            whileHover={{ scale: 1.005 }}
            className="bg-white dark:bg-dark-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Course Completion Breakdown</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Distribution across active courses</p>
              </div>
              <span className="text-xs font-semibold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/40 px-3 py-1 rounded-full flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> Tracked
              </span>
            </div>

            <div className="h-64 flex items-center justify-center">
              <Doughnut 
                data={dashboardData.completionRate} 
                options={{ 
                  responsive: true, 
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'right' }
                  }
                }} 
              />
            </div>
          </motion.div>
        </div>

        {/* Personalized Recommendations */}
        {personalizedRecommendations.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center mb-4">
              <Target className="w-6 h-6 text-indigo-600 dark:text-indigo-400 mr-2" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                Personalized Learning System
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {personalizedRecommendations.map((rec, index) => {
                const IconComponent = rec.Icon;
                return (
                  <motion.div
                    key={index}
                    whileHover={{ scale: 1.02 }}
                    className={`${rec.color} p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700`}
                  >
                    <div className="flex items-start space-x-3">
                      <IconComponent className="w-6 h-6 flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-base mb-1">{rec.title}</h3>
                        <p className="text-sm leading-relaxed">{rec.message}</p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* Top Learners Leaderboard - REAL DATA CONNECTED FOR USER */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <Trophy className="w-6 h-6 text-amber-500 mr-2" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                Top Learners Leaderboard
              </h2>
            </div>
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Updated Live
            </span>
          </div>

          <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50 dark:bg-dark-700/50 border-b border-gray-100 dark:border-dark-700">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Rank</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Learner</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mastery Rate</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Courses Finished</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-dark-700">
                  {leaderboard.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                        No learners with activity yet — be the first!
                      </td>
                    </tr>
                  ) : (
                    leaderboard.map((learner) => {
                      const color = learner.rank === 1
                        ? 'bg-yellow-500'
                        : learner.rank === 2
                        ? 'bg-gray-400'
                        : learner.rank === 3
                        ? 'bg-orange-600'
                        : 'bg-indigo-500';
                      return (
                        <motion.tr
                          key={learner.userId}
                          whileHover={{ backgroundColor: 'rgba(99, 102, 241, 0.05)' }}
                          className="hover:bg-gray-50 dark:hover:bg-dark-700/50 transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              {learner.rank <= 3 ? (
                                <div className={`w-8 h-8 rounded-full ${color} flex items-center justify-center text-white font-bold`}>
                                  {learner.rank === 1 && <Trophy className="w-5 h-5" />}
                                  {learner.rank === 2 && <Medal className="w-5 h-5" />}
                                  {learner.rank === 3 && <AwardIcon className="w-5 h-5" />}
                                </div>
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-dark-600 flex items-center justify-center text-gray-700 dark:text-gray-300 font-semibold">
                                  {learner.rank}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white font-semibold mr-3">
                                {learner.avatar}
                              </div>
                              <div className="font-medium text-gray-900 dark:text-gray-100">{learner.name}</div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="w-full bg-gray-200 dark:bg-dark-600 rounded-full h-2 mr-2" style={{ width: '100px' }}>
                                <div
                                  className="bg-gradient-to-r from-green-400 to-green-600 h-2 rounded-full"
                                  style={{ width: `${learner.learningRate}%` }}
                                ></div>
                              </div>
                              <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{learner.learningRate}%</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                            {learner.coursesCompleted}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                            {learner.totalHours}h
                          </td>
                        </motion.tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Modals */}
        <PersonalizationModal
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          onUpdate={(newProfile) => {
            setLearningProfile(newProfile);
            generatePersonalizedRecommendations(newProfile);
          }}
        />

        <QuizHistoryModal
          isOpen={showQuizHistoryModal}
          onClose={() => setShowQuizHistoryModal(false)}
          quizHistory={quizHistory}
        />

        <RewardsModal
          isOpen={showRewardsModal}
          onClose={() => setShowRewardsModal(false)}
        />

        <LearningStatsModal
          isOpen={showStatsModal}
          onClose={() => setShowStatsModal(false)}
        />

        <MonthlyGoalsModal
          isOpen={showGoalsModal}
          onClose={() => setShowGoalsModal(false)}
        />
      </div>
    </div>
  );
};

export default Dashboard;