export function PreviewModeBanner({ orgName }: { orgName: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900"
    >
      Preview mode active — viewing portal as <strong>{orgName}</strong>.
    </div>
  );
}
