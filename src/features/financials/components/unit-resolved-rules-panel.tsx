import React, { useMemo, useState } from 'react';
import {
  House,
  RefreshCw,
  Plus,
  Edit2,
  Ban,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import type { Unit } from '@/types/unit.types';
import type { FinancialRule, TransactionCategory } from '../types';
import { RULE_SCOPE_LABELS, RULE_TYPE_LABELS, formatRuleValue } from '../types';
import type { RuleFormPreset } from './rule-form-modal';

interface UnitResolvedRulesPanelProps {
  units: Unit[];
  categories: TransactionCategory[];
  selectedUnitId: number | null;
  onSelectUnit: (unitId: number) => void;
  resolvedRules: FinancialRule[];
  isLoading: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  onCreateOverride: (preset: RuleFormPreset) => void;
  onEditRule: (rule: FinancialRule) => void;
  onToggleRuleActive: (rule: FinancialRule) => Promise<void>;
  onDeleteRule: (rule: FinancialRule) => Promise<void>;
}

export const UnitResolvedRulesPanel: React.FC<UnitResolvedRulesPanelProps> = ({
  units,
  categories,
  selectedUnitId,
  onSelectUnit,
  resolvedRules,
  isLoading,
  isFetching,
  onRefresh,
  onCreateOverride,
  onEditRule,
  onToggleRuleActive,
  onDeleteRule,
}) => {
  const [showSuppressed, setShowSuppressed] = useState(false);

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? null,
    [units, selectedUnitId]
  );

  // Separate active rules from suppressed (is_active: false) winners.
  // Suppressed rules mean "no charge for this unit" and must NOT appear as active charges.
  const activeRules = useMemo(
    () => resolvedRules.filter((r) => r.is_active),
    [resolvedRules]
  );
  const suppressedRules = useMemo(
    () => resolvedRules.filter((r) => !r.is_active),
    [resolvedRules]
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      {/* Unit Selector Bar */}
      <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-2 min-w-[260px] flex-1 max-w-md">
            <House className="size-4 text-[var(--text-muted)] shrink-0" />
            <select
              value={selectedUnitId ?? ''}
              onChange={(e) => {
                if (e.target.value) onSelectUnit(Number(e.target.value));
              }}
              className="w-full h-10 px-3 text-xs sm:text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
              aria-label="Select unit for resolved financial rules"
            >
              {units.length === 0 && <option value="">No units available</option>}
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.display_code ? `${u.display_code} · ` : ''}
                  {u.name}
                  {u.property?.name ? ` (${u.property.name})` : ''}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs text-[var(--text-secondary)]">
            Override order: Unit beats Property beats Global
          </span>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching || !selectedUnitId}
            className="h-10 px-3 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`size-3.5 ${
                isFetching ? 'animate-spin text-[var(--sage-text)]' : 'text-[var(--text-secondary)]'
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {selectedUnit && (
            <button
              type="button"
              onClick={() =>
                onCreateOverride({
                  scope: 'unit',
                  unit_id: selectedUnit.id,
                  is_active: true,
                })
              }
              className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="size-4" />
              <span>Add Unit Rule</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Winning Rules Table */}
      <StickyHeaderTable
        tableKey={`resolved-rules-${selectedUnitId ?? 'none'}`}
        wrapperClassName="flex-1 min-h-[300px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
        bodyContainerClassName="min-h-[200px]"
        tableClassName="min-w-[820px]"
        colgroup={
          <colgroup>
            <col />
            <col style={{ width: '215px' }} />
            <col style={{ width: '135px' }} />
            <col style={{ width: '175px' }} />
            <col style={{ width: '175px' }} />
            <col style={{ width: '48px' }} />
          </colgroup>
        }
        header={
          <tr className="text-xs font-semibold">
            <th className="py-3 px-4 sm:px-5 whitespace-nowrap">Category</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Source</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Method</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Effective Rate</th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Label</th>
            <th className="py-3 px-3 sm:px-4" />
          </tr>
        }
        body={
          isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <tr key={i} className="animate-pulse">
                <td className="py-4 px-4 sm:px-5"><div className="w-36 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-28 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-28 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4 text-right"><div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" /></td>
              </tr>
            ))
          ) : !selectedUnitId ? (
            <tr>
              <td colSpan={6} className="py-16 px-6 text-center text-xs text-[var(--text-secondary)]">
                Select a unit above to inspect its resolved financial rules.
              </td>
            </tr>
          ) : activeRules.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-16 px-6 text-center">
                <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                  <SlidersHorizontal className="size-5" />
                </div>
                <h4 className="text-sm font-medium text-[var(--text-primary)]">
                  No active charges configured for this unit
                </h4>
              </td>
            </tr>
          ) : (
            activeRules.map((rule) => {
              const cat =
                rule.category ?? categories.find((c) => c.id === rule.category_id);
              const isInherited = rule.scope !== 'unit';
              const inheritedSourceText =
                rule.scope === 'global'
                  ? 'Inherited · Global'
                  : `Inherited · Property (${rule.property?.name || 'Property'})`;

              return (
                <tr
                  key={rule.id}
                  onClick={() => {
                    if (isInherited && selectedUnit) {
                      onCreateOverride({
                        category_id: rule.category_id,
                        scope: 'unit',
                        unit_id: selectedUnit.id,
                        rule_type: rule.rule_type,
                        amount: rule.amount,
                        percent: rule.percent,
                        monthly_cap: rule.monthly_cap,
                        label: rule.label,
                        is_active: true,
                      });
                    } else {
                      onEditRule(rule);
                    }
                  }}
                  className="cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors"
                >
                  <td className="py-3.5 px-4 sm:px-5">
                    <span className="font-medium text-[var(--text-primary)] block truncate">
                      {cat?.name || `Category #${rule.category_id}`}
                    </span>
                    {cat && (
                      <span className="text-[11px] text-[var(--text-muted)] block truncate">
                        {cat.type === 'income' ? 'Income' : 'Expense'} ·{' '}
                        {cat.treatment === 'owner_settlement' ? 'Owner Settlement' : 'Operating'}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4">
                    {isInherited ? (
                      <>
                        <span className="text-xs font-medium text-[var(--text-secondary)] block truncate">
                          {inheritedSourceText}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] block">
                          Fallback from {RULE_SCOPE_LABELS[rule.scope].toLowerCase()} level
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-medium text-[var(--sage-text)] block">
                          Unit Override
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] block">
                          Direct rule on this unit
                        </span>
                      </>
                    )}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap text-[var(--text-secondary)]">
                    {RULE_TYPE_LABELS[rule.rule_type]}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap tabular-nums font-medium text-[var(--text-primary)]">
                    {formatRuleValue(rule)}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 truncate text-[var(--text-secondary)]">
                    {rule.label || '—'}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">
                    {isInherited && selectedUnit ? (
                      <RowActionMenu
                        label={`Actions for inherited rule ${cat?.name || rule.category_id}`}
                        items={[
                          {
                            label: 'Override for Unit',
                            icon: <Edit2 className="size-3.5" />,
                            onClick: () =>
                              onCreateOverride({
                                category_id: rule.category_id,
                                scope: 'unit',
                                unit_id: selectedUnit.id,
                                rule_type: rule.rule_type,
                                amount: rule.amount,
                                percent: rule.percent,
                                monthly_cap: rule.monthly_cap,
                                label: rule.label,
                                is_active: true,
                              }),
                          },
                          {
                            label: 'Suppress for Unit',
                            icon: <Ban className="size-3.5" />,
                            tone: 'warn',
                            onClick: () =>
                              onCreateOverride({
                                category_id: rule.category_id,
                                scope: 'unit',
                                unit_id: selectedUnit.id,
                                rule_type: rule.rule_type,
                                amount: rule.rule_type === 'percent_of_revenue' ? null : 0,
                                percent: rule.rule_type === 'percent_of_revenue' ? 0 : null,
                                label: 'Suppressed for unit',
                                is_active: false,
                              }),
                          },
                        ]}
                      />
                    ) : (
                      <RowActionMenu
                        label={`Actions for unit rule #${rule.id}`}
                        items={[
                          {
                            label: 'Edit Unit Rule',
                            icon: <Edit2 className="size-3.5" />,
                            onClick: () => onEditRule(rule),
                          },
                          {
                            label: 'Suppress Charge',
                            icon: <Ban className="size-3.5" />,
                            tone: 'warn',
                            onClick: () => void onToggleRuleActive(rule),
                          },
                          {
                            label: 'Revert to Inherited',
                            icon: <RotateCcw className="size-3.5" />,
                            tone: 'danger',
                            onClick: () => void onDeleteRule(rule),
                          },
                        ]}
                      />
                    )}
                  </td>
                </tr>
              );
            })
          )
        }
      />

      {/* Suppressed rules kept completely separate from active charges */}
      {suppressedRules.length > 0 && (
        <div className="shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSuppressed((prev) => !prev)}
            className="w-full px-4 sm:px-5 py-2.5 bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-hover)]/60 transition-colors flex items-center justify-between text-xs cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium text-[var(--text-secondary)]">
              <Ban className="size-3.5 text-[var(--warn-text)]" />
              <span>
                Suppressed for this unit ({suppressedRules.length}) — no charge applies
              </span>
            </span>
            <ChevronDown
              className={`size-4 text-[var(--text-muted)] transition-transform ${
                showSuppressed ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showSuppressed && (
            <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-xs">
              {suppressedRules.map((rule) => {
                const cat =
                  rule.category ?? categories.find((c) => c.id === rule.category_id);
                return (
                  <div
                    key={rule.id}
                    className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--text-primary)]">
                        {cat?.name || `Category #${rule.category_id}`}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] ml-2">
                        No charge for this unit
                        {rule.label ? ` · ${rule.label}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onToggleRuleActive(rule)}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                      >
                        Re-enable
                      </button>
                      {rule.scope === 'unit' && (
                        <button
                          type="button"
                          onClick={() => void onDeleteRule(rule)}
                          className="px-2.5 py-1 text-[11px] font-medium rounded-md text-[var(--danger-text)] hover:bg-[var(--danger-wash)] cursor-pointer"
                        >
                          Remove Suppression
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
