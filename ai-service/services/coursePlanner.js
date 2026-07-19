const { searchYouTubeVideos, getVideoMetadata } = require('../utils/youtube');
const { chatWithFallback } = require('./modelClient');
const { buildPersonalizationContext } = require('./personalizationBuilder');

function toTokens(text = '') {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function jaccard(a = [], b = []) {
  const sa = new Set(a);
  const sb = new Set(b);
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const t of sa) {
    if (sb.has(t)) inter += 1;
  }
  const union = sa.size + sb.size - inter;
  return union === 0 ? 0 : inter / union;
}

function parseDurationToMinutes(duration = '') {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 12;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  const total = h * 60 + m + Math.round(s / 60);
  return total > 0 ? total : 12;
}

function parseBudget(duration = '4-6 hours') {
  const normalized = String(duration).toLowerCase();
  const range = normalized.match(/(\d+)\s*-\s*(\d+)\s*hours?/);
  if (range) {
    return { minMinutes: Number(range[1]) * 60, maxMinutes: Number(range[2]) * 60 };
  }

  const single = normalized.match(/(\d+)\s*hours?/);
  if (single) {
    const mins = Number(single[1]) * 60;
    return { minMinutes: Math.max(60, mins - 30), maxMinutes: mins };
  }

  return { minMinutes: 240, maxMinutes: 360 };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getTargetTopicCount(duration = '4-6 hours', difficulty = 'beginner', pace = 'medium') {
  const budget = parseBudget(duration);
  const midpointMinutes = Math.round((budget.minMinutes + budget.maxMinutes) / 2);
  const level = String(difficulty || 'beginner').toLowerCase();

  // Assume concise, precise videos (avg 15-20 mins)
  const baseMinutesPerTopic = level === 'advanced' ? 20 : level === 'intermediate' ? 15 : 12;

  // Pace shifts granularity: slow learners get more, smaller topics; fast learners get fewer, denser ones
  const paceMultiplier = { slow: 0.75, medium: 1, fast: 1.35 }[String(pace || 'medium').toLowerCase()] || 1;
  const minutesPerTopic = Math.max(6, Math.round(baseMinutesPerTopic * paceMultiplier));

  const estimated = Math.round(midpointMinutes / minutesPerTopic);
  
  // Allow massive roadmaps up to 80 topics to perfectly match long durations without confusion
  return clamp(estimated, 5, 80);
}

function getTopicProfile(topic, difficulty) {
  const t = topic.toLowerCase();
  const d = String(difficulty || 'beginner').toLowerCase();

  const generic = {
    essential: ['fundamentals', 'core concepts', 'practical examples', 'best practices'],
    prerequisites: {
      'core concepts': ['fundamentals'],
      'practical examples': ['core concepts'],
      'best practices': ['practical examples']
    }
  };

  if (t.includes('javascript') || t === 'js') {
    const essentialByLevel = {
      beginner: ['variables', 'data types', 'functions', 'conditionals', 'loops', 'arrays', 'objects'],
      intermediate: ['scope', 'closures', 'this', 'prototype', 'promises', 'async await', 'event loop', 'dom', 'modules', 'error handling'],
      advanced: ['performance', 'architecture', 'patterns', 'memory management', 'testing strategy', 'bundling', 'optimization']
    };

    const prerequisites = {
      closures: ['scope', 'functions'],
      this: ['objects', 'functions'],
      prototype: ['objects'],
      'async await': ['promises'],
      'event loop': ['promises'],
      modules: ['scope'],
      'error handling': ['promises']
    };

    return {
      essential: essentialByLevel[d] || essentialByLevel.beginner,
      prerequisites
    };
  }

  return generic;
}

function buildSearchQueries(topic, difficulty, style = 'visual', profileType = null) {
  const level = String(difficulty || 'beginner').toLowerCase();

  const styleTerms = {
    visual: ['visual explanation', 'demo'],
    auditory: ['explained', 'discussion'],
    reading: ['in depth', 'detailed guide'],
    kinesthetic: ['hands-on', 'practical project']
  }[String(style || 'visual').toLowerCase()] || ['explained'];

  const profileTerms = {
    job_prep: ['interview questions', 'certification prep'],
    student: ['exam concepts', 'explained simply'],
    hobbyist: ['for beginners', 'fun project'],
    self_learner: []
  }[profileType] || [];

  const base = [
    `${topic} ${level} tutorial`,
    `${topic} roadmap ${level}`,
    `${topic} complete course ${level}`,
    `${topic} practical projects`,
    `${topic} fundamentals and concepts`,
    `learn ${topic} ${level} step by step`,
    `${topic} best practices`,
    `${topic} interview and real world`
  ];

  const styled = styleTerms.map((term) => `${topic} ${level} ${term}`);
  const profiled = profileTerms.map((term) => `${topic} ${term}`);

  return [...base, ...styled, ...profiled];
}

async function buildLearningTopics(topic, difficulty, duration, personalizationProfile = {}) {
  const fallback = getTopicProfile(topic, difficulty).essential;
  const targetTopicCount = getTargetTopicCount(duration, difficulty, personalizationProfile.pace || 'medium');
  const personaContext = buildPersonalizationContext(personalizationProfile);

  try {
    const prompt = `Create a practical learning-topic list for this course.
Topic: ${topic}
Difficulty: ${difficulty}
Duration target: ${duration}
Target number of topics: ${targetTopicCount}
${personaContext.promptBlock}

Return JSON only in this schema:
{"topics":["topic 1","topic 2","topic 3"]}

Rules:
- Focus ONLY on actionable, educational skills and core concepts to learn.
- ABSOLUTELY NO meta-topics like "which one to buy", "gear reviews", "buying guides", "unboxing", or "history".
- The very FIRST topic MUST ALWAYS be an introductory overview (e.g., 'What is ${topic}?', 'Introduction to ${topic}').
- Create a highly granular, logical, step-by-step learning curve. Do not skip fundamental steps.
- Break down complex concepts into multiple smaller, easy-to-digest topics to maximize good utilization of time.
- Tailor project applications, example topics, and module emphasis based on the Learner Personalization Profile above if provided.
- Order from fundamentals to practical application.
- Return exactly ${targetTopicCount} topics.
- No markdown.`;

    const response = await chatWithFallback({
      systemPrompt: 'You are an expert curriculum planner. Output strict JSON only.',
      userPrompt: prompt,
      temperature: 0.3,
      maxTokens: 750
    });

    const text = (response.text || '').trim();
    const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/) || text.match(/```\n?([\s\S]*?)\n?```/) || text.match(/({[\s\S]*})/);
    const payload = jsonMatch && jsonMatch[1] ? jsonMatch[1].trim() : text;
    const parsed = JSON.parse(payload);

    const topics = Array.isArray(parsed.topics)
      ? parsed.topics.map((t) => String(t).trim()).filter(Boolean)
      : [];

    if (topics.length >= 3) {
      const dedupedTopics = Array.from(new Map(topics.map((t) => [t.toLowerCase(), t])).values());
      return {
        topics: dedupedTopics.slice(0, targetTopicCount),
        source: response.source || 'primary',
        model: response.model || null
      };
    }
  } catch (error) {
    console.warn('⚠️ Topic planning fallback activated:', error.message);
    return {
      topics: fallback,
      source: 'fallback',
      model: null,
      error: error.message
    };
  }

  return {
    topics: fallback.slice(0, targetTopicCount),
    source: 'fallback',
    model: null,
    error: 'AI topic planner returned insufficient topics'
  };
}

