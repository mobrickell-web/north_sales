export function seedAdmin(overrides: Record<string, unknown> = {}) {
  const admin = {
    id: "admin-1",
    name: "Test Admin",
    email: "admin@example.test",
    role: "SUPER_ADMIN",
    position: null,
    ...overrides,
  };

  window.sessionStorage.setItem("north_admin_profile", JSON.stringify(admin));
  return admin;
}
