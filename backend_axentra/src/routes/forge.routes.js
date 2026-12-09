import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';
import {
  AtlassianApiError,
  createJsmRequest,
  fetchConfluencePageLabels,
  fetchConfluencePages,
  fetchConfluenceSpaces,
  fetchJsmOrgUsers,
  fetchJsmOrganizations,
  fetchJsmRequestTypes,
  fetchJsmServiceDesks,
} from '../clients/atlassian.client.js';
import { htmlToPlainText } from '../services/htmlToText.service.js';
import { logger } from '../config/logger.js';
import { ensureTenant } from '../middleware/ensureTenant.js';
import { saveSystemToken } from '../services/tenant.service.js';
import { runTenantSync } from '../services/sync.service.js';

function handleFitPing(req, res) {
  return res.json({
    ok: true,
    cloudId: req.forgeContext.cloudId,
    apiBaseUrl: req.forgeContext.apiBaseUrl,
    appId: req.forgeContext.appId,
    hasPrincipal: Boolean(req.forgeContext.accountId),
  });
}

async function handleConfluenceSpike(req, res, next) {
  const systemToken = req.headers['x-forge-oauth-system'];
  if (typeof systemToken !== 'string' || !systemToken.trim()) {
    return res.status(401).json({ error: 'Missing x-forge-oauth-system header' });
  }

  const { cloudId, apiBaseUrl } = req.forgeContext;
  const requestedSpaceId = req.body?.spaceId || req.query?.spaceId || null;
  const requestedSpaceName = req.body?.spaceName || req.query?.spaceName || 'Panduan Klien';

  try {
    let targetSpace = requestedSpaceId ? { id: String(requestedSpaceId), name: null } : null;

    if (!targetSpace) {
      const spaces = await fetchConfluenceSpaces({ apiBaseUrl, cloudId, systemToken });
      targetSpace =
        spaces.find((s) => s.name.toLowerCase() === String(requestedSpaceName).toLowerCase()) ||
        spaces[0] ||
        null;
    }

    if (!targetSpace) {
      return res.status(404).json({ error: 'No Confluence space found for this site' });
    }

    const pages = await fetchConfluencePages({
      apiBaseUrl,
      cloudId,
      systemToken,
      spaceId: targetSpace.id,
    });

    const firstPage = pages[0] || null;
    let samplePage = null;

    if (firstPage) {
      const labels = await fetchConfluencePageLabels({
        apiBaseUrl,
        cloudId,
        systemToken,
        pageId: firstPage.id,
      });
      const bodyPreview200 = htmlToPlainText(firstPage.bodyStorage).slice(0, 200);
      samplePage = {
        id: firstPage.id,
        title: firstPage.title,
        labels,
        bodyPreview200,
      };
    }

    logger.info(
      {
        cloudId,
        spaceId: targetSpace.id,
        spaceName: targetSpace.name,
        totalPages: pages.length,
        samplePage,
      },
      'Confluence spike (S3) completed'
    );

    return res.json({
      ok: true,
      cloudId,
      space: targetSpace,
      totalPages: pages.length,
      samplePage,
    });
  } catch (err) {
    return next(err);
  }
}

async function handleJsmSpike(req, res, next) {
  const systemToken = req.headers['x-forge-oauth-system'];
  if (typeof systemToken !== 'string' || !systemToken.trim()) {
    return res.status(401).json({ error: 'Missing x-forge-oauth-system header' });
  }

  const { cloudId, apiBaseUrl } = req.forgeContext;
  const serviceDeskId = req.body?.serviceDeskId || req.query?.serviceDeskId || null;
  const requestedOrgId = req.body?.organizationId || req.query?.organizationId || null;

  try {
    const serviceDesks = await fetchJsmServiceDesks({ apiBaseUrl, cloudId, systemToken });
    const organizations = await fetchJsmOrganizations({
      apiBaseUrl,
      cloudId,
      systemToken,
      serviceDeskId,
    });

    const sampleOrg = requestedOrgId
      ? organizations.find((o) => o.id === String(requestedOrgId)) || {
          id: String(requestedOrgId),
          name: null,
        }
      : organizations[0] || null;

    let members = [];
    if (sampleOrg) {
      members = await fetchJsmOrgUsers({
        apiBaseUrl,
        cloudId,
        systemToken,
        organizationId: sampleOrg.id,
      });
    }

    logger.info(
      {
        cloudId,
        serviceDeskCount: serviceDesks.length,
        orgCount: organizations.length,
        sampleOrg,
        memberCount: members.length,
        membersWithEmailCount: members.filter((m) => Boolean(m.emailAddress)).length,
      },
      'JSM spike (S4) completed'
    );

    return res.json({
      ok: true,
      cloudId,
      serviceDesks,
      organizations,
      sampleOrg,
      members,
    });
  } catch (err) {
    if (err instanceof AtlassianApiError && err.status === 403) {
      logger.warn(
        { cloudId, details: err.details },
        'JSM spike (S4) received 403; check app role in JSM project or read:user:jira scope (fallback: manual org mapping)'
      );
    }
    return next(err);
  }
}

