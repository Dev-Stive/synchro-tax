import SupportPageContent from './support-page-content';

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string | string[] }>;
}) {
  const { reference } = await searchParams;
  const supportReference = Array.isArray(reference) ? reference[0] : reference;

  return <SupportPageContent supportReference={supportReference} />;
}
