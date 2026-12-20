
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');


const app = express();
const PORT = process.env.PORT || 5000;

const supabase =
  process.env.SUPABASE_URL &&
  process.env.SUPABASE_SECRET_KEY
    ? createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SECRET_KEY
      )
    : null;

app.use(express.json({ limit: '10kb' }));

// CORS configuration
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Origin not allowed by CORS'));
  }
}));

// Simple in-memory rate limiter
const requestTracker = new Map();

app.use((req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxRequests = 100;

  let record = requestTracker.get(ip);

  if (!record || now - record.start > windowMs) {
    record = { start: now, count: 0 };
  }

  record.count++;
  requestTracker.set(ip, record);

  if (record.count > maxRequests) {
    return res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again later.'
    });
  }

  next();
});

// Developer identification
function identifyDeveloper(modelName) {
  const model = String(modelName || '').toLowerCase();

  const developers = [
    { name: 'OpenAI', keywords: ['gpt-', 'gpt/', 'chatgpt', 'o1-', 'o3-', 'o4-', 'openai/'] },
    { name: 'Google', keywords: ['gemini', 'gemma', 'google/'] },
    { name: 'Anthropic', keywords: ['claude', 'anthropic/'] },
    { name: 'DeepSeek', keywords: ['deepseek'] },
    { name: 'Meta', keywords: ['llama', 'meta-llama'] },
    { name: 'Mistral AI', keywords: ['mistral', 'mixtral', 'codestral', 'ministral'] },
    { name: 'Alibaba', keywords: ['qwen', 'qwq'] },
    { name: 'Cohere', keywords: ['cohere', 'command-r', 'command-a'] },
    { name: 'xAI', keywords: ['grok', 'xai/'] },
    { name: 'Amazon', keywords: ['amazon.nova', 'nova-', 'titan'] },
    { name: 'Moonshot AI', keywords: ['kimi', 'moonshot'] },
    { name: 'Zhipu AI', keywords: ['glm-', 'chatglm', 'zai/'] },
    { name: 'MiniMax', keywords: ['minimax'] },
    { name: 'Baidu', keywords: ['ernie'] },
    { name: 'ByteDance', keywords: ['doubao', 'bytedance/'] },
    { name: 'AI21 Labs', keywords: ['jamba', 'j2-', 'ai21'] },
    { name: 'IBM', keywords: ['granite'] },
    { name: 'Microsoft', keywords: ['phi-', 'phi/'] },
    { name: 'NVIDIA', keywords: ['nemotron'] },
    { name: 'TII', keywords: ['falcon-'] }
  ];

  const match = developers.find(item =>
    item.keywords.some(keyword => model.includes(keyword))
  );

  return match ? match.name : 'Other';
}

// Validate model pricing
function isAllowedModel(name, details) {
  if (!name || typeof name !== 'string') return false;

  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return false;
  }

  const mode = String(details.mode || '').trim().toLowerCase();

  if (!['chat', 'completion'].includes(mode)) {
    return false;
  }

  if (
    details.supports_audio_input === true ||
    details.supports_audio_output === true
  ) {
    return false;
  }

  const inputPrice = Number(details.input_cost_per_token);
  const outputPrice = Number(details.output_cost_per_token);

  if (
    details.input_cost_per_token == null ||
    details.output_cost_per_token == null ||
    !Number.isFinite(inputPrice) ||
    !Number.isFinite(outputPrice) ||
    inputPrice < 0 ||
    outputPrice < 0
  ) {
    return false;
  }

  if (inputPrice === 0 && outputPrice === 0) {
    return false;
  }

  return true;
}

// Pricing cache
const CACHE_DURATION = 5 * 60 * 1000;
let pricingCache = null;
let cacheTimestamp = 0;
let fetchInProgress = null;

const PRICING_URL =
  'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json';

