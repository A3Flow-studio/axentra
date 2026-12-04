import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';

export function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-xl font-semibold text-slate-900">{t('portal.signInTitle')}</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="work-email" className="block text-sm font-medium text-slate-700">
              {t('portal.emailLabel')}
            </label>
            <input
              id="work-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('portal.emailPlaceholder')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>
          <Button type="submit" className="w-full">
            {t('portal.sendMagicLink')}
          </Button>
        </form>
        <div aria-live="polite" className="mt-4 text-sm text-slate-600">
          {submitted ? t('portal.neutralSentMessage') : null}
        </div>
      </div>
    </main>
  );
}
