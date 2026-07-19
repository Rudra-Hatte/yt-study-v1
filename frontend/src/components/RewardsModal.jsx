import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Flame, ClipboardList, Rocket, Moon, Zap, X } from 'lucide-react';

const RewardsModal = ({ isOpen, onClose }) => {
  const rewards = [
    { id: 1, name: '1-Day Streak Starter', progress: 1, total: 1, Icon: Flame, category: 'Streak', xp: '+100 XP', description: 'Log in and begin your learning journey!' },
    { id: 2, name: 'Quiz Master', progress: 3, total: 5, Icon: ClipboardList, category: 'Quizzes', xp: '+250 XP', description: 'Score over 80% on 5 video quizzes.' },
    { id: 3, name: 'Course Pioneer', progress: 1, total: 3, Icon: Rocket, category: 'Courses', xp: '+500 XP', description: 'Complete 3 AI personalized courses.' },
    { id: 4, name: 'Night Owl Learner', progress: 4, total: 5, Icon: Moon, category: 'Dedication', xp: '+150 XP', description: 'Complete 5 study sessions after 8 PM.' },
    { id: 5, name: 'Fast Track Scholar', progress: 2, total: 2, Icon: Zap, category: 'Speed', xp: '+300 XP', description: 'Finish 2 topics in a single study sprint.' }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            className="bg-white dark:bg-dark-800 rounded-2xl shadow-2xl max-w-2xl w-full p-6 border border-gray-100 dark:border-dark-700 relative overflow-hidden"
          >
            {/* Header */}
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-100 dark:border-dark-700">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-amber-100 dark:bg-amber-900/40 rounded-xl text-amber-600 dark:text-amber-400">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Achievements and Rewards</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Unlock badges, gain XP, and celebrate your progress.</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-full hover:bg-gray-100 dark:hover:bg-dark-700 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Achievements Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[60vh] overflow-y-auto pr-1">
              {rewards.map((reward) => {
                const isCompleted = reward.progress >= reward.total;
                const IconComponent = reward.Icon;
                return (
                  <motion.div
                    key={reward.id}
                    whileHover={{ scale: 1.02 }}
                    className={`p-4 rounded-xl border transition-all ${
                      isCompleted
                        ? 'bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-950/20 dark:to-purple-950/20 border-indigo-200 dark:border-indigo-800'
                        : 'bg-gray-50 dark:bg-dark-700/50 border-gray-200 dark:border-dark-700'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <div className="p-2.5 bg-white dark:bg-dark-800 rounded-xl shadow-sm border border-gray-100 dark:border-dark-700 text-indigo-600 dark:text-indigo-400">
                        <IconComponent className="w-6 h-6" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-base">{reward.name}</h3>
                          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-900/50 px-2 py-0.5 rounded-full">
                            {reward.xp}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">{reward.description}</p>
                        
                        <div className="mt-3">
                          <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400 mb-1 font-medium">
                            <span>Progress</span>
                            <span>{reward.progress}/{reward.total}</span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-dark-600 rounded-full h-2 overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${(reward.progress / reward.total) * 100}%` }}
                              transition={{ duration: 0.8, ease: 'easeOut' }}
                              className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default RewardsModal;