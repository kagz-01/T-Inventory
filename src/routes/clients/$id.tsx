"use client";

import { useEffect, useMemo, useState } from "react";
import { CompatLink as Link } from "@/lib/navigation-compat";
import { useCompatParams as useParams } from "@/lib/navigation-compat";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { buildClientPortfolioSummary, buildPortfolioRecommendation } from "@/lib/clientLifecycle";
import { ArrowLeft, Building2, CalendarDays, MapPin, Camera, Plus, CheckCircle2 } from "lucide-react";

type ProjectPhoto = {
  id: string;
  url: string;
  caption: string | null;
  kind: string;
};

type ClientProject = {
  id: string;
  title: string;
  projectType: string;
  location: string | null;
  description: string | null;
  summary: string | null;
  status: string;
  workCompletedAt: string | null;
  referenceEnabled: boolean;
  photos: ProjectPhoto[];
};

type ClientNote = {
  id: string;
  body: string;
  category: string;
  createdAt: string;
};

type FollowUp = {
  id: string;
  title: string;
  notes: string | null;
  status: string;
  dueAt: string | null;
};

type ClientCompany = {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  location: string | null;
  industry: string | null;
  website: string | null;
  notes: string | null;
  isRepeatCustomer: boolean;
};

function ClientDetailPage() {
  const params = useParams();
  const clientId = String(params?.id ?? "");

  const [company, setCompany] = useState<ClientCompany | null>(null);
  const [projects, setProjects] = useState<ClientProject[]>([]);
  const [notes, setNotes] = useState<ClientNote[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [portfolioPack, setPortfolioPack] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [showFollowUpForm, setShowFollowUpForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [noteForm, setNoteForm] = useState({ body: "", category: "GENERAL" });
  const [followUpForm, setFollowUpForm] = useState({ title: "", notes: "", status: "OPEN", dueAt: "" });
  const [form, setForm] = useState({
    title: "",
    projectType: "WORK",
    location: "",
    description: "",
    summary: "",
    status: "COMPLETED",
    workCompletedAt: "",
    referenceEnabled: true,
    photoUrls: "",
  });

  const lifecycle = useMemo(() => {
    const referenceProjects = projects.filter((project) => Boolean(project.referenceEnabled)).length;
    const lastProject = projects[0];
    const daysSinceLastProject = lastProject?.workCompletedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(lastProject.workCompletedAt).getTime()) / 86400000))
      : 9999;
    const openFollowUps = followUps.filter((entry) => {
      const status = (entry.status ?? "").toUpperCase();
      return !["DONE", "COMPLETED", "CLOSED"].includes(status);
    }).length;

    return buildClientPortfolioSummary({
      projectCount: projects.length,
      referenceProjects,
      openFollowUps,
      daysSinceLastProject,
      lastProjectTitle: lastProject?.title ?? null,
    });
  }, [followUps, projects]);

  const portfolioRecommendation = useMemo(() => buildPortfolioRecommendation({
    companyName: company?.name,
    industry: company?.industry,
    projectCount: projects.length,
    referenceProjects: projects.filter((project) => Boolean(project.referenceEnabled)).length,
    openFollowUps: followUps.filter((entry) => {
      const status = (entry.status ?? "").toUpperCase();
      return !["DONE", "COMPLETED", "CLOSED"].includes(status);
    }).length,
    daysSinceLastProject: projects[0]?.workCompletedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(projects[0].workCompletedAt).getTime()) / 86400000))
      : 9999,
    lastProjectTitle: projects[0]?.title ?? null,
  }), [company?.industry, company?.name, followUps, projects]);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/clients/${clientId}`);
    const data = await res.json();
    setCompany(data.company ?? null);
    setProjects(data.projects ?? []);
    setNotes(data.notes ?? []);
    setFollowUps(data.followUps ?? []);

    const portfolioRes = await fetch(`/api/clients/${clientId}/portfolio`);
    const portfolioData = await portfolioRes.json();
    setPortfolioPack(portfolioData.portfolioPack ?? null);

    setLoading(false);
  }

  useEffect(() => {
    if (clientId) load();
  }, [clientId]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;

    const photos = form.photoUrls
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((url) => ({ url, caption: form.title, kind: "SAMPLE" }));

    setSubmitting(true);
    await fetch(`/api/clients/${clientId}/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        projectType: form.projectType,
        location: form.location,
        description: form.description,
        summary: form.summary,
        status: form.status,
        workCompletedAt: form.workCompletedAt,
        referenceEnabled: form.referenceEnabled,
        photos,
      }),
    });

    setSubmitting(false);
    setShowProjectForm(false);
    setForm({
      title: "",
      projectType: "WORK",
      location: "",
      description: "",
      summary: "",
      status: "COMPLETED",
      workCompletedAt: "",
      referenceEnabled: true,
      photoUrls: "",
    });
    load();
  }

  async function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    setSubmitting(true);
    await fetch(`/api/clients/${clientId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(noteForm),
    });
    setSubmitting(false);
    setShowNoteForm(false);
    setNoteForm({ body: "", category: "GENERAL" });
    load();
  }

  async function handleCreateFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    setSubmitting(true);
    await fetch(`/api/clients/${clientId}/follow-ups`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(followUpForm),
    });
    setSubmitting(false);
    setShowFollowUpForm(false);
    setFollowUpForm({ title: "", notes: "", status: "OPEN", dueAt: "" });
    load();
  }

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading client details…</div>;
  }

  if (!company) {
    return (
      <div className="space-y-4">
        <Link href="/clients" className="inline-flex items-center gap-2 text-sm text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to library
        </Link>
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">Client not found.</CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link href="/clients" className="inline-flex items-center gap-2 text-sm text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to library
      </Link>

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            <Building2 className="h-6 w-6 text-muted-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{company.name}</h1>
            {company.industry && <p className="text-sm text-muted-foreground">{company.industry}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {company.isRepeatCustomer && <Badge variant="secondary">Repeat customer</Badge>}
          <Badge variant="outline">{lifecycle.relationshipStage}</Badge>
          <Button onClick={() => setShowProjectForm(true)} size="sm">
            <Plus className="h-4 w-4" /> Add project
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Relationship health</p>
              <h2 className="mt-1 text-lg font-semibold">{lifecycle.relationshipStage} relationship</h2>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">{lifecycle.healthScore}</p>
              <p className="text-xs text-muted-foreground">Health score</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{lifecycle.nextAction}</p>
          <p className="mt-2 text-xs text-muted-foreground">Latest project: {lifecycle.lastProjectTitle}</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Portfolio brief</p>
              <h2 className="mt-1 text-lg font-semibold">{portfolioRecommendation.priority} sales angle</h2>
            </div>
            <Badge variant={portfolioRecommendation.priority === "HIGH" ? "secondary" : "outline"}>{portfolioRecommendation.priority}</Badge>
          </div>

          <p className="mt-3 text-sm text-muted-foreground">{portfolioRecommendation.salesAngle}</p>

          <div className="mt-4 space-y-2">
            {portfolioRecommendation.proofPoints.map((point) => (
              <div key={point} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-500" />
                <span className="text-muted-foreground">{point}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3">
            <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Recommended next step</p>
            <p className="mt-2 text-sm text-muted-foreground">{portfolioRecommendation.nextStep}</p>
          </div>

          {portfolioPack && (
            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
              <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Portfolio pack</p>
              <p className="mt-2 text-sm text-muted-foreground">{portfolioPack.summary}</p>
              <div className="mt-3 space-y-2">
                {portfolioPack.keyProofPoints.map((point: string) => (
                  <div key={point} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-500" />
                    <span className="text-muted-foreground">{point}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Suggested message: {portfolioPack.recommendedMessage}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-[1.2fr_2fr] gap-6">
        <div className="space-y-6">
          <Card>
            <CardContent className="p-6 space-y-4">
              <div>
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-[0.12em]">Company details</h2>
              </div>

              <div className="space-y-2 text-sm">
                {company.contactName && <p><span className="font-medium">Contact:</span> {company.contactName}</p>}
                {company.phone && <p><span className="font-medium">Phone:</span> {company.phone}</p>}
                {company.email && <p><span className="font-medium">Email:</span> {company.email}</p>}
                {company.location && (
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    {company.location}
                  </p>
                )}
                {company.website && <p><span className="font-medium">Website:</span> {company.website}</p>}
              </div>

              {company.notes && (
                <div className="border-t border-border pt-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Notes</p>
                  <p className="mt-2 text-sm text-muted-foreground">{company.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Follow-ups</h2>
                <Button variant="ghost" size="sm" onClick={() => setShowFollowUpForm(true)}>Add follow-up</Button>
              </div>
              <div className="mt-4 space-y-3">
                {followUps.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No follow-ups yet.</p>
                ) : (
                  followUps.map((item) => (
                    <div key={item.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-sm">{item.title}</p>
                        <Badge variant={item.status === "OPEN" ? "secondary" : "outline"}>{item.status}</Badge>
                      </div>
                      {item.dueAt && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Due: {new Date(item.dueAt).toLocaleDateString()}
                        </p>
                      )}
                      {item.notes && <p className="mt-2 text-sm text-muted-foreground">{item.notes}</p>}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Internal notes</h2>
                <Button variant="ghost" size="sm" onClick={() => setShowNoteForm(true)}>Add note</Button>
              </div>
              <div className="mt-4 space-y-3">
                {notes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No notes yet.</p>
                ) : (
                  notes.map((note) => (
                    <div key={note.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <Badge variant="outline" className="text-[10px]">{note.category}</Badge>
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(note.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{note.body}</p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Sample work / project history</h2>
              <span className="text-sm text-muted-foreground">{projects.length} record{projects.length === 1 ? "" : "s"}</span>
            </div>

            <div className="mt-4 space-y-4">
              {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No project records yet.
                </div>
              ) : (
                projects.map((project) => (
                  <div key={project.id} className="rounded-xl border border-border bg-muted/20 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-medium">{project.title}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="outline">{project.projectType}</Badge>
                          {project.status && <Badge variant="secondary">{project.status}</Badge>}
                          {project.location && <span>{project.location}</span>}
                        </div>
                      </div>
                      {project.referenceEnabled && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      )}
                    </div>

                    {project.workCompletedAt && (
                      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {new Date(project.workCompletedAt).toLocaleDateString()}
                      </p>
                    )}

                    {project.summary && <p className="mt-3 text-sm text-muted-foreground">{project.summary}</p>}
                    {project.description && <p className="mt-2 text-sm">{project.description}</p>}

                    {project.photos?.length > 0 && (
                      <div className="mt-4 grid sm:grid-cols-2 gap-3">
                        {project.photos.map((photo) => (
                          <div key={photo.id} className="overflow-hidden rounded-lg border border-border bg-background">
                            <img src={photo.url} alt={photo.caption || project.title} className="h-32 w-full object-cover" />
                            {photo.caption && <p className="px-2 py-1 text-[11px] text-muted-foreground">{photo.caption}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {showProjectForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-xl">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">Add project record</h2>
              <form onSubmit={handleCreateProject} className="space-y-3">
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Project title"
                />
                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    value={form.projectType}
                    onChange={(e) => setForm({ ...form, projectType: e.target.value })}
                    placeholder="Project type"
                  />
                  <Input
                    type="date"
                    value={form.workCompletedAt}
                    onChange={(e) => setForm({ ...form, workCompletedAt: e.target.value })}
                  />
                </div>
                <Input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Location"
                />
                <Input
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Short summary"
                />
                <textarea
                  className="w-full min-h-[90px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Detailed description"
                />
                <textarea
                  className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.photoUrls}
                  onChange={(e) => setForm({ ...form, photoUrls: e.target.value })}
                  placeholder="Paste photo URLs (one per line)"
                />
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Camera className="h-4 w-4" />
                  Reference enabled for future sales
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.referenceEnabled}
                    onChange={(e) => setForm({ ...form, referenceEnabled: e.target.checked })}
                  />
                  Include in reference gallery
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setShowProjectForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Saving..." : "Save project"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {showNoteForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">Add internal note</h2>
              <form onSubmit={handleCreateNote} className="space-y-3">
                <Input
                  value={noteForm.category}
                  onChange={(e) => setNoteForm({ ...noteForm, category: e.target.value.toUpperCase() })}
                  placeholder="Category, e.g. GENERAL / SALES / QUALITY"
                />
                <textarea
                  required
                  className="w-full min-h-[120px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={noteForm.body}
                  onChange={(e) => setNoteForm({ ...noteForm, body: e.target.value })}
                  placeholder="Write the business note, customer insight, or follow-up summary..."
                />
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setShowNoteForm(false)}>Cancel</Button>
                  <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save note"}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {showFollowUpForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">Add follow-up</h2>
              <form onSubmit={handleCreateFollowUp} className="space-y-3">
                <Input
                  required
                  value={followUpForm.title}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, title: e.target.value })}
                  placeholder="Follow-up title"
                />
                <Input
                  type="date"
                  value={followUpForm.dueAt}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, dueAt: e.target.value })}
                />
                <Input
                  value={followUpForm.status}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, status: e.target.value.toUpperCase() })}
                  placeholder="Status, e.g. OPEN / IN_PROGRESS / DONE"
                />
                <textarea
                  className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={followUpForm.notes}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, notes: e.target.value })}
                  placeholder="Notes for this follow-up"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setShowFollowUpForm(false)}>Cancel</Button>
                  <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save follow-up"}</Button>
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

export const Route = createFileRoute("/clients/$id")({
  component: ClientDetailPage,
});
