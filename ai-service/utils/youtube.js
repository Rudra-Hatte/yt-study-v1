const { YoutubeTranscript } = require('youtube-transcript');
const axios = require('axios');
const { getSubtitles } = require('youtube-captions-scraper');
const { spawn } = require('child_process');
const path = require('path');
const apiKeyRotator = require('../config/apiKeyRotator');

/**
 * COMPREHENSIVE YouTube Transcript Extractor
 * Uses 6 different methods to ensure maximum reliability
 */
const getVideoTranscript = async (videoId) => {
  console.log(`🔍 Attempting to fetch transcript for video: ${videoId}`);
  
  // Method 1: Python youtube-transcript-api (Highly reliable)
  try {
    const pythonResult = await new Promise((resolve, reject) => {
      const pythonProcess = spawn('python', [path.join(__dirname, 'transcript.py'), videoId]);
      let dataString = '';
      let errorString = '';
      
      pythonProcess.on('error', (err) => {
        reject(new Error(`Failed to start python process: ${err.message}`));
      });

      pythonProcess.stdout.on('data', (data) => {
        dataString += data.toString();
      });
      
      pythonProcess.stderr.on('data', (data) => {
        errorString += data.toString();
      });
      
      pythonProcess.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`Python process exited with code ${code}: ${errorString}`));
          return;
        }
        try {
          const result = JSON.parse(dataString);
          if (result.success && result.transcript) {
            resolve(result.transcript);
          } else {
            reject(new Error(result.error || 'Failed to parse python transcript'));
          }
        } catch (e) {
          reject(new Error('Failed to parse Python script output'));
        }
      });
    });

    if (pythonResult && pythonResult.length > 0) {
      console.log(`✅ Method 1 SUCCESS! Length: ${pythonResult.length} characters`);
      return pythonResult;
    }
  } catch (error) {
    console.log(`⚠️ Method 1 failed: ${error.message}`);
  }

  // Method 2: youtube-captions-scraper (English)
  try {
    const captions = await getSubtitles({
      videoID: videoId,
      lang: 'en'
    });
    
    if (captions && captions.length > 0) {
      const transcript = captions.map(c => c.text).join(' ');
      console.log(`✅ Method 2 SUCCESS! Length: ${transcript.length} characters`);
      return transcript;
    }
  } catch (error) {
    console.log(`⚠️ Method 2 failed: ${error.message}`);
  }
  
  // Method 3: youtube-captions-scraper (auto-detect)
  try {
    const captions = await getSubtitles({ videoID: videoId });
    if (captions && captions.length > 0) {
      const transcript = captions.map(c => c.text).join(' ');
      console.log(`✅ Method 3 SUCCESS! Length: ${transcript.length} characters`);
      return transcript;
    }
  } catch (error) {
    console.log(`⚠️ Method 3 failed: ${error.message}`);
  }
  
  // Method 4: youtube-transcript library
  try {
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);
    if (transcript && transcript.length > 0) {
      const fullTranscript = transcript.map(item => item.text).join(' ');
      console.log(`✅ Method 4 SUCCESS! Length: ${fullTranscript.length} characters`);
      return fullTranscript;
    }
  } catch (error) {
    console.log(`⚠️ Method 4 failed: ${error.message}`);
  }
  
  // Method 5: Try common language codes
  const commonLangs = ['en', 'en-US', 'en-GB', 'a.en', 'en-auto'];
  for (let i = 0; i < commonLangs.length; i++) {
    const lang = commonLangs[i];
    try {
      const transcript = await YoutubeTranscript.fetchTranscript(videoId, { lang });
      if (transcript && transcript.length > 0) {
        const fullTranscript = transcript.map(item => item.text).join(' ');
        console.log(`✅ Method 5 SUCCESS with ${lang}! Length: ${fullTranscript.length}`);
        return fullTranscript;
      }
    } catch (error) {
      // Continue
    }
  }

  console.error('❌ All transcript extraction methods failed for ' + videoId);
  throw new Error('Unable to extract transcript from video ' + videoId);
};

