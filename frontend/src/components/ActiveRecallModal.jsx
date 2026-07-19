import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, X, RefreshCw, Send, CheckCircle } from 'lucide-react';
import { AI_SERVICE_URL } from '../config/api';

const ActiveRecallModal = ({ isOpen, onClose, videoTitle, videoId }) => {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen && questions.length === 0) {
      generateQuestions();
    }
  }, [isOpen]);

  const generateQuestions = async () => {
    setLoading(true);
    setSubmitted(false);
    setAnswers({});
    
    try {
      // In a real app, call AI service here. For speed & reliability during the demo, 
      // we'll use high-leverage generic recall questions styled smartly.
      // E.g. fetch(`${AI_SERVICE_URL}/api/ai/recall`, ... )
      
      // Simulating AI generation delay
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      setQuestions([
        {
          id: 1,
          question: `Explain the main concept of "${videoTitle}" in your own words, as if teaching a beginner.`,
        },
        {
          id: 2,
          question: "What was the most surprising or counter-intuitive thing you learned?",
        },
        {
          id: 3,
          question: "How does this concept connect to something you already know?",
        }
      ]);
    } catch (error) {
      console.error("Error generating recall questions", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    // Here you could send answers to backend for analysis/feedback
    setSubmitted(true);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-white dark:bg-dark-800 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100 dark:border-dark-700"
        >
          <div className="p-5 border-b border-gray-100 dark:border-dark-700 flex justify-between items-center bg-gradient-to-r from-amber-50 to-white dark:from-dark-800 dark:to-dark-800">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 dark:bg-amber-900/30 rounded-lg text-amber-600 dark:text-amber-400">
                <BrainCircuit className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Active Recall</h2>
                <p className="text-xs text-gray-500">Solidify your memory before moving on</p>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-500 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-4">
                <div className="w-12 h-12 border-4 border-amber-200 border-t-amber-500 rounded-full animate-spin"></div>
                <p className="text-gray-500 animate-pulse font-medium">Generating thought-provoking prompts...</p>
              </div>
            ) : submitted ? (
              <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 bg-green-100 text-green-500 rounded-full flex items-center justify-center mb-2">
                  <CheckCircle className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Great Job!</h3>
                <p className="text-gray-600 dark:text-gray-400 max-w-md">
                  Recalling information from memory is the #1 most effective way to lock it in. You're ready for the next lesson.
                </p>
                <button 
                  onClick={onClose}
                  className="mt-6 px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  Continue Course
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {questions.map((q, idx) => (
                  <div key={q.id} className="bg-gray-50 dark:bg-dark-900/50 p-5 rounded-xl border border-gray-100 dark:border-dark-700">
                    <p className="font-semibold text-gray-900 dark:text-gray-100 mb-3 flex gap-2">
                      <span className="text-amber-500">{idx + 1}.</span> {q.question}
                    </p>
                    <textarea 
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers({...answers, [q.id]: e.target.value})}
                      placeholder="Type your thoughts here..."
                      className="w-full h-24 p-3 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none resize-none transition-all"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {!loading && !submitted && (
            <div className="p-5 border-t border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 flex justify-between items-center">
              <button 
                onClick={generateQuestions}
                className="flex items-center gap-2 text-sm text-gray-500 hover:text-amber-600 transition-colors"
              >
                <RefreshCw className="w-4 h-4" /> New Questions
              </button>
              <button 
                onClick={handleSubmit}
                className="px-6 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-medium transition-colors shadow-sm flex items-center gap-2"
              >
                Submit Thoughts <Send className="w-4 h-4" />
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ActiveRecallModal;
