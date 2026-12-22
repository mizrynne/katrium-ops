import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import * as echarts from 'echarts';
import { ArrowRight } from 'lucide-react';
import { formatAuditMonthLabel } from '@/features/financials/ledger-types';
import type { PortfolioHealthData } from '../dashboard-metrics';
import { resolveTokenRgb } from '../resolve-theme-color';

interface PortfolioHealthCardProps {
  data: PortfolioHealthData;
  activeMonth: string;
  canViewUnits: boolean;
  isLoading?: boolean;
}

const PROPERTY_PALETTE_TOKENS = [
  { token: '--cta', alpha: 1, swatchClass: 'bg-[var(--cta)]' },
  { token: '--brand-solid', alpha: 1, swatchClass: 'bg-[var(--brand-solid)]' },
  { token: '--warn-text', alpha: 0.78, swatchClass: 'bg-[var(--warn-text)]/80' },
  { token: '--sage-text', alpha: 0.55, swatchClass: 'bg-[var(--sage-text)]/55' },
  { token: '--border-strong', alpha: 1, swatchClass: 'bg-[var(--border-strong)]' },
  { token: '--brand', alpha: 0.65, swatchClass: 'bg-[var(--brand)]/65' },
];

export function PortfolioHealthCard({
  data,
  activeMonth,
  canViewUnits,
  isLoading = false,
}: PortfolioHealthCardProps) {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);

  const contributingProperties = data.properties.filter((p) => p.nightsBooked > 0);
  const hasChartData = contributingProperties.length > 0;

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || isLoading || !hasChartData) return;

    const instance =
      echarts.getInstanceByDom(el) ??
      echarts.init(el, undefined, { renderer: 'svg' });
    chartInstanceRef.current = instance;

    const renderChart = () => {
      const bgSurface = resolveTokenRgb('--bg-surface');
      const borderSubtle = resolveTokenRgb('--border-subtle');
      const textPrimary = resolveTokenRgb('--text-primary');
      const textMuted = resolveTokenRgb('--text-muted');

      const seriesData = data.properties
        .map((prop, idx) => ({ prop, idx }))
        .filter(({ prop }) => prop.nightsBooked > 0)
        .map(({ prop, idx }) => {
          const swatch = PROPERTY_PALETTE_TOKENS[idx % PROPERTY_PALETTE_TOKENS.length];
          return {
            name: prop.name,
            value: prop.nightsBooked,
            contributionPct: prop.contributionPct,
            occupancyPct: prop.occupancyPct,
            availableNights: prop.availableNights,
            unitCount: prop.unitCount,
            itemStyle: {
              color: resolveTokenRgb(swatch.token, swatch.alpha),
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
              data?: {
                contributionPct: number;
                occupancyPct: number;
                availableNights: number;
                unitCount: number;
              };
            };
            const d = p.data;
            if (!d) return '';
            return [
              `<div style="font-weight:600;margin-bottom:2px;">${p.name}</div>`,
              `<div style="font-variant-numeric:tabular-nums;">${d.contributionPct}% of total occupancy</div>`,
              `<div style="color:${textMuted};font-size:11px;font-variant-numeric:tabular-nums;">${p.value}/${d.availableNights} nights · ${d.occupancyPct}% occ.</div>`,
            ].join('');
          },
        },
        series: [
          {
            name: 'Property Health',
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
  }, [data.properties, hasChartData, isLoading]);

  useEffect(() => {
    return () => {
      chartInstanceRef.current?.dispose();
      chartInstanceRef.current = null;
    };
  }, []);

  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
              Property Health
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Contribution to total occupancy · {formatAuditMonthLabel(activeMonth)}
            </p>
          </div>
          {canViewUnits && (
            <Link
              to="/units"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:text-[var(--brand-nav-text)] hover:underline whitespace-nowrap shrink-0"
            >
              <span>All units</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-4 py-2">
            <div className="size-36 mx-auto rounded-full bg-[var(--bg-subtle)] animate-pulse" />
            <div className="space-y-2">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-3.5 w-full rounded bg-[var(--bg-subtle)] animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : data.properties.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            No active properties found.
          </div>
        ) : (
          <div className="space-y-3">
            {hasChartData ? (
              <div
                ref={chartContainerRef}
                className="h-[156px] w-full min-w-0"
                role="img"
                aria-label="Property contribution to total occupancy pie chart"
              />
            ) : (
              <div className="h-[156px] flex items-center justify-center">
                <div className="size-28 rounded-full border-2 border-dashed border-[var(--border-strong)] flex items-center justify-center text-center px-3 text-[11px] text-[var(--text-muted)]">
                  No booked nights yet
                </div>
              </div>
            )}

            <div className="space-y-2">
              {data.properties.map((prop, idx) => {
                const swatch = PROPERTY_PALETTE_TOKENS[idx % PROPERTY_PALETTE_TOKENS.length];
                return (
                  <div
                    key={prop.propertyId}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`size-2.5 rounded-full shrink-0 ${
                          prop.nightsBooked > 0
                            ? swatch.swatchClass
                            : 'bg-[var(--bg-subtle)] border border-[var(--border-strong)]'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className="text-[var(--text-primary)] truncate"
                        title={`${prop.name} (${prop.nightsBooked}/${prop.availableNights} nights · ${prop.occupancyPct}% occ.)`}
                      >
                        {prop.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {prop.nightsBooked}n
                      </span>
                      <span className="font-semibold text-[var(--text-primary)] w-9 text-right">
                        {prop.contributionPct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="pt-3.5 border-t border-[var(--border-subtle)] grid grid-cols-3 gap-3">
        <div>
          <span className="font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums block leading-tight">
            {data.averageOccupancy}%
          </span>
          <span className="text-[11px] text-[var(--text-secondary)]">
            Average
          </span>
        </div>
        <div>
          <span className="font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums block leading-tight">
            {data.activeCount}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)]">
            Active
          </span>
        </div>
        <div>
          <span className="font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums block leading-tight">
            {data.idleCount}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)]">Idle</span>
        </div>
      </div>
    </section>
  );
}
