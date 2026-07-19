const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  avatar: {
    type: String
  },
  role: {
    type: String,
    enum: ['user', 'creator', 'admin'],
    default: 'user'
  },
  enrolledCourses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course'
  }],
  createdCourses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course'
  }],
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  resetPasswordOTP: {
    type: String
  },
  resetPasswordExpires: {
    type: Date
  },
  emailVerificationOTP: {
    type: String
  },
  emailVerificationExpires: {
    type: Date
  },
  loginOTP: {
    type: String
  },
  loginOTPExpires: {
    type: Date
  },
  refreshTokens: [{
    token: { type: String },
    createdAt: { type: Date, default: Date.now }
  }],
  preferences: {
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light'
    },
    emailNotifications: {
      type: Boolean,
      default: true
    },
    learningGoals: [String]
  },
  learningProfile: {
    pace: {
      type: String,
      enum: ['slow', 'medium', 'fast'],
      default: 'medium'
    },
    style: {
      type: String,
      enum: ['visual', 'auditory', 'reading', 'kinesthetic'],
      default: 'visual'
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate'
    },
    preferences: {
      sessionLength: {
        type: Number,
        default: 30 // minutes
      },
      breakFrequency: {
        type: Number,
        default: 3 // sessions before break
      },
      reminderEnabled: {
        type: Boolean,
        default: true
      }
    }
  },
  // --- Onboarding / personalization (first-login tab) ---
  onboarding: {
    completed: {
      type: Boolean,
      default: false
    },
    skipped: {
      type: Boolean,
      default: false
    }
  },
  profileType: {
    type: String,
    enum: ['student', 'job_prep', 'self_learner', 'hobbyist']
  },
  ageRange: {
    type: String,
    enum: ['under_18', '18_24', '25_34', '35_plus']
  },
  personalization: {
    skillLevel: { type: String, default: 'beginner' },
    learningGoal: { type: String, default: 'career_upskill' },
    learningStyle: { type: String, default: 'hands_on_projects' },
    weeklyStudyTime: { type: String, default: '4_7_hours' },
    projectDomain: { type: String, default: 'web_apps' },
    techStackPreference: { type: String, default: 'none' },
    industryRole: { type: String, default: 'software_engineer' },
    careerTarget: { type: String, default: 'fullstack_developer' },
    interests: [{ type: String }]
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare password
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);