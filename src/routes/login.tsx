import AuthGate from "@/components/AuthGate";

function LoginPage() {
  return <AuthGate />;
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});
