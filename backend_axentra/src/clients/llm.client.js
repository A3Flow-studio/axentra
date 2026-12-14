import { env } from '../config/env.js';
import { stripTrailingChar } from '../utils/stringSafety.js';

export const DEFAULT_LLM_TIMEOUT_MS = 20_000;
export const DEFAULT_LLM_MAX_TOKENS = 1200;

const PROVIDER_DEFAULTS = {
  meta: {
    baseUrl: 'https://api.meta.ai/v1',
    model: 'muse-spark-1.3',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
};

export class LlmUnavailableError extends Error {
  constructor(
    message,
    { status = 503, code = 'LLM_UNAVAILABLE', retryable = true, provider = 'llm', cause } = {}
  ) {
    super(message, cause ? { cause } : undefined);
    this.name = 'LlmUnavailableError';
    this.status = status;
    this.statusCode = status;
    this.code = code;
    this.retryable = retryable;
    this.provider = provider;
  }
}

/**
 * Resolves provider base URL, model, and API key from overrides or environment config (Task A01).
 */
export function resolveLlmConfig({ provider, apiKey, baseUrl, model } = {}) {
  const cleanProvider = String(provider ?? env.LLM_PROVIDER ?? 'openai')
    .trim()
    .toLowerCase();
  const defaults = PROVIDER_DEFAULTS[cleanProvider] || PROVIDER_DEFAULTS.openai;

  const cleanBaseUrl = stripTrailingChar(
    String(baseUrl ?? env.LLM_BASE_URL ?? defaults.baseUrl).trim(),
    '/'
  );
  const cleanModel = String(model ?? env.LLM_MODEL ?? defaults.model).trim() || defaults.model;
  const cleanApiKey = String(apiKey ?? env.LLM_API_KEY ?? '').trim();

  return {
    provider: cleanProvider || 'openai',
    baseUrl: cleanBaseUrl || defaults.baseUrl,
    model: cleanModel,
    apiKey: cleanApiKey,
  };
}

/**
 * External OpenAI-compatible LLM provider client with 20s timeout and zero tool-calling (Task A01).
 */
export async function generateCompletion({
  systemPrompt,
  userPrompt,
  timeoutMs = DEFAULT_LLM_TIMEOUT_MS,
  maxTokens = DEFAULT_LLM_MAX_TOKENS,
  temperature = 0.1,
  provider,
  apiKey,
  baseUrl,
  model,
  fetchFn = globalThis.fetch,
} = {}) {
  if (typeof systemPrompt !== 'string' || !systemPrompt.trim()) {
    throw new LlmUnavailableError('systemPrompt is required', {
      status: 400,
      code: 'INVALID_PROMPT',
      retryable: false,
    });
  }
  if (typeof userPrompt !== 'string' || !userPrompt.trim()) {
    throw new LlmUnavailableError('userPrompt is required', {
      status: 400,
      code: 'INVALID_PROMPT',
      retryable: false,
    });
  }

  const config = resolveLlmConfig({ provider, apiKey, baseUrl, model });
  if (!config.apiKey || config.apiKey.startsWith('replace-with-')) {
    throw new LlmUnavailableError('LLM_API_KEY is missing or not configured', {
      status: 503,
      code: 'LLM_API_KEY_MISSING',
      retryable: false,
      provider: config.provider,
    });
  }

  if (typeof fetchFn !== 'function') {
    throw new LlmUnavailableError('Fetch API is unavailable in this runtime', {
      status: 500,
      code: 'FETCH_UNAVAILABLE',
      retryable: false,
      provider: config.provider,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchFn(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    throw new LlmUnavailableError(
      isAbort
        ? `LLM request timed out after ${timeoutMs}ms`
        : `LLM network error: ${err?.message || 'unknown'}`,
      {
        status: isAbort ? 504 : 502,
        code: isAbort ? 'LLM_TIMEOUT' : 'LLM_NETWORK_ERROR',
        retryable: true,
        provider: config.provider,
        cause: err,
      }
    );
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.error?.message || data?.message || `HTTP ${response.status}`;
    throw new LlmUnavailableError(`LLM provider error (${response.status}): ${detail}`, {
      status: response.status >= 500 ? 502 : response.status,
      code: response.status === 429 ? 'LLM_RATE_LIMITED' : 'LLM_PROVIDER_ERROR',
      retryable: response.status === 429 || response.status >= 500,
      provider: config.provider,
    });
  }

  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new LlmUnavailableError(
      `LLM returned empty completion (finish_reason=${choice?.finish_reason ?? 'unknown'})`,
      {
        status: 502,
        code: 'LLM_EMPTY_COMPLETION',
        retryable: true,
        provider: config.provider,
      }
    );
  }

  return {
    content: content.trim(),
    model: data?.model || config.model,
    provider: config.provider,
    usage: data?.usage ?? null,
    finishReason: choice?.finish_reason ?? null,
  };
}
