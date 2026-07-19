import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Target, TrendingUp, Calendar, CheckCircle2, Plus, Trash2, PlusCircle, MinusCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const DEFAULT_GOALS = [
  { id: 1, title: 'Complete 5 courses', progress: 4, target: 5 },
  { id: 2, title: 'Study 20 hours', progress: 16, target: 20 },
  { id: 3, title: 'Take 30 quizzes', progress: 24, target: 30 },
  { id: 4, title: 'Maintain 7-day streak', progress: 7, target: 7 },
  { id: 5, title: 'Finish 10 lessons', progress: 6, target: 10 }
];

const MonthlyGoalsModal = ({ isOpen, onClose }) => {
  const [goals, setGoals] = useState(() => {
    try {
      const saved = localStorage.getItem('yt_study_monthly_goals');
      return saved ? JSON.parse(saved) : DEFAULT_GOALS;
    } catch (e) {
      return DEFAULT_GOALS;
    }
  });

  const [newGoal, setNewGoal] = useState({ title: '', target: '' });
  const [showAddForm, setShowAddForm] = useState(false);

  const currentMonth = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

  const saveGoals = (updatedGoals) => {
    setGoals(updatedGoals);
    try {
      localStorage.setItem('yt_study_monthly_goals', JSON.stringify(updatedGoals));
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('monthly-goals-updated', { detail: updatedGoals }));
  };

  const calculateProgress = (current, target) => {
    if (!target || target <= 0) return 0;
    return Math.min((current / target) * 100, 100);
  };

  const handleAddGoal = () => {
    if (!newGoal.title || !newGoal.target) {
      toast.error('Please fill in all fields');
      return;
    }

    const goal = {
      id: Date.now(),
      title: newGoal.title,
      progress: 0,
      target: Math.max(1, parseInt(newGoal.target, 10))
    };

    const updated = [...goals, goal];
    saveGoals(updated);
    setNewGoal({ title: '', target: '' });
    setShowAddForm(false);
    toast.success('Goal added successfully!');
  };

  const handleDeleteGoal = (id) => {
    const updated = goals.filter(g => g.id !== id);
    saveGoals(updated);
    toast.success('Goal removed');
  };

  const handleUpdateProgress = (id, delta) => {
    const updated = goals.map(g => {
      if (g.id === id) {
        const nextProgress = Math.max(0, Math.min(g.target, g.progress + delta));
        return { ...g, progress: nextProgress };
      }
      return g;
    });
    saveGoals(updated);
  };

  const totalProgress = goals.length > 0
    ? goals.reduce((sum, goal) => sum + calculateProgress(goal.progress, goal.target), 0) / goals.length
    : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm">
          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="bg-white dark:bg-dark-800 rounded-xl sm:rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-gray-100 dark:border-dark-700"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4 sm:p-6 flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 sm:gap-3">
                  <Target className="w-6 h-6 sm:w-8 sm:h-8" />
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold">Monthly Goals</h2>
                    <p className="text-purple-100 text-xs sm:text-sm">{currentMonth}</p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-white/20 rounded-full transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Overall Progress */}
              <div className="mt-4 bg-white/10 rounded-lg p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-purple-100">Overall Goal Completion</span>
                  <span className="text-base font-extrabold">{Math.round(totalProgress)}%</span>
                </div>
                <div className="w-full bg-white/20 rounded-full h-3 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${totalProgress}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="bg-white h-3 rounded-full"
                  />
                </div>
              </div>
            </div>

            {/* Goals List Content */}
            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
              <div className="space-y-3">
                {goals.map((goal, index) => {
                  const progressPct = calculateProgress(goal.progress, goal.target);
                  const isCompleted = goal.progress >= goal.target;

                  return (
                    <motion.div
                      key={goal.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-4 rounded-xl border transition-all ${
                        isCompleted
                          ? 'bg-purple-50/50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800'
                          : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className={`w-5 h-5 ${isCompleted ? 'text-purple-600 dark:text-purple-400' : 'text-gray-400'}`} />
                          <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm sm:text-base">{goal.title}</h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleUpdateProgress(goal.id, -1)}
                            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1"
                            title="Decrease Progress"
                          >
                            <MinusCircle className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-bold text-purple-600 dark:text-purple-400 bg-purple-100 dark:bg-purple-900/50 px-2.5 py-1 rounded-full">
                            {goal.progress} / {goal.target}
                          </span>
                          <button
                            onClick={() => handleUpdateProgress(goal.id, 1)}
                            className="text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors p-1"
                            title="Increase Progress"
                          >
                            <PlusCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteGoal(goal.id)}
                            className="text-gray-400 hover:text-red-500 transition-colors p-1 ml-1"
                            title="Remove Goal"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Goal Progress Bar */}
                      <div className="w-full bg-gray-200 dark:bg-dark-600 rounded-full h-2 overflow-hidden mt-2">
                        <div
                          className="bg-gradient-to-r from-purple-500 to-pink-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Add New Goal Form */}
              {showAddForm ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="bg-gray-50 dark:bg-dark-700/50 p-4 rounded-xl border border-purple-200 dark:border-purple-900/50 space-y-3"
                >
                  <h4 className="font-bold text-gray-900 dark:text-white text-sm">Add New Goal</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="Goal title (e.g., Complete 3 Quizzes)"
                      value={newGoal.title}
                      onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                      className="sm:col-span-2 px-3 py-2 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg text-sm focus:outline-none focus:border-purple-500"
                    />
                    <input
                      type="number"
                      placeholder="Target number"
                      value={newGoal.target}
                      onChange={(e) => setNewGoal({ ...newGoal, target: e.target.value })}
                      className="px-3 py-2 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg text-sm focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setShowAddForm(false)}
                      className="px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:text-gray-900"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddGoal}
                      className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow-sm"
                    >
                      Save Goal
                    </button>
                  </div>
                </motion.div>
              ) : (
                <button
                  onClick={() => setShowAddForm(true)}
                  className="w-full py-3 border-2 border-dashed border-purple-200 dark:border-purple-900/50 rounded-xl text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/20 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="w-5 h-5" />
                  <span className="font-semibold text-sm">Add New Monthly Goal</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default MonthlyGoalsModal;
