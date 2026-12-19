
# Meterline – System Architecture

## 1. Project Overview

Meterline is an AI Cost Optimization Platform designed to help businesses compare AI models, analyze API spending, and identify cost-effective alternatives.

The platform uses model pricing information to estimate monthly AI usage costs and recommend cheaper alternatives.

## 2. High-Level Architecture

```text
              USER
                |
                v
        REACT FRONTEND
                |
                v
        EXPRESS BACKEND
                |
                v
          PRICING API
                |
                v
       LITELLM MODEL DATA
                |
                v
       PRICING PROCESSOR
                |
                v
       NORMALIZED MODEL DATA
                |
                v
       COST COMPARISON ENGINE
                |
                v
       OPTIMIZATION RESULTS
```

## 3. Frontend Architecture

Technology: React, TypeScript, Vite, CSS.

Responsibilities:

- Collect AI workload information.
- Allow users to select AI developers and providers.
- Allow model selection.
- Collect monthly requests and token usage.
- Estimate monthly AI costs.
- Compare available models.
- Display cost-saving recommendations.
- Show model benchmarks and optimization results.

## 4. Backend Architecture

Technology: Node.js and Express.js.

Main file: `server/index.js`

Responsibilities:

- Fetch model pricing information.
- Process and validate model pricing.
- Identify AI model developers.
- Calculate provider and developer counts.
- Provide pricing information through REST API.
- Cache pricing data for five minutes.
- Apply basic request rate limiting.
- Handle API errors.

## 5. Pricing Data Source

Source: LiteLLM Model Pricing Database.

Source URL:

https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json

The backend processes supported chat and completion models.

Pricing fields include:

- Input token price
- Output token price
- Prompt caching support
- Cache read pricing
- Cache creation pricing
- Batch input pricing
- Batch output pricing

All normalized model prices are represented in USD per token.

## 6. API Endpoints

### GET /

Health-check endpoint.

Example response:

```json
{
  "success": true,
  "message": "Meterline Backend is Running!",
  "status": "healthy"
}
```

### GET /api/pricing

Returns normalized AI model pricing information.

Response includes:

- Total models
- Total providers
- Total developers
- Model pricing records
- Cache status

## 7. Cost Optimization Engine

The frontend uses pricing information and workload inputs to estimate AI spending.

Optimization opportunities include:

- Model switching
- Prompt caching
- Batch processing
- Cost comparison
- Alternative model recommendations

Results depend on the selected model, workload assumptions, and available pricing information.

## 8. Caching and Performance

The backend uses an in-memory cache with a five-minute expiration period.

Benefits:

- Reduces repeated external API requests.
- Improves pricing endpoint response time.
- Reduces unnecessary data fetching.
- Supports stale cached data when a refresh fails.

## 9. Security

Current backend protections:

- Restricted CORS origins.
- JSON request size limit.
- Basic in-memory IP rate limiting.
- Error handling.

Production deployment should additionally use persistent rate limiting, secure environment configuration, monitoring, and appropriate abuse protection.

## 10. Testing

Testing framework: Node.js built-in test runner.

Test command:

```bash
npm test
```

Current automated test coverage includes:

- Developer identification.
- Valid model pricing.
- Invalid pricing rejection.
- Unsupported model modes.
- Audio model rejection.
- Backend health endpoint.
- Unknown route handling.

14 automated tests currently pass.

## 11. Project Structure

```text
Meterline/
│
├── meterline/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
│
├── server/
│   ├── index.js
│   ├── index.test.js
│   └── package.json
│
├── README.md
└── ARCHITECTURE.md
```

## 12. Future Improvements

- Natural-language workload intake.
- Shareable optimization reports.
- Lead capture and report delivery.
- Advanced model routing.
- Persistent database integration.
- Automated pricing-source monitoring.
- Production-grade authentication and abuse protection.
