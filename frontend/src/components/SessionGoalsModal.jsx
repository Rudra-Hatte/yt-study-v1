import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Clock, CheckCircle2, X, Brain, Flame, Sparkles } from 'lucide-react';

const SessionGoalsModal = ({ isOpen, onClose, course, onStartSession }) => {
  const [selectedVideos, setSelectedVideos] = useState([]);
  const [goalType, setGoalType] = useState(course && course.videos ? 'videos' : 'time'); // 'videos' or 'time'
  const [timeGoal, setTimeGoal] = useState(25);
  const [pomodoroMode, setPomodoroMode] = useState(25); // 25, 45, 60

  if (!isOpen) return null;

  // Helper to estimate total time
  const calculateEstimatedTime = () => {
    if (!course || !course.videos) return 0;
    let totalMinutes = 0;
    selectedVideos.forEach(vId => {
      const video = course.videos.find(v => v.youtubeId === vId);
      if (video && video.duration) {
        const durationStr = String(video.duration).toLowerCase();
        if (durationStr.includes('min') || durationStr.includes('m')) {
           const match = durationStr.match(/(\d+)/);
           if (match) {
             totalMinutes += parseInt(match[1], 10);
           }
        } else if (durationStr.includes(':')) {
          const parts = durationStr.split(':').map(Number);
          if (parts.length === 2) {
            totalMinutes += parts[0] + (parts[1] / 60);
          } else if (parts.length === 3) {
            totalMinutes += (parts[0] * 60) + parts[1] + (parts[2] / 60);
          }
        }
      }
    });
    return Math.ceil(totalMinutes) || (selectedVideos.length * 15);
  };

  const handleToggleVideo = (youtubeId) => {
    if (selectedVideos.includes(youtubeId)) {
      setSelectedVideos(selectedVideos.filter(id => id !== youtubeId));
    } else {
      setSelectedVideos([...selectedVideos, youtubeId]);
    }
  };

  const handleStart = () => {
    onStartSession({
      type: goalType,
      videos: selectedVideos,
      timeGoal: timeGoal,
      estimatedTime: goalType === 'videos' ? calculateEstimatedTime() : timeGoal
    });
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white dark:bg-dark-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-100 dark:border-dark-700"
        >
          {/* Header */}
          <div className="p-6 border-b border-gray-100 dark:border-dark-700 flex justify-between items-center bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/10 backdrop-blur-md rounded-xl text-white">
                <Brain className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Focus Mode & Session Target</h2>
                <p className="text-indigo-100 text-xs">Set your timebox & learning goal for this session</p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            <div>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Select your focus objective:
              </p>
              
              <div className={`grid ${course && course.videos ? 'grid-cols-2' : 'grid-cols-1'} gap-3 mb-6`}>
                {course && course.videos && (
                  <button
                    onClick={() => setGoalType('videos')}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      goalType === 'videos' 
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 shadow-sm' 
                        : 'border-gray-200 dark:border-dark-700 hover:border-indigo-300 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    <CheckCircle2 className={`w-5 h-5 mb-2 ${goalType === 'videos' ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400'}`} />
                    <div className="font-bold text-sm">Lesson Targets</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Select specific videos to finish</div>
                  </button>
                )}
                <button
                  onClick={() => setGoalType('time')}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    goalType === 'time' 
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 shadow-sm' 
                      : 'border-gray-200 dark:border-dark-700 hover:border-indigo-300 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  <Clock className={`w-5 h-5 mb-2 ${goalType === 'time' ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400'}`} />
                  <div className="font-bold text-sm">Pomodoro Timebox</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Study for timed Focus Mode</div>
                </button>
              </div>

              {goalType === 'videos' && course && course.videos ? (
                <div className="space-y-3">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm">Select Lessons to Complete:</h3>
                  <div className="max-h-48 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                    {course.videos.map((video, idx) => (
                      <div 
                        key={video.youtubeId || idx}
                        onClick={() => handleToggleVideo(video.youtubeId)}
                        className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer border transition-all ${
                          selectedVideos.includes(video.youtubeId) 
                            ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700' 
                            : 'bg-gray-50 dark:bg-dark-900 border-gray-100 dark:border-dark-700 hover:bg-gray-100 dark:hover:bg-dark-700/50'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${selectedVideos.includes(video.youtubeId) ? 'bg-indigo-600 border-indigo-600' : 'border-gray-300 dark:border-dark-600'}`}>
                          {selectedVideos.includes(video.youtubeId) && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{video.title}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{video.duration || '15 min'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {selectedVideos.length > 0 && (
                    <div className="bg-indigo-50 dark:bg-indigo-950/40 p-3 rounded-xl flex items-center gap-2 border border-indigo-200 dark:border-indigo-800">
                      <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <div className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                        Estimated Focus Time: <span className="text-indigo-600 dark:text-indigo-400 font-bold">{calculateEstimatedTime()} min</span> ({selectedVideos.length} lesson target)
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm">Pomodoro Duration Presets:</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { mins: 25, label: '25 min', desc: 'Standard Pomodoro' },
                      { mins: 45, label: '45 min', desc: 'Deep Focus' },
                      { mins: 60, label: '60 min', desc: 'Power Session' }
                    ].map((item) => (
                      <button
                        key={item.mins}
                        onClick={() => {
                          setTimeGoal(item.mins);
                          setPomodoroMode(item.mins);
                        }}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          timeGoal === item.mins
                            ? 'bg-indigo-600 text-white border-indigo-600 font-bold shadow-md'
                            : 'bg-gray-50 dark:bg-dark-900 border-gray-200 dark:border-dark-700 text-gray-700 dark:text-gray-300 hover:border-indigo-400'
                        }`}
                      >
                        <div className="text-base font-extrabold">{item.label}</div>
                        <div className={`text-[10px] ${timeGoal === item.mins ? 'text-indigo-100' : 'text-gray-500 dark:text-gray-400'}`}>{item.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2">
                    <div className="flex justify-between items-center text-xs text-gray-600 dark:text-gray-400 mb-2 font-medium">
                      <span>Custom Timebox Slider</span>
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">{timeGoal} min</span>
                    </div>
                    <input 
                      type="range" 
                      min="15" 
                      max="120" 
                      step="15" 
                      value={timeGoal}
                      onChange={(e) => setTimeGoal(Number(e.target.value))}
                      className="w-full h-2 bg-gray-200 dark:bg-dark-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 sm:p-6 border-t border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 flex items-center justify-between">
            <button 
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Skip
            </button>
            <button 
              onClick={handleStart}
              disabled={goalType === 'videos' && selectedVideos.length === 0}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-sm font-bold transition-all shadow-md flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Start Focus Session</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default SessionGoalsModal;
