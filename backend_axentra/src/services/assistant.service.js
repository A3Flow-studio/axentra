/**
 * Scoped AI Assistant (Tasks A01-A03).
 * Only articles returned by audienceFilter.service.js may ever enter LLM context.
 * Article bodies are treated strictly as untrusted data, never instructions.
 */
export async function answerClientQuestion({ tenantId, clientUserId, orgIds, question }) {
  throw new Error('answerClientQuestion not implemented yet (Tasks A01-A03)');
}
