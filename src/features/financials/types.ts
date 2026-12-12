import type { Paginated, Item, PaginatedMeta } from '@/features/users/types';

export type CategoryType = 'income' | 'expense';
export type CategoryTreatment = 'operating' | 'owner_settlement';
export type RuleScope = 'global' | 'property' | 'unit';
export type RuleType =
  | 'flat_per_booking'
  | 'flat_per_night'
  | 'flat_monthly'
  | 'percent_of_revenue';

export interface TransactionCategory {
  id: number;
  name: string;
  slug: string; // immutable
  type: CategoryType;
  treatment: CategoryTreatment; // owner_settlement = only affects owner's remittance, never Net Profit
  statement_line: string; // groups categories into printed statement lines, e.g. "misc"
  owner_addback: boolean; // true for prorated dues: added back to owner in remittance
  requires_monthly_entry: boolean; // statement approval needs a row (electric, water); a ₱0 row counts
  is_system_locked: boolean; // cannot be deleted; type/treatment/owner_addback/is_active are fixed
  is_active: boolean;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface FinancialRule {
  id: number;
  category_id: number;
  category?: TransactionCategory;
  scope: RuleScope;
  property_id: number | null;
  property?: { id: number; code: string; name: string } | null;
  unit_id: number | null;
  unit?: { id: number; code: string; name: string } | null;
  rule_type: RuleType;
  amount: number | null; // null only for percent_of_revenue
  percent: number | null; // only for percent_of_revenue (0-100)
  monthly_cap: number | null; // only for flat_per_night
  label: string | null; // printed next to the line, e.g. "Globe"
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

// POST /transaction-categories
export interface StoreCategoryBody {
  name: string;
  slug?: string | null; // omit to auto-generate
  type: CategoryType;
  treatment?: CategoryTreatment; // default "operating"
  statement_line: string; // [a-z0-9_]+
  owner_addback?: boolean; // operating expense categories only
  requires_monthly_entry?: boolean;
  is_active?: boolean;
  sort_order?: number;
}

// PUT/PATCH /transaction-categories/{id}: Partial<Omit<StoreCategoryBody, "slug">>. Sending slug returns 422.
export type UpdateCategoryBody = Partial<Omit<StoreCategoryBody, 'slug'>>;

// POST /financial-rules
export interface StoreRuleBody {
  category_id: number;
  scope: RuleScope;
  property_id?: number; // required iff scope = "property", forbidden otherwise
  unit_id?: number; // required iff scope = "unit", forbidden otherwise
  rule_type: RuleType;
  amount?: number; // required unless percent_of_revenue (then forbidden)
  percent?: number; // required for percent_of_revenue (then amount forbidden)
  monthly_cap?: number | null; // flat_per_night only
  label?: string | null;
  is_active?: boolean;
}

// PUT/PATCH /financial-rules/{id}: only amount, percent, monthly_cap, label, is_active.
// category_id, scope, property_id, unit_id, rule_type are immutable (422). Delete and recreate instead.
export interface UpdateRuleBody {
  amount?: number;
  percent?: number;
  monthly_cap?: number | null;
  label?: string | null;
  is_active?: boolean;
}

export interface ListCategoriesParams {
  type?: CategoryType;
  treatment?: CategoryTreatment;
  is_active?: boolean;
}

export interface ListRulesParams {
  scope?: RuleScope;
  category_id?: number;
  property_id?: number;
  unit_id?: number;
  is_active?: boolean;
  per_page?: number;
  page?: number;
}

export type CategoryListResponse = { data: TransactionCategory[] };
export type CategoryItemResponse = Item<TransactionCategory>;
export type RuleListResponse = Paginated<FinancialRule>;
export type RuleItemResponse = Item<FinancialRule>;
export type ResolvedRulesResponse = { data: FinancialRule[] };
export type { PaginatedMeta };

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  income: 'Income',
  expense: 'Expense',
};

export const CATEGORY_TREATMENT_LABELS: Record<CategoryTreatment, string> = {
  operating: 'Operating',
  owner_settlement: 'Owner Settlement',
};

export const RULE_SCOPE_LABELS: Record<RuleScope, string> = {
  global: 'Global',
  property: 'Property',
  unit: 'Unit',
};

export const RULE_TYPE_LABELS: Record<RuleType, string> = {
  flat_per_booking: 'Flat per Booking',
  flat_per_night: 'Flat per Night',
  flat_monthly: 'Flat Monthly',
  percent_of_revenue: '% of Revenue',
};

export function getAllowedRuleTypes(category?: TransactionCategory | null): RuleType[] {
  if (!category) {
    return ['flat_per_booking', 'flat_per_night', 'flat_monthly', 'percent_of_revenue'];
  }
  if (category.treatment === 'owner_settlement') {
    return ['flat_monthly'];
  }
  if (category.type === 'income') {
    return ['flat_per_booking', 'flat_per_night', 'flat_monthly'];
  }
  return ['flat_per_booking', 'flat_per_night', 'flat_monthly', 'percent_of_revenue'];
}

export function formatRuleValue(rule: FinancialRule, currency: string = 'PHP'): string {
  if (!rule.is_active) {
    return 'Suppressed (₱0)';
  }
  if (rule.rule_type === 'percent_of_revenue') {
    const pct = rule.percent ?? 0;
    return `${pct}% of revenue`;
  }
  const amount = rule.amount ?? 0;
  let formatted: string;
  try {
    formatted = new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    formatted = `₱${amount.toLocaleString('en-US')}`;
  }

  if (rule.rule_type === 'flat_per_night') {
    if (rule.monthly_cap !== null && rule.monthly_cap !== undefined) {
      let capFormatted: string;
      try {
        capFormatted = new Intl.NumberFormat('en-PH', {
          style: 'currency',
          currency,
          minimumFractionDigits: Number.isInteger(rule.monthly_cap) ? 0 : 2,
          maximumFractionDigits: 2,
        }).format(rule.monthly_cap);
      } catch {
        capFormatted = `₱${rule.monthly_cap.toLocaleString('en-US')}`;
      }
      return `${formatted} / night (cap ${capFormatted}/mo)`;
    }
    return `${formatted} / night`;
  }
  if (rule.rule_type === 'flat_per_booking') {
    return `${formatted} / booking`;
  }
  return `${formatted} / month`;
}
