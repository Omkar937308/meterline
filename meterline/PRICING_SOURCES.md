# Meterline – Pricing Sources

## 1. Overview

Meterline uses publicly available model pricing data to estimate and compare the costs of different AI models.

The backend retrieves model pricing information from LiteLLM's public model pricing database.

## 2. Primary Pricing Source

**Source:** LiteLLM Model Pricing Database

**Repository:** https://github.com/BerriAI/litellm

**Raw Pricing Data:**
https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json

The database provides information about supported AI models, providers, input pricing, output pricing, and model capabilities.

## 3. Data Retrieval

Meterline's Express.js backend fetches pricing data from the LiteLLM JSON source.

API endpoint:

`GET /api/pricing`

The backend processes the source data and returns normalized model information to the frontend.

## 4. Pricing Data Processing

The backend performs the following operations:

- Identifies the AI developer.
- Extracts model and provider information.
- Reads input and output token prices.
- Filters unsupported model types.
- Rejects missing, negative, or invalid pricing values.
- Normalizes pricing information for frontend calculations.

## 5. Caching Strategy

Meterline currently uses an in-memory caching mechanism.

- Cache duration: 5 minutes.
- Pricing data is reused while the cache is valid.
- Concurrent fetches are deduplicated.
- Stale cached data can be returned if a refresh fails and previously fetched data is available.

This reduces unnecessary external requests and improves API response performance.

## 6. Pricing Calculation

Meterline estimates model costs using token-based pricing.

**Estimated Input Cost:**

`(Input Tokens / 1,000,000) × Input Price per Million Tokens`

**Estimated Output Cost:**

`(Output Tokens / 1,000,000) × Output Price per Million Tokens`

**Estimated Total Cost:**

`Input Cost + Output Cost`

The workload estimate also considers monthly request volume and applicable optimization assumptions.

## 7. Pricing Accuracy and Limitations

- Pricing data depends on the external LiteLLM database.
- Provider prices may change without notice.
- Actual API billing can differ due to provider-specific charges, discounts, caching, and other factors.
- Estimates are intended for comparison and planning, not guaranteed billing amounts.
- Pricing availability and model coverage depend on the external source.

## 8. Future Improvements

- Add additional verified pricing sources.
- Track historical pricing changes.
- Display the last successful pricing update time.
- Add automated pricing consistency checks.
- Support currency conversion where required.

## 9. Conclusion

Meterline currently uses LiteLLM as its primary public model pricing source. Its backend fetches, validates, normalizes, and temporarily caches pricing data to support AI model cost comparisons.