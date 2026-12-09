#!/usr/bin/env node
/**
 * CLI smoke-test for Task I02 (Magic Link Email via Resend).
 *
 * Usage:
 *   node --env-file-if-exists=.env scripts/sendTestEmail.js --to a3flow.studio@gmail.com --from onboarding@resend.dev
 *   node --env-file-if-exists=.env scripts/sendTestEmail.js --to you@gmail.com --locale en
 *   node scripts/sendTestEmail.js --dry-run
 */

import { renderMagicLinkEmail, sendMagicLinkEmail } from '../src/clients/email.client.js';

function parseArgs(argv) {
  const opts = {
    to: '',
    from: '',
    portal: 'Axentra Client Portal',
    url: `${(process.env.PORTAL_BASE_URL || 'http://localhost:5173').replace(/\/$/, '')}/portal/demo/verify?token=test-magic-link-token`,
    locale: 'id',
    ttl: 15,
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--to' && argv[i + 1]) {
      opts.to = argv[++i];
    } else if (arg === '--from' && argv[i + 1]) {
      opts.from = argv[++i];
    } else if (arg === '--portal' && argv[i + 1]) {
      opts.portal = argv[++i];
    } else if (arg === '--url' && argv[i + 1]) {
      opts.url = argv[++i];
    } else if (arg === '--locale' && argv[i + 1]) {
      opts.locale = argv[++i];
    } else if (arg === '--ttl' && argv[i + 1]) {
      opts.ttl = Number(argv[++i]);
    } else if (arg === '--help' || arg === '-h') {
      console.log(`Usage:
  node --env-file-if-exists=.env scripts/sendTestEmail.js --to <email> [options]

Options:
  --to <email>       Recipient email address (required unless --dry-run)
  --from <sender>    Override EMAIL_FROM (e.g. "Axentra <onboarding@resend.dev>")
  --portal <title>   Portal title (default: "Axentra Client Portal")
  --url <url>        Magic link URL to embed
  --locale <id|en>   Email language (default: "id")
  --ttl <minutes>    Expiry minutes text (default: 15)
  --dry-run          Validate & print rendered email without sending`);
      process.exit(0);
    }
  }
  return opts;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.dryRun) {
    const rendered = renderMagicLinkEmail({
      portalTitle: args.portal,
      magicLinkUrl: args.url,
      expiresInMinutes: args.ttl,
      locale: args.locale,
    });
    console.log('[DRY RUN] Email template rendered successfully.');
    console.log(`Subject : ${rendered.subject}`);
    console.log(`HTML    : ${rendered.html.length} chars`);
    console.log('--- Plain Text Preview ---');
    console.log(rendered.text);
    return;
  }

  if (!args.to) {
    console.error('Error: --to <email> is required (or pass --dry-run).');
    process.exit(1);
  }

  const resolvedFrom = args.from || process.env.EMAIL_FROM || '';
  if (resolvedFrom.includes('example.com')) {
    console.warn(
      'Warning: EMAIL_FROM uses example.com which Resend rejects. Pass --from "Axentra <onboarding@resend.dev>" for sandbox testing or set a verified domain in .env.',
    );
  }

  const result = await sendMagicLinkEmail(
    {
      to: args.to,
      portalTitle: args.portal,
      magicLinkUrl: args.url,
      expiresInMinutes: args.ttl,
      locale: args.locale,
    },
    resolvedFrom ? { from: resolvedFrom } : {},
  );

  console.log('Email sent successfully:');
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(`Failed to send test email: ${err.message}`);
  if (err.code) console.error(`Code: ${err.code} | Status: ${err.status ?? 'n/a'}`);
  process.exit(1);
});
