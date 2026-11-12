import * as React from 'react';
import { cn } from 'cn';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'field-sizing-content border-input bg-input/20 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 flex min-h-16 w-full resize-none rounded-md border px-2 py-2 text-sm outline-none transition-colors focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        'group-data-[variant=underline]/field:border-input group-data-[variant=underline]/field:rounded-none group-data-[variant=underline]/field:border-0 group-data-[variant=underline]/field:border-b group-data-[variant=underline]/field:bg-transparent group-data-[variant=underline]/field:bg-[linear-gradient(var(--color-primary),var(--color-primary))] group-data-[variant=underline]/field:bg-[length:0%_2px] group-data-[variant=underline]/field:bg-[left_bottom] group-data-[variant=underline]/field:bg-no-repeat group-data-[variant=underline]/field:transition-[background-size] group-data-[variant=underline]/field:duration-300 group-data-[variant=underline]/field:focus:bg-[length:100%_2px] group-data-[variant=underline]/field:focus-visible:ring-0',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
