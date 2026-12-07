import { useRender } from '@base-ui/react/use-render';
import { ChartContainer, ChartTooltip } from '@fielddesk/ui/components/chart';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { cn } from 'cn';
import { ChevronRight } from 'lucide-react';
import type { ReactElement } from 'react';
import { Cell, Pie, PieChart } from 'recharts';
import { t } from '@/lib/helpers/translate.helper.js';

// Identity of each part (no state): the series palette in order; what is grouped or unclassified stays gray.
export const SERIES_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'];
export const NEUTRAL_COLOR = 'var(--status-neutral-indicator)';

export type DonutSlice = {
  key: string;
  label: string;
  amount: number;
  // The amount already written (count or money).
  value: string;
  // Context after the share: change against the previous period, recent count…
  detail?: string;
  // What the part means, in the tooltip of its slice of the donut (AD-346).
  hint?: string;
  // Fixed color (e.g. gray for "without court type"); otherwise the palette by position.
  color?: string;
  // Drill-down: the legend row becomes this link (`<Link to=… search=… />`).
  render?: ReactElement;
};

type CompositionDonutProps = {
  label: string;
  slices: DonutSlice[];
  format: (amount: number) => string;
  // Under the total in the center (e.g. the change against the previous period).
  centerDetail?: string;
  // Parts beyond this many go into one gray "Others (n)".
  limit?: number;
};

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 });

// Parts of one whole (AD-255): a donut with the total in the center and, beside it, the legend written with
// value, share and context, so nothing depends on hovering. Small parts are grouped in "Others". Hovering a slice
// shows its name, value and what it means (AD-346).
export function CompositionDonut({ label, slices, format, centerDetail, limit = 4 }: CompositionDonutProps) {
  const sorted = [...slices].filter((slice) => slice.amount > 0).sort((a, b) => b.amount - a.amount);
  const fixed = sorted.filter((slice) => slice.color);
  const ranked = sorted.filter((slice) => !slice.color);
  const rest = ranked.slice(limit);
  const parts = [
    ...ranked.slice(0, limit).map((slice, index) => ({ ...slice, color: SERIES_COLORS[index] ?? NEUTRAL_COLOR })),
    ...(rest.length
      ? [
          {
            key: 'others',
            label: `${t('remaining')} (${rest.length})`,
            amount: rest.reduce((sum, slice) => sum + slice.amount, 0),
            value: format(rest.reduce((sum, slice) => sum + slice.amount, 0)),
            color: NEUTRAL_COLOR,
          } satisfies DonutSlice,
        ]
      : []),
    ...fixed,
  ];
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  const linked = parts.some((part) => part.render);

  return (
    // By the panel's width, not the screen's: in half a page the legend goes under the donut.
    <div className="@container">
      <div className="grid items-center gap-6 @xl:grid-cols-[11rem_1fr]">
        <div className="relative mx-auto size-44">
          <ChartContainer config={{}} className="aspect-square size-44" role="img" aria-label={label}>
            <PieChart>
              <ChartTooltip content={<SliceTooltip />} wrapperStyle={{ zIndex: 10 }} />
              <Pie
                data={parts}
                dataKey="amount"
                nameKey="label"
                innerRadius="68%"
                outerRadius="100%"
                stroke="var(--background)"
                strokeWidth={2}
                isAnimationActive={false}
              >
                {parts.map((part) => (
                  <Cell key={part.key} fill={part.color} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <ItemTitle className="text-lg leading-tight tracking-tight tabular-nums text-impact">
              {format(total)}
            </ItemTitle>
            {centerDetail && <ItemDescription className="text-xs tabular-nums">{centerDetail}</ItemDescription>}
          </div>
        </div>
        <ul className="flex flex-col gap-0.5">
          {parts.map((part) => (
            <li key={part.key}>
              <LegendRow part={part} share={percent.format(total ? part.amount / total : 0)} linked={linked} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SliceTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: DonutSlice }[] }) {
  const part = payload?.[0]?.payload;
  if (!active || !part) return null;
  return (
    <div className="grid max-w-64 gap-1 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <div className="flex items-center gap-2">
        <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
        <ItemTitle className="flex-1 text-xs font-medium">{part.label}</ItemTitle>
        <ItemTitle className="text-xs font-medium tabular-nums">{part.value}</ItemTitle>
      </div>
      {part.hint && <ItemDescription className="line-clamp-none text-xs">{part.hint}</ItemDescription>}
    </div>
  );
}

function LegendRow({ part, share, linked }: { part: DonutSlice; share: string; linked: boolean }) {
  return useRender({
    defaultTagName: 'div',
    render: part.render,
    props: {
      className: cn(
        'flex items-center gap-3 rounded-md py-1.5',
        part.render &&
          '-mx-2 px-2 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/25',
      ),
      children: (
        <>
          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
          <div className="flex min-w-0 flex-1 flex-col">
            <ItemDescription className="truncate text-foreground">{part.label}</ItemDescription>
            {part.detail && <ItemDescription className="text-xs tabular-nums">{part.detail}</ItemDescription>}
          </div>
          <ItemTitle className="font-medium tabular-nums text-impact">{part.value}</ItemTitle>
          <ItemDescription className="w-10 text-right text-xs tabular-nums">{share}</ItemDescription>
          {linked && (
            <ChevronRight aria-hidden className={cn('size-4 text-muted-foreground', !part.render && 'invisible')} />
          )}
        </>
      ),
    },
  });
}
