const jwt = require('jsonwebtoken');
const axios = require('axios');
const apiKeyRotator = require('../config/apiKeyRotator');
require('dotenv').config();

module.exports = function (req, res, next) {
  // Get token from header - support both x-auth-token and Authorization: Bearer
  let token = req.header('x-auth-token');
  
  // If not found in x-auth-token, try Authorization header
  if (!token) {
    const authHeader = req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7); // Remove 'Bearer ' prefix
    }
  }

  // Check if no token
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  // Handle mock tokens for development (only when ALLOW_MOCK_AUTH is enabled or NODE_ENV !== 'production')
  if (token.startsWith('mock-jwt-token-')) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(401).json({ msg: 'Mock tokens are strictly disabled in production' });
    }
    const DEV_USER_ID = '000000000000000000000001';
    req.user = { 
      id: DEV_USER_ID,
      _id: DEV_USER_ID,
      isMockUser: true 
    };

    // Ensure mock development user document exists in MongoDB so queries do not return null
    const User = require('../models/User');
    User.findById(DEV_USER_ID).then(async (existingUser) => {
      if (!existingUser) {
        try {
          await User.create({
            _id: DEV_USER_ID,
            name: 'Development User',
            email: 'dev@ytstudy.local',
            password: 'mockpassword123',
            enrolledCourses: [],
            createdCourses: []
          });
        } catch (e) {
          // Ignore duplicate error if created concurrently
        }
      }
    }).catch(() => {});

    return next();
  }

  // Verify token
  try {
    const secretKey = process.env.JWT_SECRET || 'fallback-secret-key';
    const decoded = jwt.verify(token, secretKey);
    // Support both token formats: { user: { id: ... } } and { userId: ... }
    if (decoded.user) {
      req.user = decoded.user;
    } else if (decoded.userId) {
      req.user = { id: decoded.userId, _id: decoded.userId };
    } else {
      return res.status(401).json({ msg: 'Invalid token structure' });
    }
    next();
  } catch (err) {
    console.error('Token verification error:', err.message);
    res.status(401).json({ msg: 'Token is not valid', error: err.message });
  }
};

// Get video info from YouTube API
exports.getYoutubeInfo = async (videoId) => {
  try {
    const apiKey = apiKeyRotator.getYoutubeKey();
    
    const response = await axios.get(`https://www.googleapis.com/youtube/v3/videos`, {
      params: {
        part: 'snippet,contentDetails',
        id: videoId,
        key: apiKey
      }
    });
    
    if (!response.data.items || response.data.items.length === 0) {
      throw new Error('Video not found');
    }
    
    const video = response.data.items[0];
    const { title, description } = video.snippet;
    const thumbnail = video.snippet.thumbnails.high.url;
    
    // Parse duration (PT1H23M45S format)
    const duration = parseDuration(video.contentDetails.duration);
    
    return {
      title,
      description,
      thumbnail,
      duration
    };
  } catch (error) {
    console.error('YouTube API error:', error);
    throw error;
  }
};

// Parse ISO 8601 duration to seconds
function parseDuration(duration) {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  
  const hours = parseInt(match[1] || 0);
  const minutes = parseInt(match[2] || 0);
  const seconds = parseInt(match[3] || 0);
  
  return hours * 3600 + minutes * 60 + seconds;
}

// Get captions/transcript from YouTube video
exports.getYoutubeTranscript = async (videoId) => {
  // This is a placeholder - YouTube's API doesn't directly provide transcripts
  // You'd need to use a third-party service or library for this
  console.log(`Getting transcript for video ${videoId}`);
  return "Placeholder transcript - implement using a third-party service";
};