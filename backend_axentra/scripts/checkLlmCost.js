import { pathToFileURL } from 'node:url';
import { getAiBudgetSummary } from '../src/services/aiQuota.service.js';
import { costAlertService } from '../src/services/costAlert.service.js';
import { pool, query } from '../src/db/pool.js';

/**
 * Formats a concise human-readable LLM cost & quota status report (Task Q05).
 */
export function formatCostReport(summary) {
  const g = summary.globalMonthly;
  const lines = [
    `=== Axentra LLM Cost & Quota Report (${g.month} UTC) ===`,
    `Status           : ${String(g.status || 'ok').toUpperCase()}`,
    `Monthly Questions: ${g.questionsUsed} / ${g.questionLimit} (${g.percentUsed}%)`,
    `Estimated Spend  : $${g.estimatedCostUsd} / $${g.monthlyBudgetUsd} USD`,
    `Alert Threshold  : ${g.alertThresholdPercent}%`,
    `Alert Channels   : email=${summary.notifications?.emailConfigured ? 'configured' : 'not-set'}, webhook=${summary.notifications?.webhookConfigured ? 'configured' : 'not-set'}`,
    `Active Caps      : tenantDaily=${summary.limits?.defaultTenantDailyAiLimit}, userHourly=${summary.limits?.userHourlyAiLimit}, maxArticles=${summary.limits?.maxArticlesPerTenant}`,
  ];
  return lines.join('\n');
}

async function runCli() {
  const asJson = process.argv.includes('--json');
  try {
    const summary = await getAiBudgetSummary({
      queryFn: query,
      notificationConfig: costAlertService.getNotificationConfig(),
    });
    if (asJson) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      console.log(formatCostReport(summary));
    }
  } finally {
    await pool.end().catch(() => {});
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  runCli().catch((err) => {
    console.error('[Axentra Cost Check] Failed to query AI usage:', err?.message || err);
    process.exitCode = 1;
  });
}