function estimateLevelFromText(text = '') {
  const t = text.toLowerCase();
  const beginnerHits = ['beginner', 'intro', 'introduction', 'basics', 'fundamentals'].filter((k) => t.includes(k)).length;
  const advancedHits = ['advanced', 'expert', 'deep dive', 'architecture', 'optimization'].filter((k) => t.includes(k)).length;
  const intermediateHits = ['intermediate', 'practical', 'real world', 'patterns', 'project'].filter((k) => t.includes(k)).length;

  if (advancedHits > beginnerHits && advancedHits >= intermediateHits) return 'advanced';
  if (intermediateHits > beginnerHits) return 'intermediate';
  return 'beginner';
}

function levelMatchScore(target, videoLevel) {
  const map = { beginner: 1, intermediate: 2, advanced: 3 };
  const t = map[target] || 1;
  const v = map[videoLevel] || 1;
  const diff = Math.abs(t - v);
  if (diff === 0) return 1;
  if (diff === 1) return 0.65;
  return 0.2;
}

function qualityScore(video) {
  const views = Number(video.viewCount || 0);
  const likes = Number(video.likeCount || 0);
  const logViews = Math.log10(views + 1) / 7;
  const likeRatio = views > 0 ? Math.min(1, likes / views * 20) : 0;

  let freshness = 0.5;
  if (video.publishedAt) {
    const months = Math.max(0, (Date.now() - new Date(video.publishedAt).getTime()) / (1000 * 60 * 60 * 24 * 30));
    freshness = Math.max(0.2, 1 - months / 72);
  }

  // Strict penalty for non-educational meta content (buying guides, reviews, unboxings, etc)
  const text = `${video.title || ''} ${video.description || ''}`.toLowerCase();
  let educationalPenalty = 1;
  
  if (text.match(/\b(buy|buying guide|review|unboxing|worth it|tier list|reaction|vs|versus)\b/i)) {
    educationalPenalty = 0.05; // Drop score to near zero
  } else if (text.includes('#shorts') || text.includes('youtube shorts')) {
    educationalPenalty = 0.01; // Completely ban YouTube Shorts
  } else if (!text.match(/\b(tutorial|lesson|course|learn|how to|guide|explained|masterclass)\b/i)) {
    educationalPenalty = 0.7; // Slight penalty if no educational keywords
  }

  // Cap the logViews so massive viral videos don't overpower relevance
  const cappedLogViews = Math.min(logViews, 1.0);

  return (0.45 * cappedLogViews + 0.25 * likeRatio + 0.3 * freshness) * educationalPenalty;
}

