const User = require('../models/User');

// Get user statistics
const getUserStats = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId)
      .populate('enrolledCourses.course', 'title category');

    if (!user) {
      return res.json({
        success: true,
        data: {
          stats: {
            totalCoursesEnrolled: 0,
            totalCoursesCompleted: 0,
            totalStudyTime: 0,
            currentStreak: 0,
            enrolledCourses: []
          }
        }
      });
    }

    const stats = {
      totalCoursesEnrolled: user.enrolledCourses ? user.enrolledCourses.length : 0,
      totalCoursesCompleted: user.stats?.totalCoursesCompleted || 0,
      totalStudyTime: user.stats?.totalStudyTime || 0,
      currentStreak: user.stats?.streak || 0,
      enrolledCourses: (user.enrolledCourses || []).map(ec => ({
        course: ec.course,
        progress: ec.progress,
        enrolledAt: ec.enrolledAt
      }))
    };

    res.json({
      success: true,
      data: { stats }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      error: 'Failed to fetch user stats',
      message: error.message
    });
  }
};

// Update user preferences
const updateUserPreferences = async (req, res) => {
  try {
    const { emailNotifications, learningReminders, theme } = req.body;

    const user = await User.findById(req.user._id);
    
    if (emailNotifications !== undefined) {
      user.preferences.emailNotifications = emailNotifications;
    }
    if (learningReminders !== undefined) {
      user.preferences.learningReminders = learningReminders;
    }
    if (theme !== undefined) {
      user.preferences.theme = theme;
    }

    await user.save();

    res.json({
      success: true,
      message: 'Preferences updated successfully',
      data: { preferences: user.preferences }
    });
  } catch (error) {
    console.error('Update preferences error:', error);
    res.status(500).json({
      error: 'Failed to update preferences',
      message: error.message
    });
  }
};

module.exports = {
  getUserStats,
  updateUserPreferences
};