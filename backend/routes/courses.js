const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const { 
  getCourses, 
  getCourse, 
  createCourse, 
  updateCourse, 
  deleteCourse,
  getCourseVideos,
  enrollCourse,
  searchCourses
} = require('../controllers/courseController');
const auth = require('../middleware/auth');

// Get all courses
router.get('/', getCourses);

// Search courses
router.get('/search', searchCourses);

// Get user's created courses (MY COURSES)
router.get('/my-courses', auth, async (req, res) => {
  try {
    const Course = require('../models/Course');
    const User = require('../models/User');
    
    let courses = await Course.find({
      $or: [
        { creator: req.user.id },
        { userId: req.user.id },
        { creator: { $exists: false } }
      ]
    })
      .sort({ createdAt: -1 })
      .populate('creator', 'name avatar');

    if (courses.length === 0) {
      // Fallback: check if user is enrolled in any courses
      const userDoc = await User.findById(req.user.id).populate('enrolledCourses');
      if (userDoc && userDoc.enrolledCourses && userDoc.enrolledCourses.length > 0) {
        courses = userDoc.enrolledCourses;
      } else {
        // Fallback: return all public or generated courses so no courses are lost
        courses = await Course.find({}).sort({ createdAt: -1 });
      }
    }

    res.json(courses);
  } catch (error) {
    console.error('Error fetching user courses:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get user's enrolled courses
router.get('/enrolled', auth, async (req, res) => {
  try {
    const User = require('../models/User');
    const Course = require('../models/Course');

    const user = await User.findById(req.user.id).populate('enrolledCourses');
    let courses = (user && user.enrolledCourses) ? user.enrolledCourses : [];

    if (courses.length === 0) {
      courses = await Course.find({}).sort({ createdAt: -1 });
      if (user && courses.length > 0) {
        user.enrolledCourses = courses.map(c => c._id);
        await user.save();
      }
    }

    res.json(courses);
  } catch (error) {
    console.error('Error fetching enrolled courses:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get course by ID
router.get('/:id', getCourse);

// Create a course
router.post('/', [
  auth,
  check('title', 'Title is required').not().isEmpty(),
  check('description', 'Description is required').not().isEmpty(),
  check('category', 'Category is required').not().isEmpty()
], createCourse);

// Update a course
router.put('/:id', auth, updateCourse);

// Delete a course
router.delete('/:id', auth, deleteCourse);

// Get videos for a course
router.get('/:id/videos', getCourseVideos);

// Enroll in a course
router.post('/:id/enroll', auth, enrollCourse);

module.exports = router;