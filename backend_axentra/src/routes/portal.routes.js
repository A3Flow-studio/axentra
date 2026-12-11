import { Router } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/requireSession.js';
import { createLoginRateLimiter, createRequestRateLimiter } from '../middleware/rateLimit.js';
import { createAiQuotaMiddleware } from '../middleware/aiQuota.js';
import {
  parseCookies,
  requestMagicLink,
  revokeSession,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  verifyMagicLink,
} from '../services/auth.service.js';
import { createPortalService } from '../services/portal.service.js';
import { createChatService } from '../services/chat.service.js';
import { createJsmRequestService } from '../services/jsmRequest.service.js';

const feedbackBodySchema = z.object({
  helpful: z.boolean(),
});

const chatBodySchema = z.object({
  question: z.string().trim().min(2).max(1000),
  conversationId: z.coerce.number().int().positive().optional(),
});

const createRequestBodySchema = z.object({
  summary: z.string().trim().min(3).max(200),
  details: z.string().trim().max(4000).optional(),
  description: z.string().trim().max(4000).optional(),
  conversationId: z.coerce.number().int().positive().optional(),
  orgName: z.string().trim().max(200).optional(),
  priority: z.enum(['High', 'Normal', 'Low']).optional(),
});

function validateChatBody(req, res, next) {
  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'question must be between 2 and 1000 characters',
    });
  }
  req.validatedChatBody = parsed.data;
  return next();
}

function getSessionCookieBaseOptions({ req, nodeEnv, portalBaseUrl }) {
  const isHttps =
    nodeEnv === 'production' ||
    String(portalBaseUrl || process.env.PORTAL_BASE_URL || '').startsWith('https://') ||
    Boolean(req?.secure);

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  };
}

/**
 * Creates the Client Portal router (`/portal/:slug/*`) with magic-link auth and session guards.
 */
export function createPortalRouter({
  requestMagicLinkFn = requestMagicLink,
  verifyMagicLinkFn = verifyMagicLink,
  revokeSessionFn = revokeSession,
  requireSessionMiddleware = requireSession,
  loginRateLimitMiddleware = createLoginRateLimiter(),
  requestRateLimitMiddleware = createRequestRateLimiter(),
  aiQuotaMiddleware = createAiQuotaMiddleware(),
  portalService = createPortalService(),
  chatService = createChatService(),
  jsmRequestService = createJsmRequestService(),
  nodeEnv = process.env.NODE_ENV || 'development',
  portalBaseUrl = process.env.PORTAL_BASE_URL || '',
} = {}) {
  const router = Router({ mergeParams: true });

  // Public portal auth endpoints
  router.post('/auth/request-link', loginRateLimitMiddleware, async (req, res, next) => {
    try {
      const result = await requestMagicLinkFn({
        tenantSlug: req.params.slug,
        email: req.body?.email,
        locale: req.body?.locale,
      });
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/auth/verify', async (req, res, next) => {
    try {
      const result = await verifyMagicLinkFn({
        tenantSlug: req.params.slug,
        token: req.query?.token,
      });
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: 'Sign-in link is invalid or has expired.' });
      }

      const cookieOptions = {
        ...getSessionCookieBaseOptions({ req, nodeEnv, portalBaseUrl }),
        maxAge: SESSION_TTL_MS,
      };
      res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions);

      return res.status(200).json({
        ok: true,
        email: result.email,
        tenantSlug: result.tenantSlug,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/logout', async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers?.cookie);
      const sessionToken = cookies[SESSION_COOKIE_NAME];
      if (sessionToken) {
        await revokeSessionFn({ sessionToken });
      }

      res.clearCookie(
        SESSION_COOKIE_NAME,
        getSessionCookieBaseOptions({ req, nodeEnv, portalBaseUrl }),
      );
      return res.status(200).json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  // Protected portal endpoints
  router.use(requireSessionMiddleware);

  router.get('/me', async (req, res, next) => {
    try {
      const payload = await portalService.getPortalMe({
        tenant: req.tenant,
        clientUser: req.clientUser,
      });
      return res.status(200).json(payload);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/home', async (req, res, next) => {
    try {
      const payload = await portalService.getPortalHome({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        orgIds: req.clientUser.orgIds,
      });
      return res.status(200).json(payload);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/search', async (req, res, next) => {
    try {
      const payload = await portalService.searchArticles({
        tenantId: req.tenant.id,
        orgIds: req.clientUser.orgIds,
        q: typeof req.query?.q === 'string' ? req.query.q : '',
        limit: req.query?.limit,
      });
      return res.status(200).json(payload);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/articles/:id', async (req, res, next) => {
    try {
      const detail = await portalService.getPortalArticleDetail({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        orgIds: req.clientUser.orgIds,
        articleId: req.params.id,
      });
      if (!detail) {
        return res.status(404).json({ error: 'Article not found' });
      }
      return res.status(200).json(detail);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/articles/:id/feedback', async (req, res, next) => {
    const parsed = feedbackBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'helpful must be a boolean' });
    }

    try {
      const result = await portalService.submitArticleFeedback({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        orgIds: req.clientUser.orgIds,
        articleId: req.params.id,
        helpful: parsed.data.helpful,
      });
      if (!result) {
        return res.status(404).json({ error: 'Article not found' });
      }
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/chat', validateChatBody, aiQuotaMiddleware, async (req, res, next) => {
    try {
      const result = await chatService.handleChatTurn({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        orgIds: req.clientUser.orgIds,
        question: req.validatedChatBody.question,
        conversationId: req.validatedChatBody.conversationId ?? null,
      });
      if (!result) {
        return res.status(404).json({ error: 'Conversation not found' });
      }
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/conversations', async (req, res, next) => {
    try {
      const payload = await chatService.listConversations({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        orgIds: req.clientUser.orgIds,
        limit: req.query?.limit,
      });
      return res.status(200).json(payload);
    } catch (err) {
      return next(err);
    }
  });
  router.post('/requests', requestRateLimitMiddleware, async (req, res, next) => {
    const parsed = createRequestBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'summary must be between 3 and 200 characters',
      });
    }

    try {
      const created = await jsmRequestService.createEscalationRequest({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        summary: parsed.data.summary,
        details: parsed.data.details ?? parsed.data.description ?? '',
        conversationId: parsed.data.conversationId ?? null,
        orgName: parsed.data.orgName ?? null,
        priority: parsed.data.priority ?? null,
      });
      if (!created) {
        return res.status(404).json({ error: 'Conversation not found' });
      }
      return res.status(201).json(created);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/requests', async (req, res, next) => {
    try {
      const payload = await jsmRequestService.listClientRequests({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        limit: req.query?.limit,
      });
      return res.status(200).json(payload);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export const portalRouter = createPortalRouter();
