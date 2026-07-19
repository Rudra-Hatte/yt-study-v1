import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import YouTube from 'react-youtube';
import { useCourse } from '../contexts/CourseContext';
import QuizModal from '../components/QuizModal';
import FlashcardModal from '../components/FlashcardModal';
import SummaryModal from '../components/SummaryModal';
import LoadingOverlay from '../components/LoadingOverlay';
import SessionGoalsModal from '../components/SessionGoalsModal';
import ActiveRecallModal from '../components/ActiveRecallModal';
import { AI_SERVICE_URL, API_URL } from '../config/api';
import toast from 'react-hot-toast';
import { Target } from 'lucide-react';

const CourseView = () => {
  const { courseId } = useParams();
  const { courses, updateVideoProgress } = useCourse();
  const [currentVideo, setCurrentVideo] = useState(0);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showQuiz, setShowQuiz] = useState(false);
  const [showFlashcards, setShowFlashcards] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingType, setGeneratingType] = useState(null);
  const [currentQuiz, setCurrentQuiz] = useState([]);
  const [currentFlashcards, setCurrentFlashcards] = useState([]);

  // Productivity states
  const [showSessionGoals, setShowSessionGoals] = useState(false);
  const [showActiveRecall, setShowActiveRecall] = useState(false);
  const [hasShownModal, setHasShownModal] = useState(false);

  // Auto-open Session Goals & Timebox popup when opening a course
  useEffect(() => {
    if (course && !hasShownModal) {
      setShowSessionGoals(true);
      setHasShownModal(true);
    }
  }, [course, hasShownModal]);

  const handleStartSession = (goalData) => {
    window.dispatchEvent(new CustomEvent('start-focus-session', { detail: goalData }));
    setShowSessionGoals(false);
  };
  
  const playerRef = useRef(null);

  useEffect(() => {
    const handleTimerZero = () => {
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      }
      toast('Timer finished! Take a break.');
    };

    window.addEventListener('pomodoro-zero', handleTimerZero);
    return () => window.removeEventListener('pomodoro-zero', handleTimerZero);
  }, []);

  const handleVideoEnd = () => {
    setShowActiveRecall(true);
    handleVideoComplete(currentVideo);
  };

  const getVideoTopic = (video, index) => {
    if (video?.coversTopic) return video.coversTopic;
    if (Array.isArray(course?.plannedTopics) && course.plannedTopics[index]) {
      return course.plannedTopics[index];
    }
    return null;
  };

  useEffect(() => {
    const fetchCourse = async () => {
      setLoading(true);
      
      // First try to find in local courses (context)
      let foundCourse = courses.find(c => 
        (c._id === courseId) || 
        (c.id === courseId) || 
        (c.id === parseInt(courseId)) ||
        (String(c._id) === String(courseId))
      );
      
      if (foundCourse) {
        setCourse(foundCourse);
        setLoading(false);
        return;
      }
      
      // If not found locally, try to fetch from API
      try {
        const response = await fetch(`${API_URL}/api/courses/${courseId}`);
        if (response.ok) {
          const data = await response.json();
          setCourse(data);
        } else {
          console.error('Course not found');
          toast.error('Course not found');
        }
      } catch (error) {
        console.error('Error fetching course:', error);
      }
      
      setLoading(false);
    };
    
    fetchCourse();
  }, [courseId, courses]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark-900 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Course not found</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-2">The course you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }

  const handleVideoComplete = async (videoIndex) => {
    const selectedVideo = course?.videos?.[videoIndex];
    if (!selectedVideo) return;

    const backendVideoId = selectedVideo.dbVideoId || selectedVideo._id;
    if (!backendVideoId) {
      toast.error('This lesson is not linked for progress tracking yet.');
      return;
    }

    await updateVideoProgress(course._id || course.id, backendVideoId, true, 1, 1);

    const updatedCourse = { ...course };
    updatedCourse.videos = updatedCourse.videos.map((video, index) => (
      index === videoIndex ? { ...video, completed: true } : video
    ));
    updatedCourse.completedLessons = updatedCourse.videos.filter(v => v.completed).length;
    updatedCourse.totalLessons = updatedCourse.videos.length;
    setCourse(updatedCourse);
    window.dispatchEvent(new CustomEvent('video-completed', { detail: { videoIndex, video: updatedCourse.videos[videoIndex] } }));
    toast.success('Lesson marked as completed.');
  };

  const handleGenerateQuiz = async () => {
    try {
      setGeneratingType('quiz');
      setIsGenerating(true);
      
      // Get the video ID from current video
      const videoId = course.videos[currentVideo].youtubeId;
      const videoTitle = course.videos[currentVideo].title;
      const lessonTopic = getVideoTopic(course.videos[currentVideo], currentVideo) || course.topic || null;
      
      console.log('🎬 Sending video to Gemini:', videoId);
      toast.loading('Generating quiz from video...');
      
      // Try to get quiz from Gemini API
      try {
        const response = await fetch(`${AI_SERVICE_URL}/api/ai/quiz`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            videoId: videoId,
            title: videoTitle,
            focusTopic: lessonTopic,
            numQuestions: 10,
            difficulty: 'medium',
            useRag: false
          }),
        });

        const result = await response.json();
        
        if (result.success && result.data) {
          const questions = result.data.questions || result.data;
          
          if (Array.isArray(questions) && questions.length > 0) {
            setCurrentQuiz(questions);
            setShowQuiz(true);
            toast.dismiss();
            toast.success('Quiz generated successfully!');
          } else {
            throw new Error('No questions in response');
          }
        } else {
          throw new Error(result.error || 'Failed to generate quiz');
        }
      } catch (apiError) {
        throw apiError;
      }
      
    } catch (error) {
      toast.dismiss();
      toast.error('Failed to generate quiz. Please try again.');
    } finally {
      setIsGenerating(false);
      setGeneratingType(null);
    }
  }

  const handleGenerateFlashcards = async () => {
    try {
      setGeneratingType('flashcards');
      setIsGenerating(true);
      
      const videoId = course.videos[currentVideo].youtubeId;
      const lessonTopic = getVideoTopic(course.videos[currentVideo], currentVideo) || course.topic || null;

      // Use direct AI generation path (no transcript required)
      toast.loading('Generating flashcards...');
      const response = await fetch(`${AI_SERVICE_URL}/api/ai/flashcards`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videoId: videoId,
          title: course.videos[currentVideo].title,
          focusTopic: lessonTopic,
          numCards: 10,
          useRag: false
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate flashcards');
      }

      const result = await response.json();
      
      if (result.success && result.data) {
        // Extract flashcards array from the response
        const flashcardsArray = result.data.flashcards || result.data;
        setCurrentFlashcards(flashcardsArray);
        setShowFlashcards(true);
        toast.success('Flashcards generated successfully!');
      } else {
        throw new Error(result.error || 'Failed to generate flashcards');
      }
    } catch (error) {
      console.error('Error generating flashcards:', error);
      toast.error('Failed to generate flashcards. Please try again.');
    } finally {
      setIsGenerating(false);
      setGeneratingType(null);
    }
  };

  const handleGenerateSummary = () => {
    setShowSummary(true);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-dark-900 text-gray-900 dark:text-gray-100 transition-colors duration-200 py-6">
      <div className="w-full max-w-[1650px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Main Content Area */}
          <div className="lg:w-2/3 space-y-6">
            {/* Video Player */}
            <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-lg border border-gray-100 dark:border-dark-700 overflow-hidden relative">
              <div className="relative pb-[56.25%] bg-black">
                <YouTube
                  videoId={course.videos[currentVideo].youtubeId}
                  opts={{
                    height: '100%',
                    width: '100%',
                    playerVars: {
                      autoplay: 0,
                    },
                  }}
                  className="absolute top-0 left-0 w-full h-full"
                  onReady={(e) => playerRef.current = e.target}
                  onEnd={handleVideoEnd}
                />
              </div>
              <div className="p-6">
                {getVideoTopic(course.videos[currentVideo], currentVideo) && (
                  <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-2">
                    Topic: {getVideoTopic(course.videos[currentVideo], currentVideo)}
                  </p>
                )}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 leading-tight">
                    {course.videos[currentVideo].title}
                  </h1>
                  <button 
                    onClick={() => setShowSessionGoals(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 rounded-xl text-xs font-bold hover:bg-indigo-100 transition-all border border-indigo-200 dark:border-indigo-800 flex-shrink-0 shadow-sm"
                  >
                    <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Focus Mode & Goals
                  </button>
                </div>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleVideoComplete(currentVideo)}
                    className="py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition-colors shadow-md flex items-center justify-center"
                  >
                    Mark Completed
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleGenerateQuiz}
                    className="py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm transition-colors shadow-md flex items-center justify-center"
                  >
                    Take Quiz
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleGenerateFlashcards}
                    className="py-3 px-4 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold text-sm transition-colors shadow-md flex items-center justify-center"
                  >
                    Study Flashcards
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleGenerateSummary}
                    className="py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-sm transition-colors shadow-md flex items-center justify-center"
                  >
                    Summarize
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Course Description */}
            <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-lg border border-gray-100 dark:border-dark-700 p-6">
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">About this lesson</h2>
              <p className="text-gray-600 dark:text-gray-300 text-sm sm:text-base leading-relaxed">
                {course.videos[currentVideo].description || 'Master the concepts covered in this lesson through hands-on practice and examples.'}
              </p>
            </div>
          </div>

          {/* Course Content Sidebar */}
          <div className="lg:w-1/3">
            <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-lg border border-gray-100 dark:border-dark-700 sticky top-4 overflow-hidden">
              <div className="p-4 border-b border-gray-100 dark:border-dark-700 flex items-center justify-between bg-gray-50/50 dark:bg-dark-900/50">
                <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">Course Content</h2>
                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                  {course.completedLessons}/{course.totalLessons} completed
                </div>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-dark-700 max-h-[calc(100vh-220px)] overflow-y-auto custom-scrollbar">
                {course.videos.map((video, index) => (
                  <motion.button
                    key={video.id || index}
                    whileHover={{ backgroundColor: 'rgba(99, 102, 241, 0.05)' }}
                    onClick={() => setCurrentVideo(index)}
                    className={`w-full p-4 text-left flex items-start gap-3 transition-colors ${
                      currentVideo === index 
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-l-4 border-indigo-600 text-indigo-950 dark:text-indigo-100 font-semibold' 
                        : 'hover:bg-gray-50 dark:hover:bg-dark-700/50 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      {video.completed ? (
                        <span className="w-6 h-6 flex items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 text-xs font-bold">✓</span>
                      ) : (
                        <span className="w-6 h-6 flex items-center justify-center rounded-full bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-400 text-xs font-bold">{index + 1}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {getVideoTopic(video, index) && (
                        <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide mb-1 truncate">{getVideoTopic(video, index)}</p>
                      )}
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-snug line-clamp-2">{video.title}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{video.duration || '15 min'}</p>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <QuizModal
        isOpen={showQuiz}
        onClose={() => setShowQuiz(false)}
        questions={currentQuiz}
        videoTitle={course.videos[currentVideo].title}
        videoId={course.videos[currentVideo].youtubeId}
        courseId={course._id || course.id}
        courseName={course.title}
      />

      <FlashcardModal
        isOpen={showFlashcards}
        onClose={() => setShowFlashcards(false)}
        flashcards={currentFlashcards}
        videoTitle={course.videos[currentVideo].title}
      />

      <SummaryModal
        isOpen={showSummary}
        onClose={() => setShowSummary(false)}
        videoTitle={course.videos[currentVideo].title}
        videoId={course.videos[currentVideo].youtubeId}
        lessonTopic={getVideoTopic(course.videos[currentVideo], currentVideo) || course.topic || null}
      />

      <LoadingOverlay
        isLoading={isGenerating}
        type={generatingType}
      />

      <ActiveRecallModal
        isOpen={showActiveRecall}
        onClose={() => setShowActiveRecall(false)}
        videoTitle={course.videos[currentVideo].title}
        videoId={course.videos[currentVideo].youtubeId}
      />

      <SessionGoalsModal
        isOpen={showSessionGoals}
        onClose={() => setShowSessionGoals(false)}
        course={course}
        onStartSession={handleStartSession}
      />
    </div>
  );
};

export default CourseView;