function scoreCandidates(candidates, topic, difficulty, profile, style = null) {
  const topicTokens = toTokens(topic);
  const essentialTokens = profile.essential.map((e) => toTokens(e)).flat();

  return candidates.map((video) => {
    const text = `${video.title || ''} ${video.description || ''} ${(video.tags || []).join(' ')}`;
    const textTokens = toTokens(text);

    const topicRel = jaccard(topicTokens, textTokens);

    const matchedConcepts = profile.essential.filter((concept) => {
      const cTokens = toTokens(concept);
      return cTokens.some((t) => textTokens.includes(t));
    });

    const coverage = profile.essential.length ? matchedConcepts.length / profile.essential.length : 0;
    const estimatedLevel = estimateLevelFromText(text);
    const levelScore = levelMatchScore(String(difficulty || 'beginner').toLowerCase(), estimatedLevel);
    const quality = qualityScore(video);

    const durationMinutes = video.durationMinutes || 12;
    
    // Completely ban YouTube Shorts (< 2 mins) and penalize long compendiums
    let tooShortPenalty = 1;
    if (durationMinutes < 2) tooShortPenalty = 0.01; // Ban Shorts
    else if (durationMinutes < 4) tooShortPenalty = 0.5; // Heavy penalty for super short videos

    let tooLongPenalty = 1;
    if (durationMinutes > 120) tooLongPenalty = 0.1;
    else if (durationMinutes > 60) tooLongPenalty = 0.4;
    else if (durationMinutes > 40) tooLongPenalty = 0.7;

    // Reject "full course" or "bootcamp" compendiums because this is a step-by-step roadmap
    if (text.match(/\b(full course|complete course|bootcamp|\d+\s*hours?|crash course)\b/i)) {
      tooLongPenalty *= 0.1;
    }

    // Small bonus if video text matches the user's stated learning style keywords
    const styleKeywords = {
      visual: ['visual', 'diagram', 'demo', 'animation'],
      auditory: ['explained', 'discussion', 'podcast'],
      reading: ['in depth', 'detailed', 'guide', 'documentation'],
      kinesthetic: ['hands-on', 'project', 'practical', 'build']
    }[String(style || '').toLowerCase()] || [];
    const styleMatch = styleKeywords.some((kw) => text.includes(kw)) ? 1 : 0;

    // Give massive weight (0.6) to topic relevance so titles must match the topic. Reduce generic quality (views) to 0.1
    // Style match gets a small 0.05 nudge — enough to break ties toward the user's preference without overriding relevance
    const finalScore = ((0.57 * topicRel) + (0.2 * coverage) + (0.1 * levelScore) + (0.08 * quality) + (0.05 * styleMatch)) * tooShortPenalty * tooLongPenalty;

    return {
      ...video,
      estimatedLevel,
      matchedConcepts,
      topicRel,
      coverage,
      levelScore,
      quality,
      finalScore,
      durationMinutes,
      _tokens: textTokens
    };
  });
}

