export function canVisitOtherTenant(
  tenantEnabled: boolean,
  roles: readonly string[],
  permissions: readonly string[]
): boolean {
  return (
    tenantEnabled &&
    roles.includes('super_admin') &&
    (permissions.includes('system:tenant:visit') || permissions.includes('*:*:*'))
  )
}
