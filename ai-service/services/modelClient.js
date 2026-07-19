const PrimarySDK = require('groq-sdk');
const { GoogleGenerativeAI: BackupSDK } = require('@google/generative-ai');
const axios = require('axios');
const apiKeyRotator = require('../config/apiKeyRotator');

const DEFAULT_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
const DEFAULT_BACKUP_MODEL = 'gemini-2.5-flash';
const DEFAULT_OPENROUTER_MODEL = 'meta-llama/llama-3.3-70b-instruct:free';

const OPENROUTER_FREE_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'nousresearch/hermes-3-llama-3.1-405b:free',
  'google/gemma-4-31b-it:free',
  'nvidia/llama-3.1-nemotron-70b-instruct:free',
  'qwen/qwen3-next-80b-a3b-instruct:free'
];

function getPrimaryModel() {
  return String(process.env.PRIMARY_MODEL || '').trim() || DEFAULT_PRIMARY_MODEL;
}

function getBackupModel() {
  return String(process.env.BACKUP_MODEL || '').trim() || DEFAULT_BACKUP_MODEL;
}

function getOpenRouterModel() {
  return String(process.env.OPENROUTER_MODEL || '').trim() || DEFAULT_OPENROUTER_MODEL;
}

function shouldMarkKeyAsFailed(error) {
  const msg = (error?.message || '').toLowerCase();
  return error?.status === 429 || msg.includes('rate limit') || msg.includes('quota');
}

async function chatPrimary({ systemPrompt, userPrompt, temperature = 0.7, maxTokens = 2000 }) {
  const apiKey = apiKeyRotator.getPrimaryKey();
  const client = new PrimarySDK({ apiKey });
  const model = getPrimaryModel();

  try {
    const completion = await client.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature,
      max_tokens: maxTokens
    });

    return completion.choices[0]?.message?.content || '';
  } catch (error) {
    if (shouldMarkKeyAsFailed(error)) {
      apiKeyRotator.markPrimaryKeyFailed(apiKey);
    }
    throw error;
  }
}

async function chatBackup({ systemPrompt, userPrompt, temperature = 0.7, maxTokens = 2000 }) {
  const apiKey = apiKeyRotator.getBackupKey();
  const client = new BackupSDK(apiKey);
  const modelName = getBackupModel();

  try {
    const model = client.getGenerativeModel({
      model: modelName
    });

    const result = await model.generateContent([
      `System Instructions:\n${systemPrompt}`,
      `User Prompt:\n${userPrompt}`
    ]);

    const text = result?.response?.text?.() || '';
    return text;
  } catch (error) {
    if (shouldMarkKeyAsFailed(error)) {
      apiKeyRotator.markBackupKeyFailed(apiKey);
    }
    throw error;
  }
}

async function chatOpenRouter({ systemPrompt, userPrompt, temperature = 0.7, maxTokens = 2000 }) {
  const apiKey = apiKeyRotator.getOpenRouterKey();
  const envModel = getOpenRouterModel();
  
  // Build fallback list prioritizing the chosen model
  const modelQueue = [envModel, ...OPENROUTER_FREE_MODELS.filter(m => m !== envModel)];
  let lastError;

  for (const model of modelQueue) {
    try {
      const response = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature,
        max_tokens: maxTokens
      }, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:5173',
          'X-Title': 'yt_study_ai_service'
        }
      });

      return response.data.choices[0]?.message?.content || '';
    } catch (error) {
      console.warn(`⚠️ OpenRouter model ${model} failed:`, error?.message);
      lastError = error;
      
      // Stop trying if the API key itself is unauthorized
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        break;
      }
      // Otherwise loop to the next free model...
    }
  }

  if (shouldMarkKeyAsFailed(lastError)) {
    apiKeyRotator.markOpenRouterKeyFailed(apiKey);
  }
  throw lastError || new Error('All OpenRouter fallback models failed');
}

async function chatWithFallback({ systemPrompt, userPrompt, temperature = 0.7, maxTokens = 2000 }) {
  const errors = [];

  try {
    const text = await chatPrimary({ systemPrompt, userPrompt, temperature, maxTokens });
    return { text, source: 'primary', model: getPrimaryModel() };
  } catch (error) {
    errors.push({ source: 'primary', error: error?.message || 'Unknown error' });
    console.warn('⚠️ Primary model call failed:', error?.message || 'Unknown error');
  }

  const openRouterAvailable = apiKeyRotator.getStats().openrouter.available > 0;
  if (openRouterAvailable) {
    try {
      const text = await chatOpenRouter({ systemPrompt, userPrompt, temperature, maxTokens });
      return { text, source: 'openrouter', model: getOpenRouterModel() };
    } catch (error) {
      errors.push({ source: 'openrouter', error: error?.message || 'Unknown error' });
      console.warn('⚠️ OpenRouter model call failed:', error?.message || 'Unknown error');
    }
  }

  const backupAvailable = apiKeyRotator.getStats().backup.available > 0;
  if (backupAvailable) {
    try {
      const text = await chatBackup({ systemPrompt, userPrompt, temperature, maxTokens });
      return { text, source: 'backup', model: getBackupModel() };
    } catch (error) {
      errors.push({ source: 'backup', error: error?.message || 'Unknown error' });
      console.warn('⚠️ Backup model call failed:', error?.message || 'Unknown error');
    }
  }

  throw new Error(`All models failed. Errors: ${JSON.stringify(errors)}`);
}

module.exports = {
  chatWithFallback
};