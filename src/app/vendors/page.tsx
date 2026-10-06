import { redirect } from "next/navigation";

// /vendors and /suppliers were duplicate pages over the same /api/vendors
// resource, differing only in wording. Suppliers is canonical; this redirect
// keeps existing bookmarks and links working.
export default function VendorsRedirect() {
  redirect("/suppliers");
}