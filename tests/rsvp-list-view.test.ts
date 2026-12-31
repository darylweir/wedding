import { describe, expect, it } from "vitest";
import { listViewQuery, parseListView, type RsvpListView } from "@/lib/rsvp-list-view";

describe("RSVP list view", () => {
  it("survives a round trip through the URL", () => {
    const view: RsvpListView = { status: "PENDING", sort: "status" };

    expect(listViewQuery(view)).toBe("?status=pending&sort=status");
    expect(parseListView(new URLSearchParams(listViewQuery(view)))).toEqual(view);
  });

  it("leaves the default view out of the URL", () => {
    expect(listViewQuery({ status: "ALL", sort: "newest" })).toBe("");
  });

  it("falls back to the default view for unknown values", () => {
    expect(parseListView(new URLSearchParams("status=maybe&sort=oldest"))).toEqual({
      status: "ALL",
      sort: "newest",
    });
  });
});
