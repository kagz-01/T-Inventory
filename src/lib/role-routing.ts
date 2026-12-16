export type AppRole = "ADMIN" | "MANAGER" | "EMPLOYEE";

/**
 * Returns the default landing route for a given user role.
 * Employees land directly on their task queue; Admins and Managers land on the dashboard.
 */
export function getDefaultRouteForRole(role?: string | null): string {
  switch (role) {
    case "ADMIN":
    case "MANAGER":
      return "/dashboard";
    case "EMPLOYEE":
      return "/tasks";
    default:
      return "/dashboard";
  }
}
