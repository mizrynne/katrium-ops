import { api } from '@/lib/axios';
import { useAuthStore } from '@/stores/use-auth-store';
import type {
  TransactionCategory,
  FinancialRule,
  StoreCategoryBody,
  UpdateCategoryBody,
  StoreRuleBody,
  UpdateRuleBody,
  ListCategoriesParams,
  ListRulesParams,
  CategoryListResponse,
  CategoryItemResponse,
  RuleListResponse,
  RuleItemResponse,
  ResolvedRulesResponse,
} from './types';

function assertManageFinancialsOffline(): void {
  const user = useAuthStore.getState().user;
  const isAllowed =
    Boolean(user?.roles.includes('Superadmin')) ||
    Boolean(user?.permissions.includes('manage:financials'));
  if (!isAllowed) {
    const err = new Error('This action requires manage:financials permission.');
    (err as unknown as { response: { status: number; data: { message: string } } }).response = {
      status: 403,
      data: { message: 'This action requires manage:financials permission.' },
    };
    throw err;
  }
}

function makeValidationError(field: string, message: string) {
  const err = new Error(message);
  (err as unknown as { response: { status: number; data: { message: string; errors: Record<string, string[]> } } }).response = {
    status: 422,
    data: {
      message,
      errors: { [field]: [message] },
    },
  };
  return err;
}

function makeConflictError(message: string) {
  const err = new Error(message);
  (err as unknown as { response: { status: number; data: { message: string } } }).response = {
    status: 409,
    data: { message },
  };
  return err;
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'category';
}

const MOCK_PROPERTIES_REF: Record<number, { id: number; code: string; name: string }> = {
  1: { id: 1, code: 'AZSF', name: 'Azure North San Fernando' },
  2: { id: 2, code: 'AZNP', name: 'Azure North Pampanga' },
  3: { id: 3, code: 'MAGF', name: 'Magalang Pool & Farm' },
};

const MOCK_UNITS_REF: Record<number, { id: number; code: string; name: string; property_id: number }> = {
  101: { id: 101, code: 'AZSF-1204', name: 'Bali Tower Suite 1204 (Master)', property_id: 1 },
  102: { id: 102, code: 'AZSF-1204-A', name: 'Room 1204-A (Deluxe Queen)', property_id: 1 },
  103: { id: 103, code: 'AZSF-PENT', name: 'Monaco Tower Executive Penthouse', property_id: 1 },
  201: { id: 201, code: 'AZNP-805', name: 'Barbados Studio 805', property_id: 2 },
  202: { id: 202, code: 'AZNP-312', name: 'Kauai Garden Suite 312', property_id: 2 },
  301: { id: 301, code: 'MAGF-V1', name: 'Villa Arayat Poolside Pavilion', property_id: 3 },
  302: { id: 302, code: 'MAGF-POD1', name: 'Farm Cottage Glamping Pod', property_id: 3 },
};

