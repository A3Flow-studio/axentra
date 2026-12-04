import { PreviewModeBanner } from '../../components/PreviewModeBanner';

export function PreviewSection() {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">View as Client</h2>
      <PreviewModeBanner orgName="Alpha (sample)" />
      <p className="text-sm text-slate-600">Task K05: Live client search preview backed by /forge/admin/preview/search.</p>
    </section>
  );
}
