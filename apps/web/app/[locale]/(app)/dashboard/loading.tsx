import { Loading } from '@/components/common/loading';

export default function DashboardLoading() {
  return (
    <main
      aria-busy="true"
      aria-live="polite"
      className="flex flex-1 items-center justify-center px-4 py-12"
    >
      <Loading variant="spinner" size="lg" label="Chargement…" />
    </main>
  );
}
