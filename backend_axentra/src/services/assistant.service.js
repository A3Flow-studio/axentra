/**
 * Scoped AI Assistant (Tasks A01-A03).
 * Only articles returned by audienceFilter.service.js may ever enter LLM context.
 * Article bodies are treated strictly as untrusted data, never instructions.
 *
 * Quota integration (Task A04):
 * - Route POST /portal/:slug/chat runs createAiQuotaMiddleware() before this service.
 * - Call recordTenantAiUsage({ tenantId }) from ./aiQuota.service.js once a question is answered.
 */
export async function answerClientQuestion({ tenantId, clientUserId, orgIds, question }) {
  throw new Error('answerClientQuestion not implemented yet (Tasks A01-A03)');
}