function mmrSelect(scored, count = 20, lambda = 0.75) {
  const selected = [];
  const pool = [...scored].sort((a, b) => b.finalScore - a.finalScore);

  while (selected.length < count && pool.length > 0) {
    let bestIndex = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[i];
      let diversityPenalty = 0;

      if (selected.length > 0) {
        const sims = selected.map((s) => jaccard(candidate._tokens, s._tokens));
        diversityPenalty = Math.max(...sims);
      }

      const mmr = lambda * candidate.finalScore - (1 - lambda) * diversityPenalty;
      if (mmr > bestScore) {
        bestScore = mmr;
        bestIndex = i;
      }
    }

    selected.push(pool.splice(bestIndex, 1)[0]);
  }

  return selected;
}

function selectWithinBudget(candidates, profile, budget) {
  const selected = [];
  let used = 0;

  // Phase 1: ensure concept coverage by selecting best per concept.
  for (const concept of profile.essential) {
    const best = candidates
      .filter((c) => !selected.find((s) => s.videoId === c.videoId))
      .filter((c) => c.matchedConcepts.includes(concept))
      .sort((a, b) => b.finalScore - a.finalScore)[0];

    if (!best) continue;
    if (used + best.durationMinutes <= budget.maxMinutes) {
      selected.push(best);
      used += best.durationMinutes;
    }
  }

  // Phase 2: fill with highest score-per-minute.
  const remaining = candidates
    .filter((c) => !selected.find((s) => s.videoId === c.videoId))
    .sort((a, b) => (b.finalScore / Math.max(6, b.durationMinutes)) - (a.finalScore / Math.max(6, a.durationMinutes)));

  for (const c of remaining) {
    if (used + c.durationMinutes > budget.maxMinutes) continue;
    selected.push(c);
    used += c.durationMinutes;
    if (used >= budget.minMinutes) break;
  }

  return { selected, usedMinutes: used };
}

function orderByPrerequisites(videos, profile) {
  if (videos.length <= 1) return videos;

  const conceptOwner = new Map();
  for (const v of videos) {
    for (const c of v.matchedConcepts) {
      if (!conceptOwner.has(c)) conceptOwner.set(c, v.videoId);
    }
  }

  const indegree = new Map(videos.map((v) => [v.videoId, 0]));
  const edges = new Map(videos.map((v) => [v.videoId, new Set()]));

  for (const v of videos) {
    for (const concept of v.matchedConcepts) {
      const prereqs = profile.prerequisites[concept] || [];
      for (const p of prereqs) {
        const owner = conceptOwner.get(p);
        if (owner && owner !== v.videoId && !edges.get(owner).has(v.videoId)) {
          edges.get(owner).add(v.videoId);
          indegree.set(v.videoId, indegree.get(v.videoId) + 1);
        }
      }
    }
  }

  const queue = videos
    .filter((v) => indegree.get(v.videoId) === 0)
    .sort((a, b) => b.finalScore - a.finalScore);

  const ordered = [];
  while (queue.length > 0) {
    const node = queue.shift();
    ordered.push(node);
    for (const nei of edges.get(node.videoId)) {
      indegree.set(nei, indegree.get(nei) - 1);
      if (indegree.get(nei) === 0) {
        const video = videos.find((v) => v.videoId === nei);
        if (video) queue.push(video);
      }
    }
    queue.sort((a, b) => b.finalScore - a.finalScore);
  }

  if (ordered.length !== videos.length) {
    return [...videos].sort((a, b) => b.finalScore - a.finalScore);
  }

  return ordered;
}

function buildModules(ordered) {
  if (ordered.length === 0) return [];
  const chunk = Math.max(2, Math.ceil(ordered.length / 3));
  const modules = [
    { title: 'Foundation', description: 'Core concepts and base skills', lessons: ordered.slice(0, chunk) },
    { title: 'Application', description: 'Practical implementation and patterns', lessons: ordered.slice(chunk, chunk * 2) },
    { title: 'Mastery', description: 'Advanced usage and real-world integration', lessons: ordered.slice(chunk * 2) }
  ].filter((m) => m.lessons.length > 0);

  return modules.map((m, i) => ({
    module: i + 1,
    title: m.title,
    description: m.description,
    lessons: m.lessons
  }));
}

