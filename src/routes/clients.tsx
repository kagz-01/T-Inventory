"use client";

import { useEffect, useState } from "react";
import { CompatLink as Link } from "@/lib/navigation-compat";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, MapPin, Plus, Search, Phone, Mail, Globe, BriefcaseBusiness } from "lucide-react";
import AdminTabs from "@/components/AdminTabs";

type ClientCompany = {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  location: string | null;
  industry: string | null;
  isRepeatCustomer: boolean;
  projectCount: number;
};

function ClientsPage() {
  const [clients, setClients] = useState<ClientCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    contactName: "",
    phone: "",
    email: "",
    location: "",
    industry: "",
    website: "",
    notes: "",
    isRepeatCustomer: false,
  });

  async function load() {
    setLoading(true);
    const res = await fetch("/api/clients");
    const data = await res.json();
    setClients(data);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setShowNew(false);
    setForm({
      name: "",
      contactName: "",
      phone: "",
      email: "",
      location: "",
      industry: "",
      website: "",
      notes: "",
      isRepeatCustomer: false,
    });
    setSubmitting(false);
    load();
  }

  const filtered = clients.filter((client) => {
    const q = search.toLowerCase();
    if (!q) return true;
    return [client.name, client.contactName, client.location, client.industry]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reference Library</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track clients, repeat work, and sample-project history for future follow-ups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdminTabs />
          <Link href="/reports/clients">
            <Button variant="outline" size="sm">Client analytics</Button>
          </Link>
          <Button onClick={() => setShowNew(true)} size="sm">
            <Plus className="h-4 w-4" />
            New Client
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search client names, location, or industry"
        />
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((client) => (
            <Link key={client.id} href={`/clients/${client.id}`}>
              <Card className="h-full transition-all hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
                      <Building2 className="h-5 w-5 text-muted-foreground" />
                    </div>
                    {client.isRepeatCustomer && (
                      <Badge variant="secondary" className="text-[10px]">Repeat customer</Badge>
                    )}
                  </div>

                  <h2 className="mt-4 text-base font-semibold">{client.name}</h2>
                  {client.industry && (
                    <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                      <BriefcaseBusiness className="h-3 w-3" />
                      {client.industry}
                    </p>
                  )}

                  {client.location && (
                    <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {client.location}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-border space-y-2 text-xs text-muted-foreground">
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      {client.phone || "No phone"}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      {client.email || "No email"}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5" />
                      {client.projectCount} project{client.projectCount === 1 ? "" : "s"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}

          {filtered.length === 0 && (
            <Card className="col-span-full">
              <CardContent className="py-12 text-center">
                <p className="text-sm font-medium">No clients yet</p>
                <p className="text-xs text-muted-foreground mt-1">Add your first company record to start building the reference library.</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">Add Client</h2>
              <form onSubmit={handleCreate} className="space-y-3">
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Company name"
                />
                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    placeholder="Contact person"
                  />
                  <Input
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    placeholder="Industry"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Phone"
                  />
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="Email"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Location"
                  />
                  <Input
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="Website"
                  />
                </div>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Notes"
                />
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={form.isRepeatCustomer}
                    onChange={(e) => setForm({ ...form, isRepeatCustomer: e.target.checked })}
                  />
                  Repeat customer
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setShowNew(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Saving..." : "Save client"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/clients")({
  component: ClientsPage,
});
