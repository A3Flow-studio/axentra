import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconShield, IconSparkles } from '../../components/ui/Icons';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';

export function AssistantPage() {
  const slug = usePortalSlug();
  const { user } = usePortalSession();
  const [params] = useSearchParams();
  const [question, setQuestion] = useState(params.get('q') || '');
  const [answer, setAnswer] = useState<string | null>(null);

  function handleAsk(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    const orgNames = user.orgs.map((o) => o.name).join(' and ');
    setAnswer(
      `Scoped mock response for ${orgNames}: checked only aud-all and organization-labeled Confluence guides for "${question.trim()}". Full AI citations and JSM escalation connect in D10 / A02.`
    );
  }

  return (
    <div className="p-5 sm:p-7 max-w-3xl space-y-5">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] px-3 py-1 text-xs font-medium text-[#0F766E]">
          <IconShield size={13} />
          <span>Scoped to {user.orgs.map((o) => o.name).join(' + ')}</span>
        </div>
        <h1 className="pt-1 text-xl sm:text-2xl font-semibold tracking-tight text-[#101C36]">
          AI Assistant
        </h1>
      </div>

      <Card className="p-5 space-y-4">
        <form onSubmit={handleAsk} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about your organization guides"
            aria-label="Ask a question"
            className="min-h-11 flex-1 rounded-full border border-[#E2E8F0] px-4 text-base text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          />
          <Button type="submit" rounded="full">
            <IconSparkles size={15} />
            <span>Ask</span>
          </Button>
        </form>

        {answer && (
          <div className="rounded-[16px] border border-[#C7DCFE] bg-[#DCEBFE]/60 p-4 text-sm text-[#101C36] space-y-3">
            <p>{answer}</p>
            <Link
              to={`/portal/${slug}/requests`}
              className="inline-block text-xs font-semibold text-[#315CEB] hover:underline"
            >
              Escalate to JSM request
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
