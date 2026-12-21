import { Router } from 'express';
import { z } from 'zod';
import { verifyFit } from '../middleware/verifyFit.js';
import { ensureTenant } from '../middleware/ensureTenant.js';
import { validate } from '../middleware/validate.js';
import { clearDemoData, loadDemoData } from '../services/demo.service.js';
import { getAiBudgetSummary } from '../services/aiQuota.service.js';
import { costAlertService } from '../services/costAlert.service.js';
import { getSyncHistory } from '../services/sync.service.js';
import { ensureJsmRequestType } from '../services/setup.service.js';
import {
  addOrgMember,
  getAdminArticles,
  getAdminOrgs,
  getAdminOverview,
  getAdminSettings,
  getDashboardStats,
  getUnansweredQuestions,
  listOrgMembers,
  previewAdminSearch,
  removeOrgMember,
  updateAdminOrgCode,
  updateAdminSettings,
} from '../services/admin.service.js';

const updateSettingsSchema = z.object({
  assistantEnabled: z.boolean().optional(),
  defaultLanguage: z.enum(['en', 'id']).optional(),
  dailyAiLimit: z.coerce.number().int().min(10).max(5000).optional(),
  kbSpaceId: z.string().trim().max(128).nullable().optional(),
  jsmProjectKey: z.string().trim().max(64).nullable().optional(),
  jsmServiceDeskId: z.string().trim().max(64).nullable().optional(),
  jsmRequestTypeId: z.string().trim().max(64).nullable().optional(),
  // The setup wizard sends the whole config on every step, so a brand-new tenant posts
  // empty strings for fields it has not filled in yet. Treat "" as "not provided".
  portalTitle: z.string().trim().max(120).optional().transform((v) => (v ? v : undefined)),
  slug: z.string().trim().max(64).optional().transform((v) => (v ? v : undefined)),
  setupCompleted: z.boolean().optional(),
});

const updateOrgSchema = z.object({
  orgId: z.coerce.number().int().positive(),
  code: z.string().trim().min(1).max(64),
});

const addMemberSchema = z.object({
  email: z.string().trim().min(5).max(320),
  name: z.string().trim().max(120).optional(),
});

/**
 * Creates the Forge Admin Console router protected by FIT + tenant auto-registration.
 */
export function createAdminRouter({
  verifyFitMiddleware = verifyFit,
  ensureTenantMiddleware = ensureTenant,
  getAdminOverviewFn = getAdminOverview,
  getAdminSettingsFn = getAdminSettings,
  updateAdminSettingsFn = updateAdminSettings,
  getAdminOrgsFn = getAdminOrgs,
  updateAdminOrgCodeFn = updateAdminOrgCode,
  listOrgMembersFn = listOrgMembers,
  addOrgMemberFn = addOrgMember,
  removeOrgMemberFn = removeOrgMember,
  getAdminArticlesFn = getAdminArticles,
  previewAdminSearchFn = previewAdminSearch,
  getUnansweredQuestionsFn = getUnansweredQuestions,
  getDashboardStatsFn = getDashboardStats,
  getSyncHistoryFn = getSyncHistory,
  getAiBudgetSummaryFn = getAiBudgetSummary,
  loadDemoDataFn = loadDemoData,
  clearDemoDataFn = clearDemoData,
  ensureJsmRequestTypeFn = ensureJsmRequestType,
} = {}) {
  const router = Router();

  router.use(verifyFitMiddleware);
  router.use(ensureTenantMiddleware);

  router.get('/overview', async (req, res, next) => {
    try {
      const rawSystemToken = req.headers['x-forge-oauth-system'];
      const systemToken =
        typeof rawSystemToken === 'string' && rawSystemToken.trim() ? rawSystemToken.trim() : null;
      const overview = await getAdminOverviewFn({
        tenant: req.tenant,
        cloudId: req.forgeContext?.cloudId || null,
        apiBaseUrl: req.forgeContext?.apiBaseUrl || null,
        systemToken,
        getSyncHistoryFn,
      });
      return res.json(overview);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/settings', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const settings = await getAdminSettingsFn({ tenantId });
      return res.json(settings);
    } catch (err) {
      return next(err);
    }
  });

  router.put('/settings', validate(updateSettingsSchema), async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const updated = await updateAdminSettingsFn({ tenantId, patch: req.body });
      if (
        (updated?.jsmServiceDeskId || updated?.jsmProjectKey) &&
        (!updated?.jsmServiceDeskId || !updated?.jsmRequestTypeId)
      ) {
        const rawSystemToken = req.headers['x-forge-oauth-system'];
        const systemToken =
          typeof rawSystemToken === 'string' && rawSystemToken.trim() ? rawSystemToken.trim() : null;
        const resolved = await ensureJsmRequestTypeFn({
          tenantId,
          apiBaseUrl: req.forgeContext?.apiBaseUrl || null,
          systemToken,
        });
        if (resolved?.serviceDeskId) {
          updated.jsmServiceDeskId = resolved.serviceDeskId;
        }
        if (resolved?.requestTypeId) {
          updated.jsmRequestTypeId = resolved.requestTypeId;
        }
      }
      return res.json(updated);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/orgs', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const data = await getAdminOrgsFn({ tenantId });
      return res.json(data);
    } catch (err) {
      return next(err);
    }
  });

  router.put('/orgs', validate(updateOrgSchema), async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const data = await updateAdminOrgCodeFn({
        tenantId,
        orgId: req.body.orgId,
        code: req.body.code,
      });
      return res.json(data);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/orgs/:orgId/members', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      return res.json(await listOrgMembersFn({ tenantId, orgId: req.params.orgId }));
    } catch (err) {
      return next(err);
    }
  });

  router.post('/orgs/:orgId/members', validate(addMemberSchema), async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const data = await addOrgMemberFn({
        tenantId,
        orgId: req.params.orgId,
        email: req.body.email,
        name: req.body.name,
      });
      return res.status(201).json(data);
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/orgs/:orgId/members/:userId', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const data = await removeOrgMemberFn({
        tenantId,
        orgId: req.params.orgId,
        userId: req.params.userId,
      });
      return res.json(data);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/articles', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const siteUrl = req.tenant?.site_url || null;
      const articles = await getAdminArticlesFn({ tenantId, siteUrl });
      return res.json(articles);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/preview/search', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const rawOrgs = typeof req.query?.orgs === 'string' ? req.query.orgs : '';
      const orgCodes = rawOrgs
        .split(',')
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      const q = typeof req.query?.q === 'string' ? req.query.q : '';
      const result = await previewAdminSearchFn({ tenantId, orgCodes, q });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/questions', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const siteUrl = req.tenant?.site_url || null;
      const questions = await getUnansweredQuestionsFn({
        tenantId,
        siteUrl,
        limit: req.query?.limit,
      });
      return res.json(questions);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/stats', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const stats = await getDashboardStatsFn({ tenantId });
      return res.json(stats);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/sync-runs', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const history = await getSyncHistoryFn({
        tenantId,
        limit: req.query?.limit,
      });
      return res.json(history);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/budget', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const summary = await getAiBudgetSummaryFn({
        tenantId,
        notificationConfig: costAlertService.getNotificationConfig(),
      });
      return res.json(summary);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/demo/load', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const result = await loadDemoDataFn({ tenantId });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/demo/clear', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const result = await clearDemoDataFn({ tenantId });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export const adminRouter = createAdminRouter();
