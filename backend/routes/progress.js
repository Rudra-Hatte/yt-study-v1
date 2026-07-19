const express = require('express');
const router = express.Router();
const { 
  getProgress, 
  updateProgress, 
  addBookmark, 
  getAllProgress,
  updateStudySession,
  updateRatings
} = require('../controllers/progressController');
const auth = require('../middleware/auth');

// Get all progress for a user
router.get('/', auth, getAllProgress);

// Get dashboard overview data
router.get('/overview', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const Progress = require('../models/Progress');
    const User = require('../models/User');
    
    // Get user with enrolled courses
    const user = await User.findById(userId).populate('enrolledCourses');
    
    // Get all progress records for the user
    const progressRecords = await Progress.find({ userId }).populate('videoId', 'courseId');
    
    // Calculate statistics safely
    const enrolledCourses = user?.enrolledCourses || [];
    const totalCourses = enrolledCourses.length;
    const courseProgressMap = new Map();

    progressRecords.forEach((record) => {
      const courseId = record.videoId?.courseId ? String(record.videoId.courseId) : null;
      if (!courseId) {
        return;
      }

      const current = courseProgressMap.get(courseId) || { hasWatch: false, allCompleted: true };
      current.hasWatch = current.hasWatch || (record.watchTime > 0 || record.watchPercentage > 0);
      current.allCompleted = current.allCompleted && !!record.completed;
      courseProgressMap.set(courseId, current);
    });

    let completedCourses = 0;
    let inProgressCourses = 0;

    enrolledCourses.forEach((course) => {
      const state = courseProgressMap.get(String(course._id));
      if (!state) {
        return;
      }
      if (state.allCompleted && state.hasWatch) {
        completedCourses += 1;
      } else if (state.hasWatch) {
        inProgressCourses += 1;
      }
    });

    const notStartedCourses = Math.max(0, totalCourses - completedCourses - inProgressCourses);
    
    // Calculate total study time in minutes
    const totalStudyTime = progressRecords.reduce((sum, record) => sum + (record.watchTime || 0), 0);

    // Real weekly activity: study hours per day (Mon=0 ... Sun=6) for the last 7 days
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    oneWeekAgo.setHours(0, 0, 0, 0);

    const weeklyActivity = [0, 0, 0, 0, 0, 0, 0];
    progressRecords.forEach((record) => {
      const updatedAt = record.updatedAt ? new Date(record.updatedAt) : null;
      if (!updatedAt || updatedAt < oneWeekAgo) return;
      const dayOfWeek = (updatedAt.getDay() + 6) % 7; // Convert Sun=0..Sat=6 to Mon=0..Sun=6
      // watchTime is stored in seconds; convert to hours for the chart
      weeklyActivity[dayOfWeek] += (record.watchTime || 0) / 3600;
    });
    const roundedWeeklyActivity = weeklyActivity.map((v) => Math.round(v * 10) / 10);

    // Real streak: count consecutive days (ending today) that have at least one progress update
    const activityDates = new Set(
      progressRecords
        .filter((r) => r.updatedAt)
        .map((r) => new Date(r.updatedAt).toDateString())
    );

    let streak = 0;
    let cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    // If there's no activity today yet, allow the streak to still count from yesterday
    if (!activityDates.has(cursor.toDateString())) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activityDates.has(cursor.toDateString())) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    res.json({
      totalCourses,
      totalStudyTime,
      streak,
      courseStats: {
        completed: completedCourses,
        inProgress: inProgressCourses,
        notStarted: notStartedCourses
      },
      weeklyActivity: roundedWeeklyActivity,
      recentActivity: progressRecords
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 10)
    });
    
  } catch (error) {
    console.error('Error fetching progress overview:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get progress for a video
router.get('/:videoId', auth, getProgress);

// Update progress for a video
router.post('/:videoId', auth, updateProgress);

// Add a bookmark
router.post('/:videoId/bookmarks', auth, addBookmark);

// Update study session
router.post('/:videoId/sessions', auth, updateStudySession);

// Update ratings
router.post('/:videoId/ratings', auth, updateRatings);

module.exports = router;