// Fetch and process live pricing
async function getPricingData() {
  const now = Date.now();

  if (pricingCache && now - cacheTimestamp < CACHE_DURATION) {
    return {
      data: pricingCache,
      cached: true
    };
  }

  if (fetchInProgress) {
    return fetchInProgress;
  }

  fetchInProgress = (async () => {
    try {
      const response = await fetch(PRICING_URL, {
        signal: AbortSignal.timeout(15000),
        headers: {
          Accept: 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Pricing source returned HTTP ${response.status}`);
      }

      const data = await response.json();

      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('Invalid pricing data received');
      }

      const allowedEntries = Object.entries(data).filter(
        ([name, details]) => isAllowedModel(name, details)
      );

      const models = allowedEntries.map(([name, details]) => ({
        model: name,
        provider: details.litellm_provider || 'Unknown',
        developer: identifyDeveloper(name),
        mode: details.mode || 'chat',

        inputPrice: Number(details.input_cost_per_token),
        outputPrice: Number(details.output_cost_per_token),

        supportsPromptCaching:
          details.supports_prompt_caching === true,

        cacheReadPrice:
          details.cache_read_input_token_cost != null &&
          Number.isFinite(Number(details.cache_read_input_token_cost)) &&
          Number(details.cache_read_input_token_cost) >= 0
            ? Number(details.cache_read_input_token_cost)
            : null,

        cacheCreationPrice:
          details.cache_creation_input_token_cost != null &&
          Number.isFinite(Number(details.cache_creation_input_token_cost)) &&
          Number(details.cache_creation_input_token_cost) >= 0
            ? Number(details.cache_creation_input_token_cost)
            : null,

        batchInputPrice:
          details.input_cost_per_token_batches != null &&
          Number.isFinite(Number(details.input_cost_per_token_batches)) &&
          Number(details.input_cost_per_token_batches) >= 0
            ? Number(details.input_cost_per_token_batches)
            : null,

        batchOutputPrice:
          details.output_cost_per_token_batches != null &&
          Number.isFinite(Number(details.output_cost_per_token_batches)) &&
          Number(details.output_cost_per_token_batches) >= 0
            ? Number(details.output_cost_per_token_batches)
            : null,

        currency: 'USD',
        unit: 'per token'
      }));

      const result = {
        success: true,
        totalModels: models.length,
        totalProviders: new Set(models.map(item => item.provider)).size,
        totalDevelopers: new Set(models.map(item => item.developer)).size,
        models
      };

      pricingCache = result;
      cacheTimestamp = Date.now();

      console.log(`Pricing updated: ${models.length} models`);

      return {
        data: result,
        cached: false
      };

    } catch (error) {
      console.error('Pricing Fetch Error:', error.message);

      // Use previously saved pricing if source is temporarily unavailable
      if (pricingCache) {
        return {
          data: pricingCache,
          cached: true,
          stale: true
        };
      }

      throw error;

    } finally {
      fetchInProgress = null;
    }
  })();

  return fetchInProgress;
}

// Health endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Meterline Backend is Running!',
    status: 'healthy'
  });
});

// Pricing endpoint
app.get('/api/pricing', async (req, res) => {
  try {
    const result = await getPricingData();

    res.set('Cache-Control', 'public, max-age=300');

    res.json({
      ...result.data,
      cached: result.cached,
      stale: result.stale || false
    });

  } catch (error) {
    console.error('Pricing API Error:', error);

    res.status(503).json({
      success: false,
      message: 'Unable to fetch live pricing. Please try again later.'
    });
  }
});
// Save lead to Supabase
app.post('/api/leads', async (req, res) => {
  try {
    const {
      name,
      email,
      company,
      monthly_ai_spend,
      workload
    } = req.body;


    if (!supabase) {
  return res.status(503).json({
    success: false,
    message: 'Supabase is not configured'
  });
}

    // Validate required fields
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid name is required'
      });
    }

    if (
      typeof email !== 'string' ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid email is required'
      });
    }

    if (
      company != null &&
      (typeof company !== 'string' || company.length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid company name'
      });
    }

    if (
      monthly_ai_spend != null &&
      (
        !Number.isFinite(Number(monthly_ai_spend)) ||
        Number(monthly_ai_spend) < 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid monthly AI spend'
      });
    }

    if (
      workload != null &&
      (
        typeof workload !== 'object' ||
        Array.isArray(workload)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid workload data'
      });
    }

    const { data, error } = await supabase
      .from('leads')
      .insert([{
        name: name.trim(),
        email: email.trim().toLowerCase(),
        company: company?.trim() || null,
        monthly_ai_spend:
          monthly_ai_spend == null
            ? null
            : Number(monthly_ai_spend),
        workload: workload || null
      }])
      .select('id')
      .single();

    if (error) {
      console.error('Supabase Lead Error:', error.message);
      return res.status(500).json({
        success: false,
        message: 'Unable to save lead'
      });
    }

    res.status(201).json({
      success: true,
      message: 'Lead saved successfully',
      leadId: data.id
    });

  } catch (error) {
    console.error('Lead API Error:', error.message);

    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Unknown route
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'API route not found'
  });
});

// Error handler
app.use((error, req, res, next) => {
  console.error('Server Error:', error.message);

  res.status(500).json({
    success: false,
    message: 'Internal server error'
  });
});
// Export functions for automated testing
module.exports = {
  app,
  identifyDeveloper,
  isAllowedModel
};

// Start server only when this file is run directly
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Meterline server running on http://localhost:${PORT}`);
  });
}