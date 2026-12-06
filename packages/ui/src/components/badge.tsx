import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from '../lib/utils.js';

// Status badge: the pastel pair and inner ring of a tone, derived from the theme in theme.css (`tone-*`).
const tone = {
  success: 'tone-success',
  warning: 'tone-warning',
  error: 'tone-error',
  info: 'tone-info',
  neutral: 'tone-neutral',
  orange: 'tone-orange',
  cyan: 'tone-cyan',
  violet: 'tone-violet',
} as const;

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-sm px-2 py-1 font-sans text-xs font-medium whitespace-nowrap ring-1 ring-inset [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        default: tone.info,
        secondary: tone.neutral,
        outline: 'bg-transparent text-foreground ring-border',
        muted: 'bg-transparent text-muted-foreground ring-transparent',
        success: tone.success,
        warning: tone.warning,
        error: tone.error,
        info: tone.info,
        neutral: tone.neutral,
        orange: tone.orange,
        cyan: tone.cyan,
        violet: tone.violet,
        // Domain states mapped to the five tones.
        active: tone.success,
        pending: tone.warning,
        waiting: tone.info,
        confirmed: tone.success,
        completed: tone.success,
        in_progress: tone.info,
        no_show: tone.error,
        canceled: tone.neutral,
        canceled_by_patient: tone.warning,
        canceled_by_professional: tone.warning,
        partial: tone.warning,
        paid: tone.success,
        refund: tone.info,
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

function Badge({
  className,
  variant,
  render,
  ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: 'span',
    render,
    props: mergeProps<'span'>({ className: cn(badgeVariants({ variant }), className) }, props),
    state: { slot: 'badge' },
  });
}

// Status dot. The domain states use the same tone map as Badge.
const dotTone: Record<keyof typeof tone, string> = {
  success: 'bg-tone-success',
  warning: 'bg-tone-warning',
  error: 'bg-tone-error',
  info: 'bg-tone-info',
  neutral: 'bg-subtle-foreground',
  orange: 'bg-tone-orange',
  cyan: 'bg-tone-cyan',
  violet: 'bg-tone-violet',
};

const variantTone: Partial<Record<BadgeVariant, keyof typeof tone>> = {
  success: 'success',
  active: 'success',
  confirmed: 'success',
  completed: 'success',
  paid: 'success',
  warning: 'warning',
  pending: 'warning',
  canceled_by_patient: 'warning',
  canceled_by_professional: 'warning',
  partial: 'warning',
  error: 'error',
  no_show: 'error',
  info: 'info',
  orange: 'orange',
  cyan: 'cyan',
  violet: 'violet',
  waiting: 'info',
  in_progress: 'info',
  refund: 'info',
};

type BadgeIndicatorProps = useRender.ComponentProps<'span'> & {
  variant?: BadgeVariant;
  // Raw color (hex/CSS) of a tenant-configurable status; it beats `variant`.
  color?: string;
  pulse?: boolean;
  children?: ReactNode;
};

function Dot({
  variant,
  color,
  pulse,
  className,
}: Pick<BadgeIndicatorProps, 'variant' | 'color' | 'pulse' | 'className'>) {
  const colorClass = color ? undefined : dotTone[variantTone[variant ?? 'pending'] ?? 'neutral'];
  const style = color ? { backgroundColor: color } : undefined;
  return (
    <span className={cn('relative flex size-2', className)}>
      {pulse && (
        <span
          className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-75', colorClass)}
          style={style}
        />
      )}
      <span className={cn('relative inline-flex size-2 rounded-full', colorClass)} style={style} />
    </span>
  );
}

function BadgeIndicator({ className, variant, color, pulse = false, render, children, ...props }: BadgeIndicatorProps) {
  const hasChildren = Boolean(children);
  // useRender is a hook: it always runs; `enabled` decides whether there is a wrapper.
  const rendered = useRender({
    enabled: hasChildren,
    defaultTagName: 'span',
    render,
    props: mergeProps<'span'>(
      {
        className: cn(
          'inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap font-sans text-xs font-medium',
          className,
        ),
        children: (
          <>
            <Dot variant={variant} color={color} pulse={pulse} />
            {children}
          </>
        ),
      },
      props,
    ),
    state: { slot: 'badge-indicator' },
  });
  return hasChildren ? rendered : <Dot variant={variant} color={color} pulse={pulse} className={className} />;
}

export type IndicatorVariant = BadgeVariant;
export { Badge, BadgeIndicator, badgeVariants };
