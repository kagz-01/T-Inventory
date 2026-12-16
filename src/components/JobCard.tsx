"use client";

import { useCallback, useEffect, useState } from "react";
import { CompatLink as Link } from "@/lib/navigation-compat";
import { useSession } from "@/lib/auth-client";
import { AlertTriangle, Check, Lock, Plus, Receipt, FileText, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { JobCostingDetail } from "@/lib/jobCostingService";
import { Role } from "@/types/dbEnums";

type Notice = { kind: "error" | "success"; text: string } | null;

export default function JobCard({ jobId }: { jobId: string }) {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role ?? Role.EMPLOYEE;
  const myId = (session?.user as any)?.id;
  const isEmployee = role === Role.EMPLOYEE;

  const [data, setData] = useState<JobCostingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const [labourDate, setLabourDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [labourHours, setLabourHours] = useState("");
  const [labourDesc, setLabourDesc] = useState("");

  const [subDesc, setSubDesc] = useState("");
  const [subAmount, setSubAmount] = useState("");
  const [subStatus, setSubStatus] = useState("QUOTED");

  const [chargeDesc, setChargeDesc] = useState("");
  const [chargeAmount, setChargeAmount] = useState("");
  const [chargeTreatment, setChargeTreatment] = useState("BILLED");

  const [quoted, setQuoted] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/production/${jobId}/costing`);
      if (!res.ok) throw new Error("Could not load job costing");
      const json = await res.json();
      setData(isEmployee ? null : json);
      if (!isEmployee && json?.job?.quotedAmount != null) {
        setQuoted(String(json.job.quotedAmount));
      }
    } catch {
      setNotice({ kind: "error", text: "Could not load job costing." });
    } finally {
      setLoading(false);
    }
  }, [jobId, isEmployee]);

  useEffect(() => {
    load();
  }, [load]);

  async function call(url: string, options: RequestInit) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(url, options);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ kind: "error", text: json.error || "Something went wrong." });
        return false;
      }
      await load();
      return true;
    } catch {
      setNotice({ kind: "error", text: "Network error." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const json = (body: unknown) => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  async function addLabour() {
    const hours = Number(labourHours);
    if (!Number.isFinite(hours) || hours <= 0) {
      setNotice({ kind: "error", text: "Enter the hours worked." });
      return;
    }
    // Employees only ever book themselves; a manager can book anyone.
    const ok = await call(
      `/api/production/${jobId}/labour`,
      json({ workedOn: labourDate, hours, description: labourDesc || undefined, userId: myId })
    );
    if (ok) {
      setLabourHours("");
      setLabourDesc("");
      setNotice({ kind: "success", text: "Hours logged." });
    }
  }

  async function addSubcontract() {
    const amount = Number(subAmount);
    if (!subDesc.trim() || !Number.isFinite(amount)) {
      setNotice({ kind: "error", text: "Enter a description and an amount." });
      return;
    }
    const ok = await call(`/api/production/${jobId}/subcontract`, json({
      description: subDesc,
      amount,
      status: subStatus,
    }));
    if (ok) {
      setSubDesc("");
      setSubAmount("");
    }
  }

  async function addCharge() {
    const amount = Number(chargeAmount);
    if (!chargeDesc.trim() || !Number.isFinite(amount)) {
      setNotice({ kind: "error", text: "Enter a description and an amount." });
      return;
    }
    const ok = await call(`/api/production/${jobId}/charges`, json({
      description: chargeDesc,
      amount,
      treatment: chargeTreatment,
    }));
    if (ok) {
      setChargeDesc("");
      setChargeAmount("");
    }
  }

  async function saveQuoted() {
    const value = Number(quoted);
    if (!Number.isFinite(value) || value <= 0) {
      setNotice({ kind: "error", text: "Enter the amount quoted to the customer." });
      return;
    }
    await call(`/api/production/${jobId}`, json({ quotedAmount: value }));
  }

  async function closeJob() {
    const ok = await call(`/api/production/${jobId}/close`, { method: "POST" });
    if (ok) setNotice({ kind: "success", text: "Job closed. Its cost and margin are now frozen." });
  }

  async function issueDocument(kind: "INVOICE" | "JOB_RECORD") {
    const ok = await call("/api/documents", json({ productionJobId: jobId, kind }));
    if (ok) {
      setNotice({ kind: "success", text: `${kind === "INVOICE" ? "Invoice" : "Job record"} issued.` });
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading job card…
      </div>
    );
  }

  // Employees see only their own hours. The costing payload is never fetched for
  // them at all — the API would return a stripped view regardless.
  if (isEmployee) {
    return (
      <EmployeeJobCard jobId={jobId} />
    );
  }

  if (!data) return null;

  const t = data.totals;
  const closed = !!data.job.costedAt;
  const losingMoney = t.grossMarginAmount < 0;

  return (
    <div className="space-y-5">
      <Card className="rounded-2xl">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">Job card</CardTitle>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {data.customer?.name ?? data.order?.customerName ?? "No customer linked"}
                {data.order?.orderNumber ? ` · Order #${data.order.orderNumber}` : ""}
              </p>
            </div>
            {closed ? (
              <Badge className="gap-1.5">
                <Lock className="h-3 w-3" /> Closed {formatDate(data.job.costedAt)}
              </Badge>
            ) : (
              <Badge variant="outline">Open</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {notice && (
            <div
              className={`rounded-lg px-3 py-2 text-sm ${
                notice.kind === "error"
                  ? "border border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300"
                  : "border border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {notice.text}
            </div>
          )}

          {t.uncostedLines > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {t.uncostedLines} material line{t.uncostedLines === 1 ? "" : "s"} still
                {t.uncostedLines === 1 ? " has" : " have"} no cost. The margin below is
                overstated by that amount, and the job cannot be closed until {t.uncostedLines === 1 ? "it is" : "they are"} costed.
              </span>
            </div>
          )}

          {/* Quoted amount */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full max-w-[220px]">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Amount quoted to customer
              </label>
              <Input
                type="number"
                value={quoted}
                disabled={closed || busy}
                onChange={(e) => setQuoted(e.target.value)}
              />
            </div>
            {!closed && (
              <Button onClick={saveQuoted} disabled={busy}>
                Save
              </Button>
            )}
          </div>

          {/* Cost summary */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Figure label="Material" value={t.materialCost} />
            <Figure label="Labour" value={t.labourCost} />
            <Figure label="Subcontract" value={t.subcontractCost} />
            <Figure label="Absorbed" value={t.absorbedChargeCost} />
            <Figure label="Total cost" value={t.totalJobCost} strong />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300/60 bg-muted/30 px-4 py-3 dark:border-slate-700">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Gross margin</p>
              <p
                className={`text-2xl font-bold font-mono ${
                  losingMoney
                    ? "text-red-600 dark:text-red-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {formatCurrency(t.grossMarginAmount)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-muted-foreground">Margin</p>
              <p className="text-2xl font-bold font-mono">
                {t.grossMarginPct}%
              </p>
              {losingMoney && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  This job lost money.
                </p>
              )}
            </div>
          </div>

          {closed && (
            <p className="text-xs text-muted-foreground">
              These figures were frozen when the job was closed and will not change if prices
              are edited later.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Materials */}
      <Card className="rounded-2xl">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Material consumed</CardTitle>
        </CardHeader>
        <CardContent>
          {data.materials.length === 0 ? (
            <p className="text-sm text-muted-foreground">No material issued yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-2 pr-3 font-medium">Item</th>
                    <th className="pb-2 px-3 text-right font-medium">Qty</th>
                    <th className="pb-2 px-3 text-right font-medium">Unit cost</th>
                    <th className="pb-2 pl-3 text-right font-medium">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.materials.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-2 pr-3">
                        <span className="font-medium">{m.description || m.name}</span>
                        {m.photoUrl && (
                          <a
                            href={m.photoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-2 text-xs text-primary underline"
                          >
                            photo
                          </a>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{m.quantityUsed}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {m.unitCost == null ? (
                          <span className="text-amber-600 dark:text-amber-400">not set</span>
                        ) : (
                          formatCurrency(m.unitCost)
                        )}
                      </td>
                      <td className="py-2 pl-3 text-right font-mono font-semibold">
                        {m.lineCost > 0 ? formatCurrency(m.lineCost) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Set a cost per unit when issuing material on the job — that is what makes the margin
            real.
          </p>
        </CardContent>
      </Card>

      {/* Labour */}
      <Card className="rounded-2xl">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Labour by day</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.labour.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-2 pr-3 font-medium">Person</th>
                    <th className="pb-2 px-3 font-medium">Day</th>
                    <th className="pb-2 px-3 font-medium">Work</th>
                    <th className="pb-2 px-3 text-right font-medium">Hours</th>
                    <th className="pb-2 px-3 text-right font-medium">Rate</th>
                    <th className="pb-2 pl-3 text-right font-medium">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.labour.map((l) => (
                    <tr key={l.id} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{l.person}</td>
                      <td className="py-2 px-3">{formatDate(l.workedOn)}</td>
                      <td className="py-2 px-3 text-muted-foreground">{l.description || "—"}</td>
                      <td className="py-2 px-3 text-right font-mono">{l.hours}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {formatCurrency(l.hourlyRate)}
                      </td>
                      <td className="py-2 pl-3 text-right font-mono font-semibold">
                        {formatCurrency(l.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!closed && (
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Day</label>
                <Input
                  type="date"
                  value={labourDate}
                  onChange={(e) => setLabourDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Hours</label>
                <Input
                  type="number"
                  step="0.5"
                  value={labourHours}
                  onChange={(e) => setLabourHours(e.target.value)}
                  className="w-28"
                />
              </div>
              <div className="min-w-[180px] flex-1">
                <label className="mb-1 block text-xs text-muted-foreground">Work done</label>
                <Input
                  value={labourDesc}
                  onChange={(e) => setLabourDesc(e.target.value)}
                  placeholder="Fascia template and cut"
                />
              </div>
              <Button onClick={addLabour} disabled={busy}>
                <Plus className="mr-1.5 h-4 w-4" /> Log
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subcontract + charges */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-2xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Subcontracted work</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.subcontract.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing sent out on this job.
              </p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {data.subcontract.map((s) => (
                  <li key={s.id} className="flex items-baseline justify-between gap-3">
                    <span>
                      {s.description}
                      {s.vendorName && (
                        <span className="text-muted-foreground"> · {s.vendorName}</span>
                      )}
                    </span>
                    <span className="font-mono">{formatCurrency(s.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            {!closed && (
              <div className="flex flex-wrap items-end gap-2">
                <Input
                  value={subDesc}
                  onChange={(e) => setSubDesc(e.target.value)}
                  placeholder="Screen print"
                  className="min-w-[140px] flex-1"
                />
                <Input
                  type="number"
                  value={subAmount}
                  onChange={(e) => setSubAmount(e.target.value)}
                  placeholder="0"
                  className="w-28"
                />
                <select
                  value={subStatus}
                  onChange={(e) => setSubStatus(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="QUOTED">Quoted</option>
                  <option value="INVOICED">Invoiced</option>
                  <option value="PAID">Paid</option>
                </select>
                <Button onClick={addSubcontract} disabled={busy}>
                  <Plus className="mr-1.5 h-4 w-4" /> Add
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Other charges</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.charges.length === 0 ? (
              <p className="text-sm text-muted-foreground">No extra charges.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {data.charges.map((c) => (
                  <li key={c.id} className="flex items-baseline justify-between gap-3">
                    <span>
                      {c.description}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {c.treatment === "BILLED"
                          ? "billed to customer"
                          : c.treatment === "ABSORBED"
                            ? "absorbed by us"
                            : "internal"}
                      </span>
                    </span>
                    <span className="font-mono">{formatCurrency(c.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            {!closed && (
              <div className="flex flex-wrap items-end gap-2">
                <Input
                  value={chargeDesc}
                  onChange={(e) => setChargeDesc(e.target.value)}
                  placeholder="Site installation"
                  className="min-w-[140px] flex-1"
                />
                <Input
                  type="number"
                  value={chargeAmount}
                  onChange={(e) => setChargeAmount(e.target.value)}
                  placeholder="0"
                  className="w-28"
                />
                <select
                  value={chargeTreatment}
                  onChange={(e) => setChargeTreatment(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="BILLED">Bill to customer</option>
                  <option value="ABSORBED">Absorbed</option>
                  <option value="INTERNAL">Internal only</option>
                </select>
                <Button onClick={addCharge} disabled={busy}>
                  <Plus className="mr-1.5 h-4 w-4" /> Add
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <Card className="rounded-2xl">
        <CardContent className="flex flex-wrap items-center gap-3 pt-6">
          {!closed ? (
            <Button onClick={closeJob} disabled={busy || !t.canClose || t.quotedAmount <= 0}>
              <Check className="mr-1.5 h-4 w-4" /> Close job and freeze margin
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Closed {formatDate(data.job.costedAt)}. Documents can still be re-printed.
            </p>
          )}
          <Button variant="outline" onClick={() => issueDocument("INVOICE")} disabled={busy}>
            <Receipt className="mr-1.5 h-4 w-4" /> Generate invoice
          </Button>
          <Button variant="outline" onClick={() => issueDocument("JOB_RECORD")} disabled={busy}>
            <FileText className="mr-1.5 h-4 w-4" /> Generate job record
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function Figure({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-300/60 px-3 py-2 dark:border-slate-700">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`font-mono ${strong ? "text-lg font-bold" : "text-base font-semibold"}`}>
        {formatCurrency(value)}
      </p>
    </div>
  );
}

// An employee's job card: their own hours only. No costs, no margin, no way to
// see another person's work.
function EmployeeJobCard({ jobId }: { jobId: string }) {
  const [view, setView] = useState<{
    jobId: string;
    title: string;
    status: string;
    dueDate: string | null;
    myHours: number;
    myEntries: { id: string; workedOn: string; hours: number; description: string | null }[];
  } | null>(null);
  const [hours, setHours] = useState("");
  const [workedOn, setWorkedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/production/${jobId}/costing`);
    if (res.ok) {
      const json = await res.json();
      setView(json.employeeView ?? null);
    }
  }, [jobId]);

  useEffect(() => {
    load();
  }, [load]);

  async function log() {
    const value = Number(hours);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter the hours you worked.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/production/${jobId}/labour`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workedOn, hours: value, description: description || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json.error || "Could not log those hours.");
      return;
    }
    setHours("");
    setDescription("");
    load();
  }

  if (!view) return null;

  return (
    <Card className="rounded-2xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">My timesheet — {view.title}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {view.myHours} hour{view.myHours === 1 ? "" : "s"} logged
          {view.dueDate ? ` · due ${formatDate(view.dueDate)}` : ""}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        {view.myEntries.length > 0 && (
          <ul className="space-y-1.5 text-sm">
            {view.myEntries.map((e) => (
              <li key={e.id} className="flex items-baseline justify-between gap-3 border-b pb-1.5 last:border-0">
                <span>
                  {formatDate(e.workedOn)}
                  {e.description && <span className="text-muted-foreground"> · {e.description}</span>}
                </span>
                <span className="font-mono">{e.hours}h</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Day</label>
            <Input
              type="date"
              value={workedOn}
              onChange={(e) => setWorkedOn(e.target.value)}
              className="w-40"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Hours</label>
            <Input
              type="number"
              step="0.5"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="w-28"
            />
          </div>
          <div className="min-w-[160px] flex-1">
            <label className="mb-1 block text-xs text-muted-foreground">What you did</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Assembled letters"
            />
          </div>
          <Button onClick={log} disabled={busy}>
            <Plus className="mr-1.5 h-4 w-4" /> Log hours
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Your rate is set by your manager, so what you log is costed automatically.
        </p>
      </CardContent>
    </Card>
  );
}