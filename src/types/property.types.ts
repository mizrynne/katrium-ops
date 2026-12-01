// KatriuM API contract: Property Types
// Source: property-unit-management.openapi.json & backend specification

export interface PropertyUnitSummary {
  id: number;
  name: string;
  is_active: boolean;
  capacity?: number;
}

export interface Property {
  id: number;
  name: string;
  currency: string; // default "PHP"
  timezone: string; // default "Asia/Manila"
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  country: string; // default "PH"
  latitude: number | null;
  longitude: number | null;
  check_in_time: string | null; // "HH:mm" e.g. "14:00"
  check_out_time: string | null; // "HH:mm" e.g. "12:00"
  is_active: boolean;
  units_count?: number;
  units?: PropertyUnitSummary[];
  beds24_id?: string | number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface StorePropertyRequest {
  name: string;
  currency?: string;
  timezone?: string;
  country?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  check_in_time?: string;
  check_out_time?: string;
  beds24_id?: string | number | null;
}

export interface UpdatePropertyRequest {
  name?: string;
  currency?: string;
  timezone?: string;
  country?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  check_in_time?: string;
  check_out_time?: string;
  beds24_id?: string | number | null;
  is_active?: boolean;
}

export interface PaginatedPropertiesResponse {
  data: Property[];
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
