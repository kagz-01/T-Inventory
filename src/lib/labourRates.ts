import { supabaseAdmin } from "@/lib/supabase";

// Labour cost is snapshotted onto each entry at log time, so a closed job never
// restates itself when a pay rate changes. Rates are therefore effective-dated
// rather than mutable: the rate in force on the day worked is the rate applied.

export async function resolveLabourRate(
  organizationId: string,
  userId: string
): Promise<number | null> {
  const today = new Date().toISOString().split("T")[0];

  // A person-specific rate wins over their role's default.
  const { data } = await supabaseAdmin
    .from("labour_rates")
    .select("hourlyRate, effectiveFrom, effectiveTo")
    .eq("organizationId", organizationId)
    .eq("userId", userId)
    .lte("effectiveFrom", today)
    .order("effectiveFrom", { ascending: false })
    .limit(5);

  const active = (data ?? []).find(
    (row: any) => !row.effectiveTo || row.effectiveTo >= today
  );

  return active ? Number(active.hourlyRate) : null;
}

export async function resolveRoleRate(
  organizationId: string,
  role: string,
  asOf = new Date().toISOString().split("T")[0]
): Promise<number | null> {
  const { data } = await supabaseAdmin
    .from("labour_rates")
    .select("hourlyRate, effectiveFrom, effectiveTo")
    .eq("organizationId", organizationId)
    .is("userId", null)
    .eq("role", role)
    .lte("effectiveFrom", asOf)
    .order("effectiveFrom", { ascending: false })
    .limit(5);

  const active = (data ?? []).find(
    (row: any) => !row.effectiveTo || row.effectiveTo >= asOf
  );

  return active ? Number(active.hourlyRate) : null;
}