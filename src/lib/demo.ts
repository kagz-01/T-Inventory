// Shared so the client-side Sidebar can recognise demo sessions without
// importing lib/auth (which pulls in server-only dependencies).
export const DEMO_USER_EMAILS = [
  "boss@example.com",
  "manager@example.com",
  "employee1@example.com",
];

export function isDemoEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return DEMO_USER_EMAILS.includes(email.toLowerCase());
}