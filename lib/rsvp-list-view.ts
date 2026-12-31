import { ACCEPTANCE_STATUSES, type AcceptanceStatus } from "@/lib/rsvp-types";

/** How the admin RSVP list is filtered and sorted, as kept in the URL. */
export type RsvpListView = {
  status: AcceptanceStatus | "ALL";
  sort: "newest" | "status";
};

/** Read the view from the URL, using the defaults for anything missing or unknown. */
export function parseListView(params: { get(name: string): string | null }): RsvpListView {
  const status = params.get("status")?.toUpperCase();
  return {
    status: ACCEPTANCE_STATUSES.find((known) => known === status) ?? "ALL",
    sort: params.get("sort") === "status" ? "status" : "newest",
  };
}

/** The query string for a view, including the "?". Empty for the default view. */
export function listViewQuery({ status, sort }: RsvpListView): string {
  const params = new URLSearchParams();
  if (status !== "ALL") params.set("status", status.toLowerCase());
  if (sort !== "newest") params.set("sort", sort);
  const query = params.toString();
  return query ? `?${query}` : "";
}
