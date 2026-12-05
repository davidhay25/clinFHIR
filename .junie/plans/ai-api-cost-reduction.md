---
sessionId: session-261205-065056-1ua6
---

# Requirements

### Overview & Goals
The user asked for an explanation of API billing versus subscriptions, with no code changes yet. That explanation has been given: a subscription can't legally or technically replace the API for clinFHIR's server-side, multi-user AI features. This plan covers **optional** follow-up work to make API costs visible and lower them while keeping the API.

### Scope
**In scope (when approved)**
- A cost report built from the token usage already logged in the `aiLogger` collection.
- Cost guardrails: a server-side model allow-list, and rate limiting on `/ai/*`.
- Prompt caching for the bundle builder's system prompt and conversation history.
- Small fixes found during review: the missing `streamChat` import, the duplicate `/ai/bundleBuilderDEP` route, and the unauthenticated `/ai/log` endpoints.

**Out of scope**
- Moving to a subscription or subscription login (not permitted by Anthropic's terms).
- Switching AI provider.

### User Stories
- As the clinFHIR maintainer, I want to see what the AI features cost per model and per feature, so I can decide whether cost is a real problem.
- As the maintainer, I want to stop anonymous users choosing expensive models or making unlimited calls, so the bill stays predictable.

### Functional Requirements
- `GET /ai/costReport` returns token totals and estimated cost, grouped by model, `source` and month.
- `/ai/bundleBuilder` rejects models that aren't on a configured allow-list and falls back to Haiku.
- `/ai/*` endpoints are rate limited per IP.
- The bundle builder sends cache-control markers so a repeated prompt prefix is billed at the cached rate.

# Technical Design

### Current Implementation
- `serverModuleAI.js` registers the `/ai/bundleBuilder`, `/ai/explain`, `/ai/oneline` and `/ai/log` endpoints. Each bundle-builder call is logged to `aiLogger` with `usage`.
- `claudeChat.js` uses the Anthropic SDK with `ANTHROPIC_API_KEY` and `messages.stream`. It retries a failed result once (`MAX_ATTEMPTS = 2`).
- `serverModuleAISummary.js` provides `/fhir/summarise` using the same SDK.
- The model comes from the client (`vo.model`) with no restriction.

### Key Decisions
- **Keep API-key billing.** It's the only option Anthropic permits for products.
- **Configure prices and allowed models in `config.json`**, so they can change without code edits.
- **Rate-limit in-process** with simple Express middleware (no new infrastructure).

### Proposed Changes
- `serverModuleAI.js`:
  - Add a `/ai/costReport` endpoint that runs an aggregation over `aiLogger`.
  - Validate `vo.model` against the allow-list.
  - Add per-IP rate-limit middleware on `/ai/*`.
  - Restore the `streamChat` import and remove the duplicate route.
  - Restrict `/ai/log*` to admin users.
- `claudeChat.js`: send `system` as a content block with `cache_control: {type:'ephemeral'}`, and mark the last history message as cacheable.
- `serverModuleAISummary.js`: apply the same caching to its system prompt.

### Risks
- Caching only pays off once the prompt prefix reaches the model's minimum cacheable size. The cost report will show whether it helps.
- Rate limits that are too strict could block legitimate workshop or classroom use, so the limit is configurable.

# Testing

### Validation Approach
- Run the server locally and call the endpoints with `curl`.

### Key Scenarios
- `/ai/costReport` returns totals that match a manual sum of the `aiLogger` usage fields.
- Asking for a model that isn't allowed falls back to the default model, and the log shows which model was actually used.
- On a second turn of the same conversation, `usage.cache_read_input_tokens` is above zero.
- Going over the rate limit returns HTTP 429.

### Edge Cases
- `aiLogger` entries with an `err` and no `usage` are skipped in the report.
- `/ai/explain` works again once the import is restored.

# Delivery Steps

###   Step 1: Add AI cost reporting from aiLogger
The maintainer can see current AI spend broken down by model, feature and month.

- Add a `GET /ai/costReport` endpoint in `serverModuleAI.js` that aggregates `usage.input_tokens` and `usage.output_tokens` from `aiLogger`.
- Read per-model prices from `config.json` and calculate estimated cost.
- Skip error entries that have no usage.
- Check the totals against the logged data with `curl`.

###   Step 2: Add cost guardrails and fix AI module defects
Clients can no longer pick expensive models or make unlimited calls, and the broken endpoints work again.

- Add a model allow-list check for `vo.model` in `/ai/bundleBuilder`, falling back to Haiku.
- Add configurable per-IP rate-limit middleware for `/ai/*`.
- Restore the `streamChat` import for `/ai/explain` and `/ai/oneline`.
- Remove the duplicate `/ai/bundleBuilderDEP` route.
- Restrict access to `/ai/log` and `/ai/log/:id`.
- Verify with `curl`, including the HTTP 429 response.

###   Step 3: Enable prompt caching for the bundle builder and summariser
Repeated system prompts and conversation history are billed at the cheaper cached-input rate.

- In `claudeChat.js`, send the system prompt as a cacheable content block and mark the last message of the history as cacheable.
- Apply the same change to the system prompt in `serverModuleAISummary.js`.
- Add the cache token fields to `addUsage` so they appear in the cost report.
- Confirm that `cache_read_input_tokens` is above zero on follow-up turns.