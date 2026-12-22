import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import {
  formatCompactPHP,
  type RevenuePerformanceData,
  type RevenueRange,
} from '../dashboard-metrics';

interface RevenuePerformanceCardProps {
  data: RevenuePerformanceData;
  range: RevenueRange;
  onRangeChange: (next: RevenueRange) => void;
  isLoading?: boolean;
}

const RANGE_OPTIONS: { value: RevenueRange; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
];

export function RevenuePerformanceCard({
  data,
  range,
  onRangeChange,
  isLoading = false,
}: RevenuePerformanceCardProps) {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || isLoading) return;

    const instance =
      echarts.getInstanceByDom(el) ??
      echarts.init(el, undefined, { renderer: 'svg' });
    chartInstanceRef.current = instance;

    const resolveTokenRgb = (
      tokenName: string,
      alpha = 1
    ): string => {
      const raw = getComputedStyle(document.documentElement)
        .getPropertyValue(tokenName)
        .trim();
      if (!raw) return alpha < 1 ? `rgba(0, 0, 0, ${alpha})` : 'rgb(0, 0, 0)';
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext('2d');
      if (!ctx) return raw;
      ctx.fillStyle = raw;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return alpha < 1
        ? `rgba(${r}, ${g}, ${b}, ${alpha})`
        : `rgb(${r}, ${g}, ${b})`;
    };

    const renderChart = () => {
      const textMuted = resolveTokenRgb('--text-muted');
      const borderSubtle = resolveTokenRgb('--border-subtle');
      const bgSurface = resolveTokenRgb('--bg-surface');
      const textPrimary = resolveTokenRgb('--text-primary');
      const lineColor = resolveTokenRgb('--cta');
      const areaTop = resolveTokenRgb('--cta', 0.18);
      const areaBottom = resolveTokenRgb('--cta', 0.01);

      instance.setOption({
        animationDuration: 350,
        grid: {
          top: 16,
          right: 14,
          bottom: 26,
          left: 44,
        },
        tooltip: {
          trigger: 'axis',
          backgroundColor: bgSurface,
          borderColor: borderSubtle,
          borderWidth: 1,
          textStyle: {
            color: textPrimary,
            fontSize: 12,
          },
          axisPointer: {
            type: 'line',
            lineStyle: {
              color: lineColor,
              width: 1,
              type: 'dashed',
            },
          },
          formatter: (params: unknown) => {
            const arr = Array.isArray(params) ? params : [params];
            const first = arr[0] as { dataIndex?: number } | undefined;
            const pt = data.points[first?.dataIndex ?? 0];
            if (!pt) return '';
            return [
              `<div style="font-weight:600;margin-bottom:2px;">${pt.label}</div>`,
              `<div style="font-variant-numeric:tabular-nums;">${formatCompactPHP(pt.value)}</div>`,
              `<div style="color:${textMuted};font-size:11px;">${pt.bookings} booking${pt.bookings === 1 ? '' : 's'}</div>`,
            ].join('');
          },
        },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: data.points.map((p) => p.label),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: textMuted,
            fontSize: 11,
            margin: 12,
          },
        },
        yAxis: {
          type: 'value',
          splitNumber: 4,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: textMuted,
            fontSize: 11,
            formatter: (val: number) =>
              val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`,
          },
          splitLine: {
            lineStyle: {
              color: borderSubtle,
              type: 'dashed',
              opacity: 0.75,
            },
          },
        },
        series: [
          {
            type: 'line',
            smooth: 0.42,
            showSymbol: false,
            symbol: 'circle',
            symbolSize: 7,
            data: data.points.map((p) => p.value),
            lineStyle: {
              color: lineColor,
              width: 2.25,
            },
            itemStyle: {
              color: lineColor,
              borderColor: bgSurface,
              borderWidth: 2,
            },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: areaTop },
                { offset: 1, color: areaBottom },
              ]),
            },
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
  }, [data.points, isLoading]);

  useEffect(() => {
    return () => {
      chartInstanceRef.current?.dispose();
      chartInstanceRef.current = null;
    };
  }, []);

  const rangeWindowLabel =
    range === '7d' ? 'prior 7 days' : range === '30d' ? 'prior 30 days' : 'prior 90 days';
  const isPositive = data.deltaPercent !== null && data.deltaPercent >= 0;

  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
            Revenue Performance
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Confirmed booking value across all properties
          </p>
        </div>

        <div
          role="group"
          aria-label="Revenue timeframe"
          className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] self-start"
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onRangeChange(opt.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
          {formatCompactPHP(data.total)}
        </span>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {data.deltaPercent !== null && (
            <span
              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                isPositive ? 'text-[var(--sage-text)]' : 'text-[var(--danger-text)]'
              }`}
            >
              {isPositive ? (
                <TrendingUp className="size-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="size-3.5" aria-hidden="true" />
              )}
              {isPositive ? '+' : ''}
              {data.deltaPercent.toFixed(1)}%
            </span>
          )}
          <span className="text-[var(--text-secondary)]">
            {data.deltaPercent !== null
              ? `vs. ${rangeWindowLabel} · `
              : ''}
            {data.bookingCount} booking{data.bookingCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="h-[220px] rounded-lg bg-[var(--bg-subtle)] animate-pulse" />
      ) : data.points.length === 0 || data.total === 0 ? (
        <div className="h-[220px] rounded-lg bg-[var(--bg-subtle)]/50 border border-dashed border-[var(--border-strong)] flex items-center justify-center text-xs text-[var(--text-muted)]">
          No confirmed booking revenue in this timeframe.
        </div>
      ) : (
        <div
          ref={chartContainerRef}
          className="h-[220px] w-full min-w-0"
          aria-label="Revenue trend chart"
        />
      )}
    </section>
  );
}
