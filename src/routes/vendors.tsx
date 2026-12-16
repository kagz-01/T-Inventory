import { redirect } from "@/lib/navigation-compat";

// /vendors and /suppliers were duplicate pages over the same /api/vendors
// resource, differing only in wording. Suppliers is canonical; this redirect
// keeps existing bookmarks and links working.
function VendorsRedirect() {
  redirect("/suppliers");
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/vendors")({
  component: VendorsRedirect,
});
