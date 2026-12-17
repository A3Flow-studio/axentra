import { Router } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/requireSession.js';
import { createLoginRateLimiter, createRequestRateLimiter, rateLimit } from '../middleware/rateLimit.js';
import { createAiQuotaMiddleware } from '../middleware/aiQuota.js';
import {
  createDemoSession,
  listDemoPersonas,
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

const updateMeBodySchema = z.object({
  preferredLanguage: z.enum(['en', 'id']),
});

const chatBodySchema = z.object({
  question: z.string().trim().min(2).max(1000),
  conversationId: z.coerce.number().int().positive().max(2_147_483_647).optional(),
});

const createRequestBodySchema = z.object({
  summary: z.string().trim().min(3).max(200),
  details: z.string().trim().max(4000).optional(),
  description: z.string().trim().max(4000).optional(),
  conversationId: z.coerce.number().int().positive().max(2_147_483_647).optional(),
  orgName: z.string().trim().max(200).optional(),
  priority: z.enum(['High', 'Normal', 'Low']).optional(),
});

const REQUEST_FIELD_MESSAGES = {
  summary: 'summary must be between 3 and 200 characters',
  details: 'details must be at most 4000 characters',
  description: 'description must be at most 4000 characters',
  conversationId: 'conversationId must be a valid conversation id',
  orgName: 'orgName must be at most 200 characters',
  priority: 'priority must be one of High, Normal, Low',
};

// Reports the first invalid field instead of always blaming `summary`.
function describeRequestValidationError(zodError) {
  const field = zodError?.issues?.[0]?.path?.[0];
  return REQUEST_FIELD_MESSAGES[field] ?? 'Invalid request body';
}

function validateChatBody(req, res, next) {
  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    const field = parsed.error?.issues?.[0]?.path?.[0];
    return res.status(400).json({
      error:
        field === 'conversationId'
          ? 'conversationId must be a valid conversation id'
          : 'question must be between 2 and 1000 characters',
      code: 'VALIDATION_ERROR',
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
  listDemoPersonasFn = listDemoPersonas,
  createDemoSessionFn = createDemoSession,
  demoRateLimitMiddleware = rateLimit({ windowMs: 60_000, max: 30 }),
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

  // Public portal metadata lookup used to validate tenant existence before sign-in
  router.get('/public-info', demoRateLimitMiddleware, async (req, res, next) => {
    try {
      const info = await portalService.getPublicPortalInfo({ tenantSlug: req.params.slug });
      if (!info) {
        return res.status(404).json({ error: 'Portal not found' });
      }
      return res.status(200).json(info);
    } catch (err) {
      return next(err);
    }
  });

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
        return res.status(400).json({
          ok: false,
          error: 'Sign-in link is invalid or has expired.',
          code: 'INVALID_MAGIC_LINK',
        });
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

  // Demo tenants only: sign in as a seeded sample person without an email round trip (Task J07).
  router.get('/auth/demo-personas', demoRateLimitMiddleware, async (req, res, next) => {
    try {
      const personas = await listDemoPersonasFn({ tenantSlug: req.params.slug });
      return res.status(200).json({ personas });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/demo-login', demoRateLimitMiddleware, async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const result = await createDemoSessionFn({ tenantSlug: req.params.slug, email });
      if (!result.ok) {
        return res.status(404).json({
          error: 'Demo sign-in is not available for this portal.',
          code: 'DEMO_UNAVAILABLE',
        });
      }

      res.cookie(SESSION_COOKIE_NAME, result.sessionToken, {
        ...getSessionCookieBaseOptions({ req, nodeEnv, portalBaseUrl }),
        maxAge: SESSION_TTL_MS,
      });
      return res.status(200).json({ ok: true, email: result.email, tenantSlug: result.tenantSlug });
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

  router.patch('/me', async (req, res, next) => {
    const parsed = updateMeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'preferredLanguage must be en or id',
        code: 'VALIDATION_ERROR',
      });
    }
    try {
      const updated = await portalService.updateUserPreferences({
        tenantId: req.tenant.id,
        clientUserId: req.clientUser.id,
        preferredLanguage: parsed.data.preferredLanguage,
      });
      if (!updated) {
        return res.status(404).json({ error: 'User not found', code: 'USER_NOT_FOUND' });
      }
      return res.status(200).json(updated);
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
        return res.status(404).json({ error: 'Article not found', code: 'ARTICLE_NOT_FOUND' });
      }
      return res.status(200).json(detail);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/articles/:id/feedback', async (req, res, next) => {
    const parsed = feedbackBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'helpful must be a boolean', code: 'VALIDATION_ERROR' });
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
        return res.status(404).json({ error: 'Article not found', code: 'ARTICLE_NOT_FOUND' });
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
        return res.status(404).json({ error: 'Conversation not found', code: 'CONVERSATION_NOT_FOUND' });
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
        error: describeRequestValidationError(parsed.error),
        code: 'VALIDATION_ERROR',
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
        return res.status(404).json({ error: 'Conversation not found', code: 'CONVERSATION_NOT_FOUND' });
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
        forceRefresh: req.query?.refresh === '1' || req.query?.refresh === 'true',
      });
      return res.status(200).json(payload);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export const portalRouter = createPortalRouter();
