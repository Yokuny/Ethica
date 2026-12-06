import { cn } from 'cn';
import type { ComponentProps } from 'react';

// Native bar with the app identity; a missing value never means zero.
export function Progress({ className, ...props }: ComponentProps<'progress'>) {
  return (
    <progress
      className={cn(
        'h-2 w-full overflow-hidden bg-muted accent-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-webkit-progress-value]:shadow-[inset_0_0_0_1px_var(--highlight)] [&::-moz-progress-bar]:bg-primary [&::-moz-progress-bar]:shadow-[inset_0_0_0_1px_var(--highlight)]',
        className,
      )}
      {...props}
    />
  );
}
