'use client';

/**
 * Rôle : Bouton de bascule clair/sombre/système. Trois états cycliques : light → dark → system → light. Icônes Lucide (Sun/Moon/Monitor). Utilise useTheme de next-themes. Le raccourci 'd' est géré séparément dans ThemeProvider.
 *
 * Dépend de :
 *   - apps/web/providers/theme-provider.tsx
 *
 * À implémenter :
 *   - export function ThemeToggle()
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Accessibilité : aria-label dynamique, focus visible, taille 40×40.
 *   - Ne jamais lire document.body.classList — toujours useTheme().
 *   - Rendu placeholder (disabled) avant mounted pour éviter le flash d'hydratation.
 */
import * as React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

import { Button } from '@workspace/ui/components/button';

/**
 * Bouton de bascule clair → sombre → système → clair.
 * Le raccourci 'd' est géré séparément dans ThemeProvider.
 * Évite le flash d'hydratation : rendu placeholder avant mounted.
 */
export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const cycle = () => {
    if (theme === 'light') setTheme('dark');
    else if (theme === 'dark') setTheme('system');
    else setTheme('light');
  };

  const label =
    theme === 'light'
      ? 'Passer en mode sombre'
      : theme === 'dark'
        ? 'Passer en mode système'
        : 'Passer en mode clair';

  if (!mounted) {
    return <Button variant="ghost" size="icon" aria-label="Thème" disabled />;
  }

  return (
    <Button variant="ghost" size="icon" onClick={cycle} aria-label={label} title={label}>
      {theme === 'dark' ? (
        <Moon className="h-4 w-4" aria-hidden="true" />
      ) : theme === 'light' ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Monitor className="h-4 w-4" aria-hidden="true" />
      )}
      <span className="sr-only">
        Thème actuel : {resolvedTheme === 'dark' ? 'sombre' : 'clair'}
      </span>
    </Button>
  );
}
