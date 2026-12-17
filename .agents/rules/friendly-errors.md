---
description: Enforce user-friendly, jargon-free alerts and error handling across frontend_axentra and backend_axentra (never expose raw error messages, HTTP status codes, machine error codes, validation field names, SQL errors, or stack traces to end users).
trigger: always_on
---

# Friendly User-Facing Alerts & Error Handling Rule

All user-facing alerts, banners, inline validation notices, empty states, and fallback views in Axentra MUST be written in clear, calm, everyday language (localized in Indonesian and English). Technical details belong strictly in developer logs and structured machine error codes—never in text shown to end users.

## 1. Frontend UI Rules (`frontend_axentra` & `forge_axentra` UI)

- **Always map errors through the centralized helper:** Use `getFriendlyErrorMessage(err, t, { context })` from `src/utils/friendlyError.ts` paired with `i18n` keys under `portal.errors` (in `src/i18n/locales/en.json` and `src/i18n/locales/id.json`).
- **Forbidden in user-facing UI strings & error state:**
  - Never render raw `err.message`, `error.message`, or unmapped backend response `body.error` text directly in JSX or error state.
  - Never show HTTP status numbers (`400`, `401`, `403`, `404`, `429`, `500`, `502`, `"Request failed (500)"`, `"404 Not Found"`).
  - Never expose machine/enum error codes (`JSM_NOT_CONFIGURED`, `SYSTEM_TOKEN_MISSING`, `TENANT_DAILY_AI_LIMIT_EXCEEDED`, `VALIDATION_ERROR`, `INVALID_JSON`, etc.).
  - Never display raw Zod/schema field identifiers (`summary must be...`, `conversationId must be...`, `preferredLanguage must be...`).
  - Never display raw browser network errors (`Failed to fetch`, `NetworkError`, `Load failed`) or stack traces.
- **Keep locales synchronized:** Every key added under `portal.errors` or any component alert MUST exist in both `src/i18n/locales/en.json` and `src/i18n/locales/id.json`.

## 2. Backend API Rules (`backend_axentra`)

- **Log technical context on the server only:** Full stack traces, PostgreSQL/SQL errors, upstream Atlassian/Resend/AI payloads, and JSON parsing failures MUST be recorded via `logger.error` / `logger.warn` and NEVER leaked to HTTP clients.
- **Sanitize non-domain errors in `errorHandler.js`:**
  - Return exact `{ error: 'Internal server error' }` for `5xx` responses and upstream `AtlassianApiError` failures (do not forward raw Atlassian messages or status codes as client errors).
  - Return `{ error: 'Invalid request payload', code: 'INVALID_JSON' }` for malformed JSON `SyntaxError` (`entity.parse.failed`), never exposing `Unexpected token ...`.
- **Return stable `code` identifiers:** On 4xx domain/validation/rate-limit routes (where compatible with existing contracts), include a stable `code` field (e.g., `VALIDATION_ERROR`, `JSM_NOT_CONFIGURED`, `REQUEST_RATE_LIMITED`, `CONVERSATION_NOT_FOUND`, `ARTICLE_NOT_FOUND`, `INVALID_MAGIC_LINK`, `DEMO_UNAVAILABLE`) so the frontend can map them deterministically to localized everyday copy.

## 3. Verification Checklist Before Finishing Error/Alert Changes

1. Search `frontend_axentra/src` for raw `err.message` or `error.message` usage to ensure no UI component renders raw error messages directly (only diagnostic `console.error` or internal `ApiError` construction may reference `.message`).
2. Confirm every new error message key exists in both `en.json` and `id.json` without HTTP codes, machine codes, or technical jargon.
3. Run `npm run build` in `frontend_axentra` and `npm test` in `backend_axentra` after final edits.
