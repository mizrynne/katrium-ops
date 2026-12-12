// KatriuM API contract: Property & Unit management.
import type {
  Paginated,
  Item,
  ApiError,
  ValidationError,
  PermissionSlug,
} from '../users/types';
import type {
  ApiMessageError,
  ApiValidationError,
  PropertyResource,
  StorePropertyBody,
  UpdatePropertyBody,
} from '@/types/property.types';
import type {
  UnitResource,
  StoreUnitBody,
  UpdateUnitBody,
} from '@/types/unit.types';

export type {
  ApiError,
  ValidationError,
  ApiMessageError,
  ApiValidationError,
  PropertyResource,
  StorePropertyBody,
  UpdatePropertyBody,
  UnitResource,
  StoreUnitBody,
  UpdateUnitBody,
};

// ---- Property -------------------------------------------------------------

export type Property = PropertyResource;
export type CreatePropertyPayload = StorePropertyBody;
export type UpdatePropertyPayload = UpdatePropertyBody;

export interface ListPropertiesParams {
  is_active?: boolean;
  search?: string;                // name or code, max 100
  per_page?: number;              // 1-100, default 25
  page?: number;
}

// ---- Unit -----------------------------------------------------------------

export type Unit = UnitResource;
export type CreateUnitPayload = StoreUnitBody;
export type UpdateUnitPayload = UpdateUnitBody;

export interface ListUnitsParams {
  property_id?: number;
  partner_id?: number;            // ignored for Partners
  is_active?: boolean;
  search?: string;                // name, code, owner_code, or display_code, max 100
  per_page?: number;              // 1-100, default 25
  page?: number;
}

// ---- Response shapes ------------------------------------------------------

export type PropertyList = Paginated<PropertyResource>;
export type PropertyItem = Item<PropertyResource>;
export type UnitList = Paginated<UnitResource>;
export type UnitItem = Item<UnitResource>;

/** Permissions the UI should check on AuthUser.permissions. */
export const PROPERTY_UNIT_PERMISSIONS: Record<string, PermissionSlug> = {
  viewAny: 'view:units',          // list/show properties and units
  manageProperty: 'manage:property',
  manageUnits: 'manage:units',
};
