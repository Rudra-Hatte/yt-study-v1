const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');

router.get('/', (req, res) => {
  res.json({
    message: 'Users API endpoint',
    status: 'Working!'
  });
});

// Get onboarding status (called right after login, before routing to dashboard)
router.get('/onboarding-status', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      onboarding: user.onboarding,
      profileType: user.profileType,
      ageRange: user.ageRange,
      interests: user.preferences?.learningGoals || [],
      personalization: user.personalization || {}
    });
  } catch (error) {
    console.error('Error fetching onboarding status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Save onboarding data (personalization tab submitted)
router.put('/onboarding', auth, async (req, res) => {
  try {
    const { profileType, ageRange, interests, personalization } = req.body;

    const update = {
      onboarding: { completed: true, skipped: false }
    };

    if (profileType !== undefined) update.profileType = profileType;
    if (ageRange !== undefined) update.ageRange = ageRange;
    if (interests !== undefined) update['preferences.learningGoals'] = interests;
    if (personalization !== undefined) update.personalization = personalization;

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $set: update },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Onboarding saved successfully',
      onboarding: updatedUser.onboarding,
      profileType: updatedUser.profileType,
      ageRange: updatedUser.ageRange,
      interests: updatedUser.preferences.learningGoals,
      personalization: updatedUser.personalization
    });
  } catch (error) {
    console.error('Error saving onboarding:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Skip onboarding (Skip button pressed)
router.post('/onboarding/skip', auth, async (req, res) => {
  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { onboarding: { completed: false, skipped: true } } },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Onboarding skipped',
      onboarding: updatedUser.onboarding
    });
  } catch (error) {
    console.error('Error skipping onboarding:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get user's learning profile
router.get('/learning-profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Return learning profile or defaults
    const profile = user.learningProfile || {
      pace: 'medium',
      style: 'visual',
      difficulty: 'intermediate',
      preferences: {
        sessionLength: 30,
        breakFrequency: 3,
        reminderEnabled: true
      }
    };

    res.json(profile);
  } catch (error) {
    console.error('Error fetching learning profile:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user's learning profile
router.put('/learning-profile', auth, async (req, res) => {
  try {
    const { pace, style, difficulty, preferences } = req.body;
    
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { 
        $set: { 
          learningProfile: {
            pace,
            style,
            difficulty,
            preferences
          }
        }
      },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Learning profile updated successfully',
      profile: updatedUser.learningProfile
    });
  } catch (error) {
    console.error('Error updating learning profile:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user preferences
router.put('/preferences', auth, async (req, res) => {
  try {
    const updates = req.body;
    
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { preferences: updates } },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Preferences updated successfully',
      preferences: updatedUser.preferences
    });
  } catch (error) {
    console.error('Error updating preferences:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;