# Meterline – Testing Documentation

## 1. Overview

Meterline uses Node.js built-in testing tools to verify backend functionality and basic API behaviour.

The automated tests are located in:

`server/index.test.js`

## 2. Testing Framework

- **Framework:** Node.js Test Runner (`node:test`)
- **Assertions:** Node.js Strict Assert (`node:assert/strict`)
- **Backend:** Express.js
- **Command:** `npm test`

## 3. Automated Test Cases

Currently, Meterline includes 14 automated test cases.

### Developer Identification

1. Correctly identifies OpenAI models.
2. Correctly identifies Google models.
3. Correctly identifies Anthropic models.
4. Correctly identifies DeepSeek models.
5. Returns Other for unknown developers.

### Model Validation

6. Accepts valid chat models with pricing.
7. Accepts valid completion models with pricing.
8. Rejects unsupported model modes.
9. Rejects audio-enabled models.
10. Rejects models with missing prices.
11. Rejects models with negative pricing.
12. Rejects models where both input and output prices are zero.

### API Testing

13. Health endpoint returns a healthy server response.
14. Unknown API routes return a 404 response.

## 4. How to Run Tests

Open a terminal and navigate to the backend folder:

```bash
cd server
```

Install dependencies if required:

```bash
npm install
```

Run the automated tests:

```bash
npm test
```

## 5. Latest Test Results

The current automated test run completed successfully.

| Result | Count |
|---|---:|
| Total tests | 14 |
| Passed | 14 |
| Failed | 0 |
| Cancelled | 0 |
| Skipped | 0 |

**Status:** All 14 automated tests passed.

## 6. Testing Limitations

The current automated tests cover developer identification, model validation, the health endpoint, and unknown routes.

The following areas still need additional automated or manual testing:

- Live pricing API response and external source availability.
- Pricing cache refresh and stale-cache fallback.
- Rate-limiting behaviour.
- CORS behaviour across allowed and blocked origins.
- Frontend workload calculations and recommendation accuracy.
- End-to-end user workflows.

## 7. Future Testing Improvements

- Add integration tests for the pricing API.
- Test caching and error-handling scenarios.
- Add frontend component tests.
- Add end-to-end tests for the complete workload analysis flow.
- Run automated tests through GitHub Actions.

## 8. Conclusion

Meterline currently has 14 passing backend automated tests. These tests provide an initial verification of important backend functions and API behaviour. Further integration and frontend testing will improve overall reliability.