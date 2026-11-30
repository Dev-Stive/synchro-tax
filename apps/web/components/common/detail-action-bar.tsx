import type { ReactNode } from 'react';

import { cn } from '@workspace/ui/lib/utils';

/** Barre d’actions persistante et uniforme pour les fiches de détail. */
interface DetailActionBarProps {
  children: ReactNode;
  className?: string;
}

export function DetailActionBar({ children, className }: DetailActionBarProps) {
  return (
    <footer
      className={cn(
        'border-border/70 bg-background/95 sticky -bottom-5 z-10 mt-auto flex flex-wrap items-center justify-end gap-2 border-t px-1 pb-5 pt-4 backdrop-blur-md',
        className,
      )}
    >
      {children}
    </footer>
  );
}
