import { sendCostAlertEmail } from '../clients/email.client.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { pruneExpiredMap, startMapPruner } from '../utils/expiringMap.js';

const DEFAULT_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const WEBHOOK_TIMEOUT_MS = 5000;

/**
 * Splits a comma- or semicolon-delimited list of email addresses into unique trimmed recipients.
 */
export function parseAlertEmails(raw) {
  const parts = Array.isArray(raw) ? raw : String(raw ?? '').split(/[,;]/);
  const seen = new Set();
  const result = [];
  for (const part of parts) {
    const trimmed = String(part ?? '').trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(trimmed);
    }
  }
  return result;
}

/**
 * Deduplicated multi-channel cost & abuse alert dispatcher (Task J05).
 * Emits structured logs and optionally notifies admins via email (Resend) and webhook (Discord/Slack/HTTP).
 */
export function createCostAlertService({
  alertEmails = env.COST_ALERT_EMAIL,
  webhookUrl = env.COST_ALERT_WEBHOOK_URL,
  thresholdPercent = env.LLM_ALERT_THRESHOLD_PERCENT,
  sendEmailFn = sendCostAlertEmail,
  fetchFn = globalThis.fetch,
  log = logger,
  now = () => Date.now(),
  cooldownMs = DEFAULT_COOLDOWN_MS,
  pruneIntervalMs = 60 * 60 * 1000,
} = {}) {
  const recipients = parseAlertEmails(alertEmails);
  const cleanWebhookUrl = String(webhookUrl ?? '').trim();
  const parsedThreshold = Number(thresholdPercent);
  const effectiveThreshold =
    Number.isFinite(parsedThreshold) && parsedThreshold >= 1 && parsedThreshold <= 100
      ? parsedThreshold
      : 80;

  const sentAlerts = new Map();
  startMapPruner([sentAlerts], { intervalMs: pruneIntervalMs, now });

  async function notifyCostAlert({
    alertKey,
    severity = 'warning',
    event = 'cost_alert',
    title,
    summary,
    metrics = {},
    actionNote = '',
  }) {
    const currentTime = now();
    if (sentAlerts.size >= 1000) {
      pruneExpiredMap(sentAlerts, currentTime);
    }

    const existing = sentAlerts.get(alertKey);
    if (existing && currentTime < existing.resetAt) {
      return {
        sent: false,
        deduplicated: true,
        channels: { log: false, email: false, webhook: false },
      };
    }

    sentAlerts.set(alertKey, { count: 1, resetAt: currentTime + cooldownMs });

    const cleanSeverity = String(severity).toLowerCase() === 'critical' ? 'critical' : 'warning';
    const logPayload = {
      event,
      alertKey,
      severity: cleanSeverity,
      title,
      summary,
      metrics,
    };

    if (cleanSeverity === 'critical' && typeof log?.error === 'function') {
      log.error(logPayload, title);
    } else if (typeof log?.warn === 'function') {
      log.warn(logPayload, title);
    }

    let emailSent = false;
    if (recipients.length > 0 && typeof sendEmailFn === 'function') {
      try {
        await sendEmailFn({
          to: recipients,
          title,
          severity: cleanSeverity,
          summary,
          metrics,
          actionNote,
          idempotencyKey: `cost-alert-${alertKey}`.slice(0, 256),
        });
        emailSent = true;
      } catch (err) {
        log?.warn?.(
          { event: 'cost_alert_email_failed', alertKey, errMessage: err?.message },
          'Failed to send cost alert email'
        );
      }
    }

    let webhookSent = false;
    const isHttpWebhook =
      cleanWebhookUrl.startsWith('https://') || cleanWebhookUrl.startsWith('http://');
    if (isHttpWebhook && typeof fetchFn === 'function') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
      try {
        const headline = `[${cleanSeverity.toUpperCase()}] ${title} — ${summary}`;
        const res = await fetchFn(cleanWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event,
            severity: cleanSeverity,
            title,
            content: headline,
            text: headline,
            summary,
            metrics,
            actionNote,
            timestamp: new Date(currentTime).toISOString(),
          }),
          signal: controller.signal,
        });
        webhookSent = Boolean(res?.ok);
        if (!res?.ok) {
          log?.warn?.(
            { event: 'cost_alert_webhook_non_ok', alertKey, status: res?.status },
            'Cost alert webhook returned non-2xx status'
          );
        }
      } catch (err) {
        log?.warn?.(
          { event: 'cost_alert_webhook_failed', alertKey, errMessage: err?.message },
          'Failed to dispatch cost alert webhook'
        );
      } finally {
        clearTimeout(timer);
      }
    }

    return {
      sent: true,
      deduplicated: false,
      channels: {
        log: true,
        email: emailSent,
        webhook: webhookSent,
      },
    };
  }

  async function evaluateAndNotifyUsage({
    scope,
    tenantId = null,
    periodKey,
    used,
    limit,
    estimatedCostUsd = null,
    budgetUsd = null,
    thresholdPercent: overrideThreshold,
  }) {
    if (!Number.isFinite(limit) || limit <= 0) {
      return { triggered: false, level: 'ok', percentUsed: 0 };
    }

    const percentUsed = Math.round((Number(used || 0) / limit) * 100);
    const activeThreshold =
      Number.isFinite(overrideThreshold) && overrideThreshold > 0
        ? overrideThreshold
        : effectiveThreshold;

    const metrics = {
      scope,
      ...(tenantId !== null ? { tenantId } : {}),
      period: periodKey,
      usage: `${used}/${limit} (${percentUsed}%)`,
      ...(estimatedCostUsd !== null ? { estimatedCostUsd: `$${estimatedCostUsd}` } : {}),
      ...(budgetUsd !== null ? { monthlyBudgetUsd: `$${budgetUsd}` } : {}),
    };

    if (used >= limit) {
      const dispatch = await notifyCostAlert({
        alertKey: `${scope}:${tenantId ?? 'global'}:${periodKey}:exceeded`,
        severity: 'critical',
        event: 'ai_budget_exceeded',
        title: `Axentra ${scope} AI limit reached (${used}/${limit})`,
        summary: `AI usage for ${scope} (${periodKey}) reached 100% of its configured limit (${limit} questions). New LLM calls are automatically blocked until reset.`,
        metrics,
        actionNote: 'Clients automatically fall back to documentation search and JSM escalation.',
      });
      return { triggered: true, level: 'critical', percentUsed, ...dispatch };
    }

    if (percentUsed >= activeThreshold) {
      const dispatch = await notifyCostAlert({
        alertKey: `${scope}:${tenantId ?? 'global'}:${periodKey}:warning`,
        severity: 'warning',
        event: 'ai_budget_warning',
        title: `Axentra ${scope} AI usage at ${percentUsed}% (${used}/${limit})`,
        summary: `AI usage for ${scope} (${periodKey}) crossed the ${activeThreshold}% alert threshold.`,
        metrics,
        actionNote: 'Monitor LLM provider billing dashboard or adjust daily/monthly limits if expected.',
      });
      return { triggered: true, level: 'warning', percentUsed, ...dispatch };
    }

    return { triggered: false, level: 'ok', percentUsed };
  }

  function getNotificationConfig() {
    return {
      emailConfigured: recipients.length > 0,
      emailRecipientCount: recipients.length,
      webhookConfigured: Boolean(cleanWebhookUrl),
      alertThresholdPercent: effectiveThreshold,
    };
  }

  return {
    notifyCostAlert,
    evaluateAndNotifyUsage,
    getNotificationConfig,
  };
}

export const costAlertService = createCostAlertService();