async function enrichMetadata(videos, maxEnrich = 90) {
  const slice = videos.slice(0, maxEnrich);
  const enriched = [];

  for (const v of slice) {
    try {
      const meta = await getVideoMetadata(v.videoId);
      enriched.push({
        ...v,
        ...meta,
        videoId: v.videoId,
        durationMinutes: parseDurationToMinutes(meta.duration)
      });
    } catch (error) {
      enriched.push({ ...v, durationMinutes: 12 });
    }
  }

  // Keep non-enriched candidates as fallback
  for (const v of videos.slice(maxEnrich)) {
    enriched.push({ ...v, durationMinutes: 12 });
  }

  return enriched;
}

async function getCandidateVideos(topic, difficulty, limit = 60) {
  const queries = buildSearchQueries(topic, difficulty);
  const perQuery = Math.max(8, Math.ceil(limit / queries.length));

  const all = [];
  for (const q of queries) {
    const results = await searchYouTubeVideos(q, perQuery);
    all.push(...results);
  }

  const deduped = Array.from(new Map(all.map((v) => [v.videoId, v])).values());
  return deduped.slice(0, limit);
}

async function getCandidateVideosFromTopics(topic, difficulty, learningTopics, limit = 90, userProfile = {}) {
  const level = String(difficulty || 'beginner').toLowerCase();
  const queryPool = [];
  const baseNegations = "-review -buying -unboxing -reaction";

  // Reduce to exactly ONE highly precise query per topic to strictly conserve YouTube API quota for massive roadmaps
  for (const subtopic of learningTopics) {
    queryPool.push({ query: `${subtopic} ${topic} tutorial ${baseNegations}`, sourceTopic: subtopic });
  }

  for (const q of buildSearchQueries(topic, difficulty, userProfile.style, userProfile.profileType)) {
    queryPool.push({ query: q, sourceTopic: null });
  }

  const uniqueQueries = [];
  const seen = new Set();
  for (const item of queryPool) {
    const q = String(item.query || '').trim();
    if (!q || seen.has(q)) continue;
    seen.add(q);
    uniqueQueries.push({ query: q, sourceTopic: item.sourceTopic || null });
    // Removed arbitrary cutoff to ensure ALL topics are searched
  }

  const perQuery = Math.max(4, Math.ceil(limit / uniqueQueries.length));
  const all = [];

  for (const item of uniqueQueries) {
    const videos = await searchYouTubeVideos(item.query, perQuery, {
      videoDuration: 'medium', // Forces 4-20 min videos (Guarantees NO SHORTS)
      requireCaptions: false,
      order: 'relevance'
    });
    all.push(...videos.map((v) => ({ ...v, sourceTopic: item.sourceTopic })));
  }

  const dedupedMap = new Map();
  for (const v of all) {
    const existing = dedupedMap.get(v.videoId);
    if (!existing) {
      dedupedMap.set(v.videoId, v);
      continue;
    }
    // Prefer preserving a candidate that carries a sourceTopic hint.
    if (!existing.sourceTopic && v.sourceTopic) {
      dedupedMap.set(v.videoId, { ...existing, sourceTopic: v.sourceTopic });
    }
  }

  const deduped = Array.from(dedupedMap.values());
  return deduped.slice(0, limit);
}

function topicRelevanceScore(video, learningTopic = '') {
  const topicTokens = toTokens(learningTopic);
  if (topicTokens.length === 0) return 0;

  const titleTokens = toTokens(video.title || '');
  const text = `${video.title || ''} ${video.description || ''}`.toLowerCase();
  
  // Calculate how many topic tokens are in the video TITLE
  let titleMatchCount = 0;
  for (const t of topicTokens) {
    if (titleTokens.includes(t)) titleMatchCount++;
  }
  const titleRel = titleMatchCount / topicTokens.length; // 1.0 if all topic words are in the title

  // Bonus if exact topic phrase is in title or description
  const exactMatch = text.includes(learningTopic.toLowerCase()) ? 0.3 : 0;

  const conceptRel = (video.matchedConcepts || []).some((c) => {
    const ct = toTokens(c);
    return ct.some((t) => topicTokens.includes(t));
  }) ? 0.2 : 0;

  const sourceBoost = video.sourceTopic && (video.sourceTopic === learningTopic) ? 0.4 : 0;
  
  return (titleRel * 0.8) + exactMatch + conceptRel + sourceBoost;
}