let mockCategories: TransactionCategory[] = [
  {
    id: 1,
    name: 'Cleaning Fee',
    slug: 'cleaning_fee',
    type: 'income',
    treatment: 'operating',
    statement_line: 'cleaning',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: true,
    is_active: true,
    sort_order: 10,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 2,
    name: 'OTA Platform Commission',
    slug: 'ota_commission',
    type: 'expense',
    treatment: 'operating',
    statement_line: 'commissions',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: true,
    is_active: true,
    sort_order: 20,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 3,
    name: 'Electricity Bill',
    slug: 'electricity',
    type: 'expense',
    treatment: 'operating',
    statement_line: 'utilities',
    owner_addback: false,
    requires_monthly_entry: true,
    is_system_locked: true,
    is_active: true,
    sort_order: 30,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 4,
    name: 'Water Utility',
    slug: 'water',
    type: 'expense',
    treatment: 'operating',
    statement_line: 'utilities',
    owner_addback: false,
    requires_monthly_entry: true,
    is_system_locked: true,
    is_active: true,
    sort_order: 40,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 5,
    name: 'Condo Association Dues',
    slug: 'association_dues',
    type: 'expense',
    treatment: 'operating',
    statement_line: 'dues',
    owner_addback: true,
    requires_monthly_entry: false,
    is_system_locked: true,
    is_active: true,
    sort_order: 50,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 6,
    name: 'Fiber Internet / Wi-Fi',
    slug: 'internet_wifi',
    type: 'expense',
    treatment: 'operating',
    statement_line: 'utilities',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: false,
    is_active: true,
    sort_order: 60,
    created_at: '2026-06-05T09:00:00Z',
    updated_at: '2026-06-05T09:00:00Z',
  },
  {
    id: 7,
    name: 'Housekeeping & Laundry',
    slug: 'housekeeping_laundry',
    type: 'expense',
    treatment: 'operating',
    statement_line: 'housekeeping',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: false,
    is_active: true,
    sort_order: 70,
    created_at: '2026-06-10T10:00:00Z',
    updated_at: '2026-06-10T10:00:00Z',
  },
  {
    id: 8,
    name: 'Partner Monthly Retainer',
    slug: 'partner_monthly_retainer',
    type: 'expense',
    treatment: 'owner_settlement',
    statement_line: 'settlement',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: false,
    is_active: true,
    sort_order: 80,
    created_at: '2026-07-01T11:00:00Z',
    updated_at: '2026-07-01T11:00:00Z',
  },
  {
    id: 9,
    name: 'Room Revenue',
    slug: 'room_revenue',
    type: 'income',
    treatment: 'operating',
    statement_line: 'room_revenue',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: true,
    is_active: true,
    sort_order: 5,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 10,
    name: 'Parking Fee',
    slug: 'parking_fee',
    type: 'income',
    treatment: 'operating',
    statement_line: 'parking',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: false,
    is_active: true,
    sort_order: 15,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 11,
    name: 'Miscellaneous Expense',
    slug: 'misc_expense',
    type: 'expense',
    treatment: 'operating',
    statement_line: 'misc',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: false,
    is_active: true,
    sort_order: 90,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 12,
    name: 'Owner Other / Advance',
    slug: 'owner_advance',
    type: 'expense',
    treatment: 'owner_settlement',
    statement_line: 'owner_other',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: false,
    is_active: true,
    sort_order: 95,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 13,
    name: 'Owner Reimbursement',
    slug: 'owner_reimbursement',
    type: 'income',
    treatment: 'owner_settlement',
    statement_line: 'owner_reimbursement',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: false,
    is_active: true,
    sort_order: 98,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 14,
    name: 'Forfeited Deposit',
    slug: 'forfeited-deposit',
    type: 'income',
    treatment: 'operating',
    statement_line: 'forfeited_deposit',
    owner_addback: false,
    requires_monthly_entry: false,
    is_system_locked: true,
    is_active: true,
    sort_order: 18,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
];

export function getMockTransactionCategories(): TransactionCategory[] {
  return [...mockCategories];
}

let mockRules: FinancialRule[] = [
  {
    id: 1,
    category_id: 2,
    scope: 'global',
    property_id: null,
    property: null,
    unit_id: null,
    unit: null,
    rule_type: 'percent_of_revenue',
    amount: null,
    percent: 15,
    monthly_cap: null,
    label: 'Standard OTA Fee',
    is_active: true,
    created_at: '2026-06-01T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
  },
  {
    id: 2,
    category_id: 7,
    scope: 'global',
    property_id: null,
    property: null,
    unit_id: null,
    unit: null,
    rule_type: 'flat_per_booking',
    amount: 450,
    percent: null,
    monthly_cap: null,
    label: 'Turnover Linen & Cleaning',
    is_active: true,
    created_at: '2026-06-10T10:00:00Z',
    updated_at: '2026-06-10T10:00:00Z',
  },
  {
    id: 3,
    category_id: 6,
    scope: 'property',
    property_id: 1,
    property: MOCK_PROPERTIES_REF[1],
    unit_id: null,
    unit: null,
    rule_type: 'flat_monthly',
    amount: 1699,
    percent: null,
    monthly_cap: null,
    label: 'Globe Fiber 200Mbps',
    is_active: true,
    created_at: '2026-06-12T08:00:00Z',
    updated_at: '2026-06-12T08:00:00Z',
  },
  {
    id: 4,
    category_id: 5,
    scope: 'property',
    property_id: 1,
    property: MOCK_PROPERTIES_REF[1],
    unit_id: null,
    unit: null,
    rule_type: 'flat_monthly',
    amount: 3200,
    percent: null,
    monthly_cap: null,
    label: 'Azure North Admin Dues',
    is_active: true,
    created_at: '2026-06-12T08:00:00Z',
    updated_at: '2026-06-12T08:00:00Z',
  },
  {
    id: 5,
    category_id: 1,
    scope: 'global',
    property_id: null,
    property: null,
    unit_id: null,
    unit: null,
    rule_type: 'flat_per_booking',
    amount: 600,
    percent: null,
    monthly_cap: null,
    label: 'Guest Cleaning Surcharge',
    is_active: true,
    created_at: '2026-06-15T08:00:00Z',
    updated_at: '2026-06-15T08:00:00Z',
  },
  {
    id: 6,
    category_id: 7,
    scope: 'unit',
    property_id: null,
    property: null,
    unit_id: 103,
    unit: { id: 103, code: 'AZSF-PENT', name: 'Monaco Tower Executive Penthouse' },
    rule_type: 'flat_per_booking',
    amount: 850,
    percent: null,
    monthly_cap: null,
    label: 'Penthouse Full Turnover',
    is_active: true,
    created_at: '2026-07-02T14:00:00Z',
    updated_at: '2026-07-02T14:00:00Z',
  },
  {
    id: 7,
    category_id: 1,
    scope: 'unit',
    property_id: null,
    property: null,
    unit_id: 102,
    unit: { id: 102, code: 'AZSF-1204-A', name: 'Room 1204-A (Deluxe Queen)' },
    rule_type: 'flat_per_booking',
    amount: 0,
    percent: null,
    monthly_cap: null,
    label: 'Covered by master suite',
    is_active: false,
    created_at: '2026-07-03T10:00:00Z',
    updated_at: '2026-07-03T10:00:00Z',
  },
  {
    id: 8,
    category_id: 8,
    scope: 'unit',
    property_id: null,
    property: null,
    unit_id: 101,
    unit: { id: 101, code: 'AZSF-1204', name: 'Bali Tower Suite 1204 (Master)' },
    rule_type: 'flat_monthly',
    amount: 1500,
    percent: null,
    monthly_cap: null,
    label: 'Co-host Caretaker Allowance',
    is_active: true,
    created_at: '2026-07-05T10:00:00Z',
    updated_at: '2026-07-05T10:00:00Z',
  },
];

export function getMockFinancialRules(): FinancialRule[] {
  return [...mockRules];
}

function hydrateRule(rule: FinancialRule): FinancialRule {
  return {
    ...rule,
    category: mockCategories.find((c) => c.id === rule.category_id),
    property: rule.property_id ? MOCK_PROPERTIES_REF[rule.property_id] ?? rule.property ?? null : null,
    unit: rule.unit_id
      ? MOCK_UNITS_REF[rule.unit_id]
        ? {
            id: MOCK_UNITS_REF[rule.unit_id].id,
            code: MOCK_UNITS_REF[rule.unit_id].code,
            name: MOCK_UNITS_REF[rule.unit_id].name,
          }
        : rule.unit ?? null
      : null,
  };
}

// ---- Transaction Categories API ------------------------------------------

export async function listTransactionCategories(
  params: ListCategoriesParams = {}
): Promise<CategoryListResponse> {
  try {
    const res = await api.get<CategoryListResponse>('/transaction-categories', {
      params: {
        ...(params.type ? { type: params.type } : {}),
        ...(params.treatment ? { treatment: params.treatment } : {}),
        ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid transaction-categories response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    assertManageFinancialsOffline();
    let filtered = [...mockCategories];
    if (params.type) filtered = filtered.filter((c) => c.type === params.type);
    if (params.treatment) filtered = filtered.filter((c) => c.treatment === params.treatment);
    if (params.is_active !== undefined) {
      filtered = filtered.filter((c) => c.is_active === params.is_active);
    }
    filtered.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    return { data: filtered };
  }
}

export async function createTransactionCategory(
  payload: StoreCategoryBody
): Promise<CategoryItemResponse> {
  try {
    const res = await api.post<CategoryItemResponse>('/transaction-categories', payload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertManageFinancialsOffline();
    const statementLine = payload.statement_line.trim();
    if (!/^[a-z0-9_]+$/.test(statementLine)) {
      throw makeValidationError(
        'statement_line',
        'Statement line may only contain lowercase letters, numbers, and underscores.'
      );
    }

    const treatment = payload.treatment ?? 'operating';
    if (payload.owner_addback && (payload.type !== 'expense' || treatment !== 'operating')) {
      throw makeValidationError(
        'owner_addback',
        'Owner add-back is only allowed for operating expense categories.'
      );
    }

    const baseSlug = payload.slug?.trim() ? payload.slug.trim() : slugifyName(payload.name);
    if (!/^[a-z0-9_]+$/.test(baseSlug)) {
      throw makeValidationError(
        'slug',
        'Slug may only contain lowercase letters, numbers, and underscores.'
      );
    }
    if (mockCategories.some((c) => c.slug === baseSlug)) {
      throw makeValidationError('slug', 'The slug has already been taken.');
    }

    const newCategory: TransactionCategory = {
      id: Math.max(...mockCategories.map((c) => c.id), 0) + 1,
      name: payload.name.trim(),
      slug: baseSlug,
      type: payload.type,
      treatment,
      statement_line: statementLine,
      owner_addback: Boolean(payload.owner_addback),
      requires_monthly_entry: Boolean(payload.requires_monthly_entry),
      is_system_locked: false,
      is_active: payload.is_active ?? true,
      sort_order: payload.sort_order ?? 100,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockCategories = [...mockCategories, newCategory];
    return { data: newCategory };
  }
}

export async function updateTransactionCategory(
  id: number,
  payload: UpdateCategoryBody
): Promise<CategoryItemResponse> {
  // Never transmit slug on update
  const safePayload: UpdateCategoryBody = { ...payload };
  delete (safePayload as Record<string, unknown>).slug;

  try {
    const res = await api.put<CategoryItemResponse>(`/transaction-categories/${id}`, safePayload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404 || status === 422) throw err;

    assertManageFinancialsOffline();
    const idx = mockCategories.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Category #${id} not found`, { cause: err });

    const existing = mockCategories[idx];
    if (existing.is_system_locked) {
      if (safePayload.type !== undefined && safePayload.type !== existing.type) {
        throw makeValidationError('type', 'Type is fixed for system-locked categories.');
      }
      if (safePayload.treatment !== undefined && safePayload.treatment !== existing.treatment) {
        throw makeValidationError('treatment', 'Treatment is fixed for system-locked categories.');
      }
      if (
        safePayload.owner_addback !== undefined &&
        safePayload.owner_addback !== existing.owner_addback
      ) {
        throw makeValidationError(
          'owner_addback',
          'Owner add-back is fixed for system-locked categories.'
        );
      }
      if (safePayload.is_active !== undefined && safePayload.is_active !== existing.is_active) {
        throw makeValidationError('is_active', 'Status is fixed for system-locked categories.');
      }
    }

    const nextType = safePayload.type ?? existing.type;
    const nextTreatment = safePayload.treatment ?? existing.treatment;
    const nextAddback = safePayload.owner_addback ?? existing.owner_addback;
    if (nextAddback && (nextType !== 'expense' || nextTreatment !== 'operating')) {
      throw makeValidationError(
        'owner_addback',
        'Owner add-back is only allowed for operating expense categories.'
      );
    }

    if (safePayload.statement_line !== undefined && !/^[a-z0-9_]+$/.test(safePayload.statement_line)) {
      throw makeValidationError(
        'statement_line',
        'Statement line may only contain lowercase letters, numbers, and underscores.'
      );
    }

    const updated: TransactionCategory = {
      ...existing,
      ...safePayload,
      name: safePayload.name !== undefined ? safePayload.name.trim() : existing.name,
      updated_at: new Date().toISOString(),
    };

    mockCategories[idx] = updated;
    return { data: updated };
  }
}

export async function deleteTransactionCategory(id: number): Promise<void> {
  try {
    await api.delete(`/transaction-categories/${id}`);
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404 || status === 409) throw err;

    assertManageFinancialsOffline();
    const target = mockCategories.find((c) => c.id === id);
    if (!target) throw new Error(`Category #${id} not found`, { cause: err });

    if (target.is_system_locked) {
      throw makeConflictError(
        `System category "${target.name}" cannot be deleted because it is locked by the system.`
      );
    }

    const usedByRules = mockRules.some((r) => r.category_id === id);
    if (usedByRules) {
      throw makeConflictError(
        `Category "${target.name}" is referenced by existing financial rules and cannot be deleted.`
      );
    }

    mockCategories = mockCategories.filter((c) => c.id !== id);
  }
}

// ---- Financial Rules API --------------------------------------------------

export async function listFinancialRules(
  params: ListRulesParams = {}
): Promise<RuleListResponse> {
  const page = params.page || 1;
  const perPage = Math.min(100, params.per_page || 15);

  try {
    const res = await api.get<RuleListResponse>('/financial-rules', {
      params: {
        page,
        per_page: perPage,
        ...(params.scope ? { scope: params.scope } : {}),
        ...(params.category_id ? { category_id: params.category_id } : {}),
        ...(params.property_id ? { property_id: params.property_id } : {}),
        ...(params.unit_id ? { unit_id: params.unit_id } : {}),
        ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid financial-rules response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    assertManageFinancialsOffline();
    let filtered = mockRules.map(hydrateRule);
    if (params.scope) filtered = filtered.filter((r) => r.scope === params.scope);
    if (params.category_id) filtered = filtered.filter((r) => r.category_id === params.category_id);
    if (params.property_id) filtered = filtered.filter((r) => r.property_id === params.property_id);
    if (params.unit_id) filtered = filtered.filter((r) => r.unit_id === params.unit_id);
    if (params.is_active !== undefined) {
      filtered = filtered.filter((r) => r.is_active === params.is_active);
    }

    const scopeOrder: Record<string, number> = { global: 0, property: 1, unit: 2 };
    filtered.sort(
      (a, b) =>
        (scopeOrder[a.scope] ?? 9) - (scopeOrder[b.scope] ?? 9) ||
        (a.category?.sort_order ?? 999) - (b.category?.sort_order ?? 999) ||
        a.id - b.id
    );

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const items = filtered.slice(startIdx, startIdx + perPage);

    return {
      data: items,
      links: {
        first: '?page=1',
        last: `?page=${lastPage}`,
        prev: page > 1 ? `?page=${page - 1}` : null,
        next: page < lastPage ? `?page=${page + 1}` : null,
      },
      meta: {
        current_page: page,
        from: total === 0 ? null : startIdx + 1,
        last_page: lastPage,
        links: [],
        path: '/financial-rules',
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

export async function getFinancialRule(id: number): Promise<RuleItemResponse> {
  try {
    const res = await api.get<RuleItemResponse>(`/financial-rules/${id}`);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    assertManageFinancialsOffline();
    const rule = mockRules.find((r) => r.id === id);
    if (!rule) throw new Error(`Rule #${id} not found`, { cause: err });
    return { data: hydrateRule(rule) };
  }
}

export async function getResolvedFinancialRules(
  unitId: number,
  propertyId?: number | null
): Promise<ResolvedRulesResponse> {
  try {
    const res = await api.get<ResolvedRulesResponse>('/financial-rules/resolved', {
      params: { unit_id: unitId },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid resolved financial rules response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertManageFinancialsOffline();
    const resolvedPropertyId = propertyId ?? MOCK_UNITS_REF[unitId]?.property_id ?? null;

    // Override order: unit beats property beats global
    const winners = new Map<number, FinancialRule>();
    const byScope = (s: 'global' | 'property' | 'unit') =>
      mockRules.filter((r) => {
        if (r.scope !== s) return false;
        if (s === 'property') return r.property_id === resolvedPropertyId;
        if (s === 'unit') return r.unit_id === unitId;
        return true;
      });

    for (const r of byScope('global')) winners.set(r.category_id, hydrateRule(r));
    for (const r of byScope('property')) winners.set(r.category_id, hydrateRule(r));
    for (const r of byScope('unit')) winners.set(r.category_id, hydrateRule(r));

    const data = Array.from(winners.values()).sort(
      (a, b) =>
        (a.category?.sort_order ?? 999) - (b.category?.sort_order ?? 999) ||
        a.category_id - b.category_id
    );
    return { data };
  }
}

export async function createFinancialRule(payload: StoreRuleBody): Promise<RuleItemResponse> {
  try {
    const res = await api.post<RuleItemResponse>('/financial-rules', payload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertManageFinancialsOffline();
    const category = mockCategories.find((c) => c.id === payload.category_id);
    if (!category) {
      throw makeValidationError('category_id', 'The selected category does not exist.');
    }

    if (category.treatment === 'owner_settlement' && payload.rule_type !== 'flat_monthly') {
      throw makeValidationError(
        'rule_type',
        'Owner settlement categories only accept flat monthly rules.'
      );
    }

    if (payload.rule_type === 'percent_of_revenue' && category.type !== 'expense') {
      throw makeValidationError(
        'rule_type',
        'Percent of revenue rules are only allowed for expense categories.'
      );
    }

    // Uniqueness: one rule per category per level
    const duplicate = mockRules.some((r) => {
      if (r.category_id !== payload.category_id || r.scope !== payload.scope) return false;
      if (payload.scope === 'global') return true;
      if (payload.scope === 'property') return r.property_id === payload.property_id;
      return r.unit_id === payload.unit_id;
    });

    if (duplicate) {
      throw makeValidationError(
        'category_id',
        'A rule for this category already exists at this scope level.'
      );
    }

    const newRule: FinancialRule = {
      id: Math.max(...mockRules.map((r) => r.id), 0) + 1,
      category_id: payload.category_id,
      scope: payload.scope,
      property_id: payload.scope === 'property' ? payload.property_id ?? null : null,
      unit_id: payload.scope === 'unit' ? payload.unit_id ?? null : null,
      rule_type: payload.rule_type,
      amount: payload.rule_type === 'percent_of_revenue' ? null : payload.amount ?? 0,
      percent: payload.rule_type === 'percent_of_revenue' ? payload.percent ?? 0 : null,
      monthly_cap: payload.rule_type === 'flat_per_night' ? payload.monthly_cap ?? null : null,
      label: payload.label?.trim() || null,
      is_active: payload.is_active ?? true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockRules = [...mockRules, newRule];
    return { data: hydrateRule(newRule) };
  }
}

export async function updateFinancialRule(
  id: number,
  payload: UpdateRuleBody
): Promise<RuleItemResponse> {
  // Only mutable fields: amount, percent, monthly_cap, label, is_active
  const safePayload: UpdateRuleBody = {};
  if (payload.amount !== undefined) safePayload.amount = payload.amount;
  if (payload.percent !== undefined) safePayload.percent = payload.percent;
  if (payload.monthly_cap !== undefined) safePayload.monthly_cap = payload.monthly_cap;
  if (payload.label !== undefined) safePayload.label = payload.label;
  if (payload.is_active !== undefined) safePayload.is_active = payload.is_active;

  try {
    const res = await api.put<RuleItemResponse>(`/financial-rules/${id}`, safePayload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404 || status === 422) throw err;

    assertManageFinancialsOffline();
    const idx = mockRules.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Rule #${id} not found`, { cause: err });

    const existing = mockRules[idx];
    const updated: FinancialRule = {
      ...existing,
      amount:
        existing.rule_type === 'percent_of_revenue'
          ? null
          : safePayload.amount !== undefined
          ? safePayload.amount
          : existing.amount,
      percent:
        existing.rule_type === 'percent_of_revenue'
          ? safePayload.percent !== undefined
            ? safePayload.percent
            : existing.percent
          : null,
      monthly_cap:
        existing.rule_type === 'flat_per_night'
          ? safePayload.monthly_cap !== undefined
            ? safePayload.monthly_cap
            : existing.monthly_cap
          : null,
      label:
        safePayload.label !== undefined
          ? safePayload.label?.trim() || null
          : existing.label,
      is_active: safePayload.is_active !== undefined ? safePayload.is_active : existing.is_active,
      updated_at: new Date().toISOString(),
    };

    mockRules[idx] = updated;
    return { data: hydrateRule(updated) };
  }
}

export async function deleteFinancialRule(id: number): Promise<void> {
  try {
    await api.delete(`/financial-rules/${id}`);
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    assertManageFinancialsOffline();
    mockRules = mockRules.filter((r) => r.id !== id);
  }
}
