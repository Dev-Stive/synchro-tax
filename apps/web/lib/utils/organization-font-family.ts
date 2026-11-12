/** Returns the self-hosted font stack for a supported organization theme font. */
export function organizationFontFamilyStack(
  fontFamily: string | null | undefined,
): string | undefined {
  switch (fontFamily) {
    case 'inter':
      return 'var(--font-organization-inter), sans-serif';
    case 'manrope':
      return 'var(--font-organization-manrope), sans-serif';
    case 'geist':
      return 'var(--font-organization-geist), sans-serif';
    case 'system-ui':
      return 'system-ui, sans-serif';
    default:
      return undefined;
  }
}
