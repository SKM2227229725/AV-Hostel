import {
  AccessControlService,
  AmbiguousRoleSelectionError,
  NoActiveRolesError,
  RoleNotAssignedError,
  UserAccountInactiveError,
  UserNotProvisionedError,
} from '../modules/access-control/services/access-control.service';

export {
  AmbiguousRoleSelectionError,
  NoActiveRolesError,
  RoleNotAssignedError,
  UserAccountInactiveError,
  UserNotProvisionedError,
};

/**
 * AuthorizationService acts as the cross-cutting adapter for AccessControlService.
 */
export const AuthorizationService = AccessControlService;
export type AuthorizationService = AccessControlService;
