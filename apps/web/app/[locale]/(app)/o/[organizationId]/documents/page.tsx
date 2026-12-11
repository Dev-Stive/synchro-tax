import { redirect } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';

export default async function DocumentsIndexPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  redirect({ href: `/o/${organizationId}/documents/documents`, locale: locale as Locale });
}
