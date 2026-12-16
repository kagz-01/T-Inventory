import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getDefaultRouteForRole } from "@/lib/role-routing";
import AuthGate from "@/components/AuthGate";

export default async function RootPage() {
  const session = await getServerSession(authOptions);
  if (session) {
    redirect(getDefaultRouteForRole((session.user as any)?.role));
  }
  return <AuthGate />;
}
