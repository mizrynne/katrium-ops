export function formatNightlyRate(
    rate: number | null | undefined,
    currency: string = 'PHP'
  ): string {
    if (rate === null || rate === undefined || Number.isNaN(rate)) {
      return '—';
    }
    const code = (currency || 'PHP').toUpperCase();
    const hasDecimals = !Number.isInteger(rate);
    try {
      return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: code,
        minimumFractionDigits: hasDecimals ? 2 : 0,
        maximumFractionDigits: 2,
      }).format(rate);
    } catch {
      return `${code} ${rate.toLocaleString('en-US', {
        minimumFractionDigits: hasDecimals ? 2 : 0,
        maximumFractionDigits: 2,
      })}`;
    }
  }
  
  export function resolveUnitEffectiveRate(
    unit: {
      base_rate?: number | null;
      effective_rate?: number | null;
      property?: { base_rate?: number | null } | null;
    },
    parentProperty?: { base_rate?: number | null } | null
  ): number | null {
    if (unit.effective_rate !== undefined && unit.effective_rate !== null) {
      return unit.effective_rate;
    }
    if (unit.base_rate !== undefined && unit.base_rate !== null) {
      return unit.base_rate;
    }
    const propRate = unit.property?.base_rate ?? parentProperty?.base_rate;
    return propRate !== undefined && propRate !== null ? propRate : null;
  }
  
  export interface ExtractedApiError {
    status?: number;
    message: string;
    fieldErrors: Record<string, string[]>;
  }
  
  export function extractApiError(err: unknown, fallback: string): ExtractedApiError {
    const axiosErr = err as {
      response?: {
        status?: number;
        data?: {
          message?: string;
          errors?: Record<string, string[]>;
        };
      };
      message?: string;
    };
  
    const status = axiosErr?.response?.status;
    const fieldErrors = axiosErr?.response?.data?.errors ?? {};
    const firstFieldMsg = Object.values(fieldErrors).flat().find(Boolean);
    const message =
      firstFieldMsg ||
      axiosErr?.response?.data?.message ||
      axiosErr?.message ||
      fallback;
  
    return { status, message, fieldErrors };
  }
  