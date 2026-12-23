import type {
  EcosystemRole,
  LegacyWorkspaceRole,
  PermissionAction,
} from '../models/ecosystem';

/**
 * Centralized Role-Based Access Control (RBAC) capability matrix.
 *
 * IMPORTANT SECURITY NOTICE:
 * Frontend permission checks are ONLY for UX clarity and navigation.
 * Real authorization MUST always be enforced in backend Cloud Functions /
 * Express routes and Cloud Firestore Security Rules.
 */

export const ECOSYSTEM_ROLE_PERMISSIONS: Record<EcosystemRole, readonly PermissionAction[]> = {
  platform_super_admin: [
    'platform:manage_all',
    'audit:view',
    'org:manage_settings',
    'org:manage_members',
    'projects:view_all',
    'marketplace:browse',
    'ai:use_copilot',
  ],
  org_owner: [
    'org:manage_settings',
    'org:manage_members',
    'projects:create',
    'projects:view_all',
    'projects:edit_progress',
    'projects:delete',
    'estimates:manage',
    'finance:view',
    'finance:manage',
    'inventory:view',
    'inventory:manage',
    'inventory:request_material',
    'marketplace:browse',
    'documents:manage',
    'safety:report_issue',
    'safety:manage_checklists',
    'ai:use_copilot',
    'audit:view',
  ],
  org_admin: [
    'org:manage_members',
    'projects:create',
    'projects:view_all',
    'projects:edit_progress',
    'estimates:manage',
    'finance:view',
    'finance:manage',
    'inventory:view',
    'inventory:manage',
    'inventory:request_material',
    'marketplace:browse',
    'documents:manage',
    'safety:report_issue',
    'safety:manage_checklists',
    'ai:use_copilot',
    'audit:view',
  ],
  project_manager: [
    'projects:create',
    'projects:view_all',
    'projects:edit_progress',
    'estimates:manage',
    'finance:view',
    'inventory:view',
    'inventory:manage',
    'inventory:request_material',
    'marketplace:browse',
    'documents:manage',
    'safety:report_issue',
    'safety:manage_checklists',
    'ai:use_copilot',
  ],
  independent_contractor: [
    'org:manage_settings',
    'projects:create',
    'projects:view_all',
    'projects:edit_progress',
    'projects:delete',
    'estimates:manage',
    'finance:view',
    'finance:manage',
    'inventory:view',
    'inventory:manage',
    'inventory:request_material',
    'marketplace:browse',
    'documents:manage',
    'safety:report_issue',
    'safety:manage_checklists',
    'ai:use_copilot',
  ],
  worker: [
    'projects:view_assigned',
    'projects:edit_progress',
    'inventory:view',
    'inventory:request_material',
    'marketplace:browse',
    'safety:report_issue',
    'ai:use_copilot',
  ],
  client: [
    'projects:view_assigned',
    'estimates:view_approved',
    'documents:view_shared',
    'marketplace:browse',
    'ai:use_copilot',
  ],
  supplier: [
    'marketplace:browse',
    'marketplace:manage_own_products',
    'orders:manage_own',
    'ai:use_copilot',
  ],
  architect: [
    'projects:view_assigned',
    'projects:edit_progress',
    'estimates:view_approved',
    'documents:manage',
    'marketplace:browse',
    'safety:report_issue',
    'ai:use_copilot',
  ],
  designer: [
    'projects:view_assigned',
    'projects:edit_progress',
    'estimates:view_approved',
    'documents:manage',
    'marketplace:browse',
    'ai:use_copilot',
  ],
  engineer: [
    'projects:view_assigned',
    'projects:edit_progress',
    'estimates:view_approved',
    'documents:manage',
    'marketplace:browse',
    'safety:report_issue',
    'safety:manage_checklists',
    'ai:use_copilot',
  ],
};

export function mapLegacyRoleToEcosystemRole(role: LegacyWorkspaceRole): EcosystemRole {
  switch (role) {
    case 'admin':
      return 'org_owner';
    case 'worker':
      return 'worker';
    case 'client':
      return 'client';
  }
}

export function hasPermission(role: EcosystemRole, action: PermissionAction): boolean {
  const list = ECOSYSTEM_ROLE_PERMISSIONS[role];
  return Array.isArray(list) && list.includes(action);
}

export const ALL_ECOSYSTEM_ROLES: readonly EcosystemRole[] = [
  'platform_super_admin',
  'org_owner',
  'org_admin',
  'project_manager',
  'independent_contractor',
  'worker',
  'client',
  'supplier',
  'architect',
  'designer',
  'engineer',
];
