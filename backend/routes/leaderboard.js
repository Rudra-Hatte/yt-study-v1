const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Progress = require('../models/Progress');
const QuizAttempt = require('../models/QuizAttempt');
const Course = require('../models/Course');

// Build a real leaderboard from users' quiz scores, watch time, and completed courses
async function buildLeaderboard() {
  const users = await User.find({}, 'name avatar enrolledCourses').lean();

  // Average quiz score per user
  const quizAgg = await QuizAttempt.aggregate([
    { $group: { _id: '$userId', avgScore: { $avg: '$percentage' } } }
  ]);
  const quizMap = new Map(quizAgg.map((q) => [String(q._id), Math.round(q.avgScore)]));

  // Lessons-per-course lookup, to know when a course is fully completed
  const courses = await Course.find({}, 'totalLessons').lean();
  const lessonCountMap = new Map(courses.map((c) => [String(c._id), c.totalLessons || 0]));

  // All progress records, with the course each video belongs to
  const allProgress = await Progress.find({}).populate('videoId', 'courseId').lean();

  const userWatchSeconds = new Map(); // userId -> total seconds watched
  const userCourseCompletion = new Map(); // userId -> Map(courseId -> completedVideoCount)

  allProgress.forEach((record) => {
    const uid = String(record.userId);
    userWatchSeconds.set(uid, (userWatchSeconds.get(uid) || 0) + (record.watchTime || 0));

    const courseId = record.videoId?.courseId ? String(record.videoId.courseId) : null;
    if (!courseId || !record.completed) return;

    if (!userCourseCompletion.has(uid)) userCourseCompletion.set(uid, new Map());
    const courseMap = userCourseCompletion.get(uid);
    courseMap.set(courseId, (courseMap.get(courseId) || 0) + 1);
  });

  const leaderboard = users.map((u) => {
    const uid = String(u._id);

    const courseMap = userCourseCompletion.get(uid) || new Map();
    let coursesCompleted = 0;
    for (const [courseId, completedCount] of courseMap.entries()) {
      const totalLessons = lessonCountMap.get(courseId) || 0;
      if (totalLessons > 0 && completedCount >= totalLessons) {
        coursesCompleted += 1;
      }
    }

    const totalHours = Math.round(((userWatchSeconds.get(uid) || 0) / 3600) * 10) / 10;
    const learningRate = quizMap.get(uid) || 0;

    return {
      userId: uid,
      name: u.name || 'Learner',
      avatar: (u.name || 'U').trim().charAt(0).toUpperCase(),
      learningRate,
      coursesCompleted,
      totalHours,
      enrolledCount: (u.enrolledCourses || []).length
    };
  });

  // Only show users with some real activity
  const active = leaderboard.filter(
    (u) => u.learningRate > 0 || u.coursesCompleted > 0 || u.totalHours > 0
  );

  active.sort((a, b) => {
    if (b.learningRate !== a.learningRate) return b.learningRate - a.learningRate;
    if (b.coursesCompleted !== a.coursesCompleted) return b.coursesCompleted - a.coursesCompleted;
    return b.totalHours - a.totalHours;
  });

  return active.slice(0, 10).map((u, i) => ({ ...u, rank: i + 1 }));
}

// @route   GET /api/leaderboard
// @desc    Get top learners, computed from real user activity
router.get('/', async (req, res) => {
  try {
    const leaderboard = await buildLeaderboard();
    res.json({ success: true, data: leaderboard });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch leaderboard'
    });
  }
});

// @route   GET /api/leaderboard/user/:userId
// @desc    Get a specific user's rank and position
router.get('/user/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const leaderboard = await buildLeaderboard();
    const userIndex = leaderboard.findIndex((u) => u.userId === userId);

    if (userIndex === -1) {
      return res.json({
        success: true,
        data: {
          rank: null,
          message: 'Keep learning to get on the leaderboard!'
        }
      });
    }

    res.json({
      success: true,
      data: leaderboard[userIndex]
    });
  } catch (error) {
    console.error('Error fetching user rank:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user rank'
    });
  }
});

module.exports = router;