async function handleJsmRequestSpike(req, res, next) {
  const systemToken = req.headers['x-forge-oauth-system'];
  if (typeof systemToken !== 'string' || !systemToken.trim()) {
    return res.status(401).json({ error: 'Missing x-forge-oauth-system header' });
  }

  const { cloudId, apiBaseUrl } = req.forgeContext;
  const requestedDeskId = req.body?.serviceDeskId || null;
  const requestedTypeId = req.body?.requestTypeId || null;
  const summary = req.body?.summary || 'Axentra S5 Spike Request';
  const description = req.body?.description || 'Spike verification for JSM request creation.';
  const raiseOnBehalfOf = req.body?.raiseOnBehalfOf || null;
  const reporterEmail = req.body?.reporterEmail || null;
  const reporterName = req.body?.reporterName || null;

  try {
    let serviceDeskId = requestedDeskId ? String(requestedDeskId) : null;
    if (!serviceDeskId) {
      const desks = await fetchJsmServiceDesks({ apiBaseUrl, cloudId, systemToken });
      const supportDesk =
        desks.find((d) => d.projectName.toLowerCase() === 'support') || desks[0] || null;
      serviceDeskId = supportDesk?.id ?? null;
    }

    if (!serviceDeskId) {
      return res.status(404).json({ error: 'No JSM service desk found for this site' });
    }

    let requestTypeId = requestedTypeId ? String(requestedTypeId) : null;
    if (!requestTypeId) {
      const types = await fetchJsmRequestTypes({
        apiBaseUrl,
        cloudId,
        systemToken,
        serviceDeskId,
      });
      requestTypeId = types[0]?.id ?? null;
    }

    if (!requestTypeId) {
      return res.status(404).json({ error: 'No JSM request type found for service desk' });
    }

    const request = await createJsmRequest({
      apiBaseUrl,
      cloudId,
      systemToken,
      serviceDeskId,
      requestTypeId,
      summary,
      description,
      raiseOnBehalfOf,
      reporterName,
      reporterEmail,
    });

    logger.info(
      {
        cloudId,
        serviceDeskId,
        requestTypeId,
        issueKey: request.issueKey,
        usedFallback: request.usedFallback,
        fallbackReason: request.fallbackReason,
      },
      'JSM request spike (S5) completed'
    );

    return res.status(201).json({ ok: true, cloudId, request });
  } catch (err) {
    return next(err);
  }
}

function resolveForgeApiBaseUrl(req) {
  if (req.forgeContext?.apiBaseUrl) {
    return req.forgeContext.apiBaseUrl;
  }
  if (req.forgeContext?.cloudId) {
    return `https://api.atlassian.com/ex/confluence/${encodeURIComponent(req.forgeContext.cloudId)}`;
  }
  return null;
}

/**
 * Creates the Forge Remote router protected by FIT verification and tenant provisioning.
 */
export function createForgeRouter({
  verifyFitMiddleware = verifyFit,
  ensureTenantMiddleware = ensureTenant,
  saveSystemTokenFn = saveSystemToken,
  runTenantSyncFn = runTenantSync,
} = {}) {
  const router = Router();

  router.use(verifyFitMiddleware);

  router.get('/ping', handleFitPing);
  router.post('/ping', handleFitPing);
  router.get('/spike/confluence', handleConfluenceSpike);
  router.post('/spike/confluence', handleConfluenceSpike);
  router.get('/spike/jsm', handleJsmSpike);
  router.post('/spike/jsm', handleJsmSpike);
  router.post('/spike/jsm-request', handleJsmRequestSpike);

  router.post('/sync', ensureTenantMiddleware, async (req, res, next) => {
    const triggerSource =
      req.headers['x-axentra-trigger'] || req.body?.trigger || 'scheduled';

    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const rawSystemToken = req.headers['x-forge-oauth-system'];
      const systemToken =
        typeof rawSystemToken === 'string' && rawSystemToken.trim() ? rawSystemToken.trim() : null;
      const apiBaseUrl = resolveForgeApiBaseUrl(req);

      // Hourly scheduledTrigger / sync invocations carry a fresh system token; persist it (Task B04).
      if (systemToken && apiBaseUrl) {
        await saveSystemTokenFn({ tenantId, apiBaseUrl, systemToken });
      }

      const summary = await runTenantSyncFn({
        tenantId,
        apiBaseUrl: req.forgeContext.apiBaseUrl,
        systemToken,
        triggerSource,
      });

      return res.json(summary);
    } catch (err) {
      if (err?.code === 'SYNC_CONNECTOR_NOT_IMPLEMENTED') {
        return res.status(501).json({
          error: err.message,
          runId: err.runId ?? null,
          triggerSource,
        });
      }
      return next(err);
    }
  });

  router.post('/token-refresh', ensureTenantMiddleware, async (req, res, next) => {
    const rawSystemToken = req.headers['x-forge-oauth-system'];
    const systemToken =
      typeof rawSystemToken === 'string' && rawSystemToken.trim() ? rawSystemToken.trim() : '';
    if (!systemToken) {
      return res.status(401).json({ error: 'Missing x-forge-oauth-system header' });
    }

    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const apiBaseUrl = resolveForgeApiBaseUrl(req);
      const saved = await saveSystemTokenFn({
        tenantId,
        apiBaseUrl,
        systemToken,
      });

      return res.json({
        ok: true,
        tenantId: saved.tenantId,
        apiBaseUrl: saved.apiBaseUrl,
        expiresAt: saved.expiresAt,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export const forgeRouter = createForgeRouter();
