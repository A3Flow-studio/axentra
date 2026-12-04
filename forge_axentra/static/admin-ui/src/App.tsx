import { useState } from 'react';
import { WizardSection } from './features/wizard/WizardSection';
import { OrgsSection } from './features/orgs/OrgsSection';
import { ArticlesSection } from './features/articles/ArticlesSection';
import { PreviewSection } from './features/preview/PreviewSection';
import { QuestionsSection } from './features/questions/QuestionsSection';
import { DashboardSection } from './features/dashboard/DashboardSection';
import { SettingsSection } from './features/settings/SettingsSection';

type AdminTab = 'wizard' | 'orgs' | 'articles' | 'preview' | 'questions' | 'dashboard' | 'settings';

export function App() {
  const [tab, setTab] = useState<AdminTab>('wizard');

  return (
    <div className="mx-auto max-w-6xl p-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <h1 className="text-xl font-semibold text-slate-900">Axentra Admin Console</h1>
        <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
          {(['wizard', 'orgs', 'articles', 'preview', 'questions', 'dashboard', 'settings'] as AdminTab[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize ${
                  tab === key ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {key}
              </button>
            )
          )}
        </nav>
      </header>
      <main>
        {tab === 'wizard' && <WizardSection />}
        {tab === 'orgs' && <OrgsSection />}
        {tab === 'articles' && <ArticlesSection />}
        {tab === 'preview' && <PreviewSection />}
        {tab === 'questions' && <QuestionsSection />}
        {tab === 'dashboard' && <DashboardSection />}
        {tab === 'settings' && <SettingsSection />}
      </main>
    </div>
  );
}
