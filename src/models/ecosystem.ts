/**
 * USTA PRO AI — Global Construction Ecosystem
 * Multi-tenant domain schema blueprint (Phase 1 foundation).
 *
 * These types define the target organization-aware data model for:
 * organizations, memberships, projects, projectMembers, projectStages,
 * tasks, rooms, estimates, estimateItems, materials, suppliers, products,
 * orders, inventory, transactions, jobListings, applications, reviews,
 * messages, documents, notifications, and auditLogs.
 *
 * Note: Live cloud enforcement requires Firebase Auth + Cloud Firestore +
 * server-verified custom claims / security rules (Phase 2).
 */

export type EcosystemRole =
  | 'platform_super_admin'
  | 'org_owner'
  | 'org_admin'
  | 'project_manager'
  | 'independent_contractor'
  | 'worker'
  | 'client'
  | 'supplier'
  | 'architect'
  | 'designer'
  | 'engineer';

export type LegacyWorkspaceRole = 'admin' | 'worker' | 'client';

export type EcosystemModuleKey =
  | 'command_center'
  | 'projects_360'
  | 'ai_house_designer'
  | 'smart_estimator'
  | 'global_materials_market'
  | 'usta_finder'
  | 'global_jobs_teams'
  | 'smart_inventory'
  | 'business_finance'
  | 'usta_ai_copilot'
  | 'site_monitoring'
  | 'documents_contracts'
  | 'usta_connect'
  | 'logistics_delivery'
  | 'usta_academy'
  | 'safety_quality'
  | 'analytics_reports'
  | 'global_settings';

export type SupportedLanguage = 'uz' | 'en' | 'ru';

export type CurrencyCode =
  | 'UZS'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'RUB'
  | 'KZT'
  | 'TRY'
  | 'AED';

export type MeasurementSystem = 'metric' | 'imperial';

export type IntegrationConnectionState =
  | 'connected'
  | 'local_fallback'
  | 'not_configured'
  | 'planned';

export interface BaseEntityMetadata {
  id: string;
  organizationId: string;
  createdAt: string; // ISO-8601 timestamp
  updatedAt: string; // ISO-8601 timestamp
  createdByUserId: string;
  deletedAt?: string | null; // soft deletion
  isDemo?: boolean;
}

export interface EcosystemUserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  photoUrl?: string;
  preferredLanguage: SupportedLanguage;
  preferredCurrency: CurrencyCode;
  measurementSystem: MeasurementSystem;
  countryCode: string; // ISO 3166-1 alpha-2
  timezone: string; // IANA tz identifier
  platformRole?: 'platform_super_admin' | 'user';
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  type: 'company' | 'independent_contractor' | 'supplier_org' | 'design_studio';
  countryCode: string;
  currency: CurrencyCode;
  timezone: string;
  measurementSystem: MeasurementSystem;
  ownerUserId: string;
  taxId?: string;
  address?: {
    line1: string;
    line2?: string;
    city: string;
    region?: string;
    postalCode?: string;
    countryCode: string;
  };
  verified: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface OrganizationMembership {
  id: string;
  organizationId: string;
  userId: string;
  role: EcosystemRole;
  status: 'active' | 'invited' | 'suspended';
  invitedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  id: string;
  organizationId: string;
  projectId: string;
  userId: string;
  role: EcosystemRole;
  permissions: string[];
  grantedByUserId: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  actorUserId: string;
  actorRole: EcosystemRole;
  action:
    | 'create'
    | 'update'
    | 'delete'
    | 'approve'
    | 'export'
    | 'login'
    | 'role_change'
    | 'ai_action_confirmed';
  entityType:
    | 'organization'
    | 'membership'
    | 'project'
    | 'estimate'
    | 'transaction'
    | 'inventory'
    | 'order'
    | 'document'
    | 'security'
    | 'safety';
  entityId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface IntegrationStatusRecord {
  key: 'storage' | 'auth' | 'gemini_ai' | 'telegram' | 'payments' | 'maps';
  labelKey: string;
  state: IntegrationConnectionState;
  phase: string;
  details: string;
  envHint?: string;
}

export type PermissionAction =
  | 'org:manage_settings'
  | 'org:manage_members'
  | 'platform:manage_all'
  | 'projects:create'
  | 'projects:view_all'
  | 'projects:view_assigned'
  | 'projects:edit_progress'
  | 'projects:delete'
  | 'estimates:manage'
  | 'estimates:view_approved'
  | 'finance:view'
  | 'finance:manage'
  | 'inventory:view'
  | 'inventory:manage'
  | 'inventory:request_material'
  | 'marketplace:browse'
  | 'marketplace:manage_own_products'
  | 'orders:manage_own'
  | 'documents:manage'
  | 'documents:view_shared'
  | 'safety:report_issue'
  | 'safety:manage_checklists'
  | 'ai:use_copilot'
  | 'audit:view';
