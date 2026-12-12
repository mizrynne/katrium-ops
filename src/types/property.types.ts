// KatriuM API contract: Property Types

export interface ApiValidationError {
  message: string;
  errors: Record<string, string[]>;
}

export interface ApiMessageError {
  message: string;
}

export interface PropertyUnitSummary {
  id: number;
  property_id?: number;
  parent_id?: number | null;
  name: string;
  unit_number?: string;
  code?: string;
  owner_code?: string;
  display_code?: string;
  base_rate?: number | null;
  effective_rate?: number | null;
  is_active: boolean;
  capacity?: number;
  qty?: number;
  max_adults?: number | null;
  max_children?: number | null;
  partner_id?: number | null;
}

export interface PropertyResource {
  id: number;
  beds24_id?: string | null;          // staff only (key absent for Partners)
  code: string;                       // 3-6 chars A-Z0-9, unique, immutable. e.g. "AZNP"
  name: string;
  base_rate?: number | null;          // staff only (key absent for Partners). Default nightly rate
  currency: string;                   // ISO 4217, e.g. "PHP"
  timezone: string | null;            // IANA, e.g. "Asia/Manila"
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  country: string | null;             // ISO 3166-1 alpha-2, e.g. "PH"
  latitude: number | null;
  longitude: number | null;
  check_in_time: string | null;       // "HH:mm"
  check_out_time: string | null;      // "HH:mm"
  is_active: boolean;
  units_count?: number;               // present on list and show
  units?: PropertyUnitSummary[];      // present on GET /properties/{id} only
  created_at?: string | null;
  updated_at?: string | null;
}

export type Property = PropertyResource;

export interface StorePropertyBody {
  name: string;                       // required
  currency: string;                   // required, ISO 4217, e.g. "PHP"
  timezone: string;                   // required, e.g. "Asia/Manila"
  code?: string | null;               // optional. 3-6 chars A-Z0-9, uppercased by server. Omit to auto-generate
  base_rate?: number | null;          // optional. 0..99999999.99
  beds24_id?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  country?: string | null;            // ISO 3166-1 alpha-2
  latitude?: number | null;
  longitude?: number | null;
  check_in_time?: string | null;      // "HH:mm"
  check_out_time?: string | null;     // "HH:mm"
  is_active?: boolean;
}

// Sending `code` returns 422 on `code` (immutable).
export type UpdatePropertyBody = Partial<Omit<StorePropertyBody, 'code'>>;

export type StorePropertyRequest = StorePropertyBody;
export type UpdatePropertyRequest = UpdatePropertyBody;

export interface PaginatedPropertiesResponse {
  data: PropertyResource[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}