// Get video metadata using YouTube API
const getVideoMetadata = async (videoId) => {
  try {
    const youtubeKey = apiKeyRotator.getYoutubeKey();
    
    const response = await axios.get(
      `https://www.googleapis.com/youtube/v3/videos`, {
        params: {
          id: videoId,
          part: 'snippet,contentDetails,statistics',
          key: youtubeKey
        },
        timeout: 8000
      }
    );
    
    if (!response.data.items || response.data.items.length === 0) {
      throw new Error('Video not found');
    }
    
    const video = response.data.items[0];
    return {
      title: video.snippet.title,
      description: video.snippet.description,
      channelTitle: video.snippet.channelTitle,
      publishedAt: video.snippet.publishedAt,
      tags: video.snippet.tags || [],
      thumbnailUrl: video.snippet.thumbnails.high.url,
      duration: video.contentDetails.duration,
      viewCount: video.statistics.viewCount,
      likeCount: video.statistics.likeCount
    };
  } catch (error) {
    console.error('Error fetching video metadata:', error.message);
    throw error;
  }
};

/**
 * Public HTML YouTube Search Scraper Fallback (Zero API Quota Required)
 */
const searchYouTubeFallbackScraper = async (query, maxResults = 10) => {
  try {
    console.log(`🌐 Scraping YouTube public search for: "${query}"...`);
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const response = await axios.get(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      timeout: 8000
    });

    const html = response.data;
    const initialDataMatch = html.match(/var ytInitialData = ({.*?});<\/script>/s) ||
                             html.match(/window\["ytInitialData"\] = ({.*?});/s);

    if (initialDataMatch && initialDataMatch[1]) {
      const data = JSON.parse(initialDataMatch[1]);
      const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];

      const videos = [];
      for (const item of contents) {
        if (item.videoRenderer && videos.length < maxResults) {
          const v = item.videoRenderer;
          const videoId = v.videoId;
          const title = v.title?.runs?.[0]?.text || '';
          const description = v.detailedMetadataSnippets?.[0]?.snippetText?.runs?.map(r => r.text).join('') || v.descriptionSnippet?.runs?.map(r => r.text).join('') || '';
          const channelTitle = v.ownerText?.runs?.[0]?.text || '';
          const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

          if (videoId && title) {
            videos.push({
              videoId,
              title,
              description,
              channelTitle,
              publishedAt: new Date().toISOString(),
              thumbnailUrl
            });
          }
        }
      }

      if (videos.length > 0) {
        console.log(`✅ Scraper Fallback Success! Found ${videos.length} videos for "${query}"`);
        return videos;
      }
    }
  } catch (err) {
    console.error('❌ Public search scraper failed:', err.message);
  }
  return [];
};

/**
 * Search YouTube videos by query with Multi-Key Rotation & Fallback Scraper
 */
const searchYouTubeVideos = async (query, maxResults = 10, options = {}) => {
  const {
    videoDuration = 'any',
    requireCaptions = false,
    order = 'relevance'
  } = options;

  const totalKeys = apiKeyRotator.youtubeKeys.length || 1;
  let attempts = 0;

  while (attempts < totalKeys) {
    attempts++;
    let youtubeKey;
    try {
      youtubeKey = apiKeyRotator.getYoutubeKey();
    } catch (e) {
      break;
    }

    const params = {
      q: query,
      part: 'snippet',
      type: 'video',
      maxResults,
      order,
      relevanceLanguage: 'en',
      key: youtubeKey
    };

    if (videoDuration && videoDuration !== 'any') {
      params.videoDuration = videoDuration;
    }

    if (requireCaptions) {
      params.videoCaption = 'closedCaption';
    }

    try {
      const response = await axios.get(
        `https://www.googleapis.com/youtube/v3/search`, { params, timeout: 8000 }
      );

      if (!response.data.items || response.data.items.length === 0) {
        return [];
      }

      return response.data.items.map(item => ({
        videoId: item.id.videoId,
        title: item.snippet.title,
        description: item.snippet.description,
        channelTitle: item.snippet.channelTitle,
        publishedAt: item.snippet.publishedAt,
        thumbnailUrl: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default.url
      }));
    } catch (error) {
      if (error.response?.status === 429 || error.response?.status === 403) {
        console.warn(`⚠️ YouTube API Key hit ${error.response.status} (Quota Limit). Marking key failed and rotating...`);
        apiKeyRotator.markYoutubeKeyFailed(youtubeKey);
        continue;
      }
      console.error('Error searching YouTube videos:', error.message);
      break;
    }
  }

  // Fallback to public YouTube scraper if all API keys hit quota 429/403
  console.warn(`🌐 All YouTube API keys rate-limited (429/403). Using public web search fallback for "${query}"...`);
  return await searchYouTubeFallbackScraper(query, maxResults);
};

module.exports = {
  getVideoTranscript,
  getVideoMetadata,
  searchYouTubeVideos
};