function selectTopicFirstPath(candidates, learningTopics, budget) {
  const selected = [];
  const usedIds = new Set();
  let usedMinutes = 0;

  // STRICT RULE: Exactly ONE best video per planned topic, in topic order.
  for (const plannedTopic of learningTopics) {
    const best = candidates
      .filter((c) => !usedIds.has(c.videoId))
      .map((c) => ({
        ...c,
        _topicRel: topicRelevanceScore(c, plannedTopic)
      }))
      .filter((c) => c._topicRel > 0)
      .sort((a, b) => {
        if (b._topicRel !== a._topicRel) return b._topicRel - a._topicRel;
        return b.finalScore - a.finalScore;
      })[0];

    if (!best) continue;

    selected.push({ ...best, assignedTopic: plannedTopic });
    usedIds.add(best.videoId);
    usedMinutes += best.durationMinutes;
  }

  // We no longer try to arbitrarily stuff duplicate topics just to meet the time budget.
  // The roadmap is generated long enough to naturally fulfill it.

  return { selected, usedMinutes };
}

function orderByTopicSequence(videos, learningTopics) {
  if (!Array.isArray(videos) || videos.length <= 1) return videos;
  const indexMap = new Map(learningTopics.map((t, i) => [String(t || '').toLowerCase(), i]));

  return [...videos].sort((a, b) => {
    const ai = indexMap.has(String(a.assignedTopic || '').toLowerCase())
      ? indexMap.get(String(a.assignedTopic || '').toLowerCase())
      : Number.MAX_SAFE_INTEGER;
    const bi = indexMap.has(String(b.assignedTopic || '').toLowerCase())
      ? indexMap.get(String(b.assignedTopic || '').toLowerCase())
      : Number.MAX_SAFE_INTEGER;

    if (ai !== bi) return ai - bi;
    return (b.finalScore || 0) - (a.finalScore || 0);
  });
}

