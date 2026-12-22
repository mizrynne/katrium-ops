import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { getOtaConfig } from '@/features/bookings/types';
import {
  formatCompactPHP,
  formatShortMonthName,
  type BookingSourcesData,
} from '../dashboard-metrics';
import {
  resolveTailwindBgColor,
  resolveTokenRgb,
} from '../resolve-theme-color';

interface BookingSourcesCardProps {
  data: BookingSourcesData;
  activeMonth: string;
  isLoading?: boolean;
}

export function BookingSourcesCard({
  data,
  activeMonth,
  isLoading = false,
}: BookingSourcesCardProps) {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);
  const directDelta = data.directDeltaPct;

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || isLoading || data.items.length === 0) return;

    const instance =
      echarts.getInstanceByDom(el) ??
      echarts.init(el, undefined, { renderer: 'svg' });
    chartInstanceRef.current = instance;

    const renderChart = () => {
      const bgSurface = resolveTokenRgb('--bg-surface');
      const borderSubtle = resolveTokenRgb('--border-subtle');
      const textPrimary = resolveTokenRgb('--text-primary');
      const textMuted = resolveTokenRgb('--text-muted');

      const seriesData = data.items.map((item) => {
        const ota = getOtaConfig(item.channel);
        return {
          name: item.label,
          value: item.count,
          sharePct: item.sharePct,
          revenue: item.revenue,
          itemStyle: {
            color: resolveTailwindBgColor(ota.legendDot),
            borderColor: bgSurface,
            borderWidth: 2,
          },
        };
      });

      instance.setOption({
        animationDuration: 320,
        tooltip: {
          trigger: 'item',
          backgroundColor: bgSurface,
          borderColor: borderSubtle,
          borderWidth: 1,
          textStyle: {
            color: textPrimary,
            fontSize: 12,
          },
          formatter: (params: unknown) => {
            const p = params as {
              name: string;
              value: number;
              data?: { sharePct: number; revenue: number };
            };
            const d = p.data;
            if (!d) return '';
            return [
              `<div style="font-weight:600;margin-bottom:2px;">${p.name}</div>`,
              `<div style="font-variant-numeric:tabular-nums;">${d.sharePct}% (${p.value} booking${p.value === 1 ? '' : 's'})</div>`,
              `<div style="color:${textMuted};font-size:11px;font-variant-numeric:tabular-nums;">${formatCompactPHP(d.revenue)}</div>`,
            ].join('');
          },
        },
        series: [
          {
            name: 'Booking Sources',
            type: 'pie',
            radius: '82%',
            center: ['50%', '50%'],
            avoidLabelOverlap: true,
            label: { show: false },
            labelLine: { show: false },
            emphasis: {
              scale: true,
              scaleSize: 4,
              itemStyle: {
                shadowBlur: 12,
                shadowOffsetY: 3,
                shadowColor: 'rgba(0, 0, 0, 0.14)',
              },
            },
            data: seriesData,
          },
        ],
      });
    };

    renderChart();

    const resizeObserver = new ResizeObserver(() => {
      instance.resize();
    });
    resizeObserver.observe(el);

    const themeObserver = new MutationObserver(() => {
      renderChart();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
    };
  }, [data.items, isLoading]);

  useEffect(() => {
    return () => {
      chartInstanceRef.current?.dispose();
      chartInstanceRef.current = null;
    };
  }, []);

  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
            Booking Sources
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {data.totalBookings} confirmed booking
            {data.totalBookings === 1 ? '' : 's'} ·{' '}
            {formatShortMonthName(activeMonth)}
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4 py-2">
            <div className="size-36 mx-auto rounded-full bg-[var(--bg-subtle)] animate-pulse" />
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-3.5 w-full rounded bg-[var(--bg-subtle)] animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : data.items.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            No confirmed bookings in {formatShortMonthName(activeMonth)}.
          </div>
        ) : (
          <div className="space-y-3">
            <div
              ref={chartContainerRef}
              className="h-[156px] w-full min-w-0"
              role="img"
              aria-label="Booking sources pie chart"
            />

            <div className="space-y-2">
              {data.items.map((item) => {
                const ota = getOtaConfig(item.channel);
                return (
                  <div
                    key={item.channel}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`size-2.5 rounded-full shrink-0 ${ota.legendDot}`}
                        aria-hidden="true"
                      />
                      <span className="text-[var(--text-primary)] truncate">
                        {item.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {item.count}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)] w-9 text-right">
                        {item.sharePct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="pt-3.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs gap-2">
        <span className="text-[var(--text-secondary)]">
          Ktrium booking share
        </span>
        <span
          className={`font-semibold tabular-nums ${
            directDelta !== null && directDelta < 0
              ? 'text-[var(--danger-text)]'
              : 'text-[var(--sage-text)]'
          }`}
        >
          {directDelta !== null && directDelta !== 0
            ? `${directDelta > 0 ? '+' : ''}${directDelta}%`
            : `${data.directSharePct}%`}
        </span>
      </div>
    </section>
  );
}
