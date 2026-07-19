import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, RotateCcw, Settings, X, Coffee, Brain, Target, Flame, CheckCircle2 } from 'lucide-react';
import SessionGoalsModal from './SessionGoalsModal';
import toast from 'react-hot-toast';

const PomodoroTimer = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showGoalsModal, setShowGoalsModal] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25 * 60); // 25 mins default
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState('work'); // 'work' or 'break'
  
  // Video Goal tracking
  const [goalType, setGoalType] = useState('time'); // 'time' or 'videos'
  const [videoGoalTotal, setVideoGoalTotal] = useState(0);
  const [videoGoalCompleted, setVideoGoalCompleted] = useState(0);

  // Settings
  const [workDuration, setWorkDuration] = useState(25);
  const [breakDuration, setBreakDuration] = useState(5);
  
  // Stats
  const [streaks, setStreaks] = useState(0);

  const timerRef = useRef(null);

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsRunning(false);
            if (mode === 'work') {
              setStreaks(s => s + 1);
              window.dispatchEvent(new CustomEvent('pomodoro-zero')); // pause video globally
              toast.success('Focus session completed! Take a break.');
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isRunning, mode]);

  // Global event listener to start focus sessions from CourseView or other components
  useEffect(() => {
    const handleGlobalFocusStart = (e) => {
      const data = e.detail || {};
      if (data.type === 'videos') {
        const videoCount = data.videos?.length || 1;
        const estimatedMins = data.estimatedTime || (videoCount * 15);
        setGoalType('videos');
        setVideoGoalTotal(videoCount);
        setVideoGoalCompleted(0);
        setWorkDuration(estimatedMins);
        setTimeLeft(estimatedMins * 60);
        setMode('work');
        setIsRunning(true);
        toast.success(`Focus Mode: Goal set to complete ${videoCount} video lesson(s)!`);
      } else {
        const mins = data.timeGoal || data.durationMins || 25;
        setGoalType('time');
        setWorkDuration(mins);
        setTimeLeft(mins * 60);
        setMode('work');
        setIsRunning(true);
        toast.success(`Focus Mode active: ${mins} minute session started.`);
      }
    };

    const handleVideoCompleted = () => {
      setVideoGoalCompleted(prev => {
        const next = prev + 1;
        if (goalType === 'videos' && videoGoalTotal > 0 && next >= videoGoalTotal) {
          toast.success('Awesome! Video session goal reached!');
        }
        return next;
      });
    };

    window.addEventListener('start-focus-session', handleGlobalFocusStart);
    window.addEventListener('video-completed', handleVideoCompleted);
    return () => {
      window.removeEventListener('start-focus-session', handleGlobalFocusStart);
      window.removeEventListener('video-completed', handleVideoCompleted);
    };
  }, [goalType, videoGoalTotal]);

  const toggleTimer = () => setIsRunning(!isRunning);

  const resetTimer = () => {
    setIsRunning(false);
    setTimeLeft(mode === 'work' ? workDuration * 60 : breakDuration * 60);
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setIsRunning(false);
    setTimeLeft(newMode === 'work' ? workDuration * 60 : breakDuration * 60);
  };

  const saveSettings = () => {
    setIsSettingsOpen(false);
    resetTimer();
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleStartSession = (goalData) => {
    if (goalData.type === 'videos') {
      const videoCount = goalData.videos?.length || 1;
      const estimatedMins = goalData.estimatedTime || (videoCount * 15);
      setGoalType('videos');
      setVideoGoalTotal(videoCount);
      setVideoGoalCompleted(0);
      setWorkDuration(estimatedMins);
      setTimeLeft(estimatedMins * 60);
      setMode('work');
      setIsRunning(true);
      toast.success(`Focus Mode: Goal set to complete ${videoCount} video lesson(s)!`);
    } else {
      const timeGoal = goalData.timeGoal || workDuration;
      setGoalType('time');
      setWorkDuration(timeGoal);
      setTimeLeft(timeGoal * 60);
      setMode('work');
      setIsRunning(true);
      toast.success(`Focus Mode set: ${timeGoal} min timebox`);
    }
    setShowGoalsModal(false);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <motion.button 
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-2 border font-medium text-sm ${
          isRunning 
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 shadow-sm' 
            : 'bg-gray-100 dark:bg-dark-800 hover:bg-gray-200 dark:hover:bg-dark-700 border-transparent dark:border-dark-700 text-gray-700 dark:text-gray-200'
        }`}
        title="Focus Mode"
      >
        <Brain className={`w-4 h-4 ${isRunning ? 'text-emerald-500 animate-pulse' : 'text-indigo-600 dark:text-indigo-400'}`} />
        <span className={`font-mono font-semibold tracking-wider text-xs ${isRunning ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}`}>
          {goalType === 'videos' && videoGoalTotal > 0 ? `${videoGoalCompleted}/${videoGoalTotal} Videos (${formatTime(timeLeft)})` : formatTime(timeLeft)}
        </span>
        {isRunning && (
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
        )}
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            className="absolute top-full right-0 mt-3 z-50 w-72 bg-white/95 dark:bg-dark-800/95 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-dark-700 shadow-xl overflow-hidden text-gray-900 dark:text-gray-100 font-sans"
          >
            {/* Header */}
            <div className="flex justify-between items-center p-3 border-b border-gray-100 dark:border-dark-700">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span className="text-sm font-bold">Focus Mode</span>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setShowGoalsModal(true)} 
                  className="text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors" 
                  title="Session Goals & Timebox"
                >
                  <Target className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setIsSettingsOpen(!isSettingsOpen)} 
                  className="text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors" 
                  title="Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setIsOpen(false)} 
                  className="text-gray-400 hover:text-red-500 transition-colors" 
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <AnimatePresence>
              {isSettingsOpen ? (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="p-4 bg-gray-50 dark:bg-dark-900/50"
                >
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Work Duration (min)</label>
                      <input 
                        type="number" 
                        value={workDuration}
                        onChange={(e) => setWorkDuration(Number(e.target.value))}
                        className="w-full bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded px-2 py-1 text-sm focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Break Duration (min)</label>
                      <input 
                        type="number" 
                        value={breakDuration}
                        onChange={(e) => setBreakDuration(Number(e.target.value))}
                        className="w-full bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded px-2 py-1 text-sm focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <button 
                      onClick={saveSettings}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-1.5 rounded-lg text-sm transition-colors font-medium"
                    >
                      Save Settings
                    </button>
                  </div>
                </motion.div>
              ) : (
                <div className="p-5 flex flex-col items-center">
                  {/* Goal Mode Badge */}
                  {goalType === 'videos' && videoGoalTotal > 0 && (
                    <div className="mb-3 px-3 py-1 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Goal: {videoGoalCompleted}/{videoGoalTotal} Videos Completed</span>
                    </div>
                  )}

                  {/* Mode Switcher */}
                  <div className="flex bg-gray-100 dark:bg-dark-900 rounded-full p-1 mb-4">
                    <button 
                      onClick={() => switchMode('work')}
                      className={`px-4 py-1 text-xs rounded-full transition-all ${mode === 'work' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}
                    >
                      Work
                    </button>
                    <button 
                      onClick={() => switchMode('break')}
                      className={`px-4 py-1 text-xs rounded-full transition-all flex items-center gap-1 ${mode === 'break' ? 'bg-emerald-500 text-white shadow-md' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}
                    >
                      <Coffee className="w-3 h-3" /> Break
                    </button>
                  </div>

                  {/* Timer Display */}
                  <div className={`text-5xl font-bold font-mono tracking-tighter mb-4 ${timeLeft === 0 ? 'text-red-500 animate-pulse' : 'text-gray-900 dark:text-white'}`}>
                    {formatTime(timeLeft)}
                  </div>

                  {/* Controls */}
                  <div className="flex gap-4">
                    <button 
                      onClick={toggleTimer}
                      className={`w-12 h-12 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${isRunning ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400'}`}
                    >
                      {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                    </button>
                    <button 
                      onClick={resetTimer}
                      className="w-12 h-12 rounded-full flex items-center justify-center bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-dark-700 dark:text-gray-300 dark:hover:bg-dark-600 transition-transform hover:scale-105"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Streaks */}
                  <div className="mt-4 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-orange-500" />
                    <span>Session Streak:</span> <span className="text-orange-500 font-bold">{streaks}</span>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <SessionGoalsModal 
        isOpen={showGoalsModal}
        onClose={() => setShowGoalsModal(false)}
        course={null}
        onStartSession={handleStartSession}
      />
    </div>
  );
};

export default PomodoroTimer;