// Map video concepts to closest learning topic
function findBestMatchingTopic(videoTitle, concepts, learningTopics) {
  if (!learningTopics || learningTopics.length === 0) return null;
  
  const videoTokens = toTokens(videoTitle);
  let bestTopic = null;
  let bestScore = 0;

  for (const topic of learningTopics) {
    const topicTokens = toTokens(topic);
    const titleMatch = jaccard(videoTokens, topicTokens);
    const conceptMatch = concepts.some(c => toTokens(c).some(t => topicTokens.includes(t))) ? 0.5 : 0;
    const score = titleMatch * 0.7 + conceptMatch * 0.3;
    
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  // If no good match found, assign first topic (fallback)
  return bestTopic || (learningTopics.length > 0 ? learningTopics[0] : null);
}

function formatFinalVideos(ordered, learningTopics = []) {
  return ordered.map((v, idx) => ({
    id: String(idx + 1),
    order: idx + 1,
    youtubeId: v.videoId,
    title: v.title,
    duration: `${v.durationMinutes} min`,
    estimatedMinutes: v.durationMinutes,
    description: v.description,
    channelTitle: v.channelTitle,
    thumbnailUrl: v.thumbnailUrl,
    difficulty: v.estimatedLevel,
    concepts: v.matchedConcepts,
    coversTopic: v.assignedTopic || findBestMatchingTopic(v.title, v.matchedConcepts, learningTopics),
    rationale: `Selected for relevance, level match, and concept progression. Covers: ${v.matchedConcepts.slice(0, 3).join(', ') || 'core topic concepts'}`,
    score: Number(v.finalScore.toFixed(4))
  }));
}

async function buildPersonalizedCourse(topic, difficulty = 'beginner', duration = '4-6 hours', personalizationProfile = {}) {
  const { pace = 'medium', style = 'visual', profileType = null } = personalizationProfile || {};

  const profile = getTopicProfile(topic, difficulty);
  const budget = parseBudget(duration);
  const topicPlan = await buildLearningTopics(topic, difficulty, duration, personalizationProfile);
  const learningTopics = topicPlan.topics;

  // Dynamically set the essential concepts to the AI-generated syllabus 
  // so the video selection algorithm scores them based on actual roadmap topics
  profile.essential = learningTopics;

  let candidates = await getCandidateVideosFromTopics(topic, difficulty, learningTopics, 96, { style, profileType });
  if (candidates.length < 20) {
    const fallbackCandidates = await getCandidateVideos(topic, difficulty, 64);
    candidates = Array.from(new Map([...candidates, ...fallbackCandidates].map((v) => [v.videoId, v])).values());
  }

  const enriched = await enrichMetadata(candidates, 60);
  const scored = scoreCandidates(enriched, topic, difficulty, profile, style);
  const diverseTop = mmrSelect(scored, 28, 0.75);

  // Always prioritize exactly one video per planned topic in exact topic order.
  let { selected, usedMinutes } = selectTopicFirstPath(scored, learningTopics, budget);

  // If we missed topics and have room, use diverse high scorers to fill the gaps
  // ONLY for missing topics. We do NOT want to duplicate topics anymore.
  const coveredTopics = new Set(selected.map(s => s.assignedTopic));
  const remaining = diverseTop
    .filter((c) => !selected.find((s) => s.videoId === c.videoId))
    .sort((a, b) => b.finalScore - a.finalScore);

  for (const candidate of remaining) {
    const inferredTopic = candidate.sourceTopic
      || findBestMatchingTopic(candidate.title, candidate.matchedConcepts, learningTopics);
    
    // Only assign it if it maps to a topic we haven't covered yet
    if (inferredTopic && !coveredTopics.has(inferredTopic)) {
      selected.push({ ...candidate, assignedTopic: inferredTopic });
      coveredTopics.add(inferredTopic);
      usedMinutes += candidate.durationMinutes;
    }
  }

  const ordered = orderByTopicSequence(selected, learningTopics);
  const videos = formatFinalVideos(ordered, learningTopics);
  const learningPath = buildModules(videos);

  const coveredTopicSet = new Set(
    videos
      .map((v) => String(v.coversTopic || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const missingTopics = learningTopics.filter((t) => !coveredTopicSet.has(String(t || '').trim().toLowerCase()));

  const totalMinutes = videos.reduce((sum, v) => sum + (v.estimatedMinutes || 0), 0);

  return {
    title: `Complete ${topic} Course - ${String(difficulty).charAt(0).toUpperCase() + String(difficulty).slice(1)} Level`,
    description: `A curated ${difficulty}-level learning path for ${topic}, optimized for concept coverage and time budget (${duration}).`,
    topic,
    difficulty,
    duration,
    totalLessons: videos.length,
    estimatedHours: `${(totalMinutes / 60).toFixed(1)} hours`,
    videos,
    learningPath,
    roadmap: {
      prerequisites: learningTopics.slice(0, 3),
      outcomes: [
        `Understand essential ${topic} concepts for ${difficulty} level`,
        `Follow a prerequisite-safe ordered learning path`,
        `Build practical understanding within the chosen time budget`
      ]
    },
    metadata: {
      generatedBy: 'Hybrid Retrieval + Ranking + Prerequisite Sequencing',
      generatedAt: new Date().toISOString(),
      personalization: { pace, style, profileType },
      algorithm: {
        retrieval: 'query expansion + YouTube search',
        ranking: 'hybrid weighted score + MMR diversity',
        sequencing: 'concept prerequisite topological order',
        budgeting: 'coverage-first + score/min fill'
      },
      candidateCount: candidates.length,
      selectedCount: videos.length,
      usedMinutes,
      budgetMinutes: budget,
      plannedTopics: learningTopics,
      topicFlow: {
        source: topicPlan.source,
        model: topicPlan.model,
        error: topicPlan.error || null
      },
      topicCoverage: {
        coveredCount: learningTopics.length - missingTopics.length,
        totalTopics: learningTopics.length,
        coverageRatio: learningTopics.length ? Number(((learningTopics.length - missingTopics.length) / learningTopics.length).toFixed(3)) : 1,
        missingTopics
      }
    },
    warnings: missingTopics.length
      ? [{
          code: 'MISSING_TOPIC_VIDEOS',
          message: `Could not find videos for ${missingTopics.length} planned topic(s).`,
          missingTopics
        }]
      : []
  };
}

module.exports = {
  buildPersonalizedCourse
};