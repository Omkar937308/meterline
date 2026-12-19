# Meterline – Prompt Documentation

## 1. Overview

This document describes the prompt strategy planned for Meterline.

Meterline currently focuses on structured workload inputs and rule-based cost calculations. AI-powered natural-language workload intake is a planned improvement.

## 2. Prompt Design Goals

The planned natural-language intake should:

- Understand workload descriptions written in plain English.
- Extract relevant AI usage information.
- Convert descriptions into structured JSON.
- Identify missing or unclear values.
- Avoid inventing usage information.
- Allow users to review and edit extracted values.

## 3. Planned Workload Extraction Prompt

The following prompt is a proposed design for a future natural-language intake feature.

**System Prompt:**

You are a workload analysis assistant for Meterline, an AI model cost optimization platform.

Your task is to extract structured AI workload information from the user's description.

Extract only information explicitly provided by the user.

Do not invent missing values. Use null for unknown fields.

Return valid JSON only.

**Expected JSON Structure:**

```json
{
  "developer": null,
  "provider": null,
  "model": null,
  "monthlyRequests": null,
  "inputTokensPerRequest": null,
  "outputTokensPerRequest": null,
  "taskType": null,
  "qualityRequirement": null,
  "repeatedPrefixPercentage": null,
  "batchTrafficPercentage": null
}
```

## 4. Example User Input

"I use OpenAI models for customer support. I make around 100,000 requests every month. Each request contains approximately 1,000 input tokens and 500 output tokens. I need medium quality."

## 5. Expected Extraction

```json
{
  "developer": "OpenAI",
  "provider": null,
  "model": null,
  "monthlyRequests": 100000,
  "inputTokensPerRequest": 1000,
  "outputTokensPerRequest": 500,
  "taskType": "Customer support",
  "qualityRequirement": "Medium",
  "repeatedPrefixPercentage": null,
  "batchTrafficPercentage": null
}
```

## 6. Validation Requirements

Before using extracted values, the application should:

- Validate numeric fields.
- Reject negative values.
- Check percentage values are between 0 and 100.
- Ask users to confirm missing information.
- Allow manual editing before cost calculation.
- Never execute model recommendations based only on unverified extraction.

## 7. Current Implementation Status

Currently implemented:
- Structured workload input form.
- Manual workload configuration.
- Backend pricing retrieval.
- Cost estimation and model recommendations.

Planned:
- Natural-language workload extraction.
- AI-powered structured JSON generation.
- Editable extraction preview.
- Missing-information detection.

## 8. Future Improvements

- Add an LLM-powered extraction service.
- Add prompt version tracking.
- Test extraction accuracy using sample workloads.
- Handle ambiguous descriptions.
- Add protection against prompt injection.
- Track extraction errors and user corrections.

## 9. Conclusion

Meterline's planned prompt strategy aims to make workload configuration easier while keeping extracted information transparent, editable, and validated before cost optimization.