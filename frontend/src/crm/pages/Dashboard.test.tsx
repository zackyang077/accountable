import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { mockApi, renderApp, user } from "../../test-utils";
import type { Dashboard as Figures } from "../queries";
import { Dashboard } from "./Dashboard";

const today = "2026-02-18";
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(today + "T12:00:00"));
});
afterEach(() => vi.useRealTimers());

const empty: Figures = {
  today,
  overdue_follow_ups: 0,
  late_deals: 0,
  revenue_this_month: 0,
  revenue_last_month: 0,
  deals_won_this_month: 0,
  deals_won_last_month: 0,
  open_pipeline: 0,
  open_deals: 0,
  expected_revenue: 0,
  expected_share: 0,
  months: [],
  band: [{ stage: "new", value: 0, count: 0 }],
  funnel: [{ stage: "new", value: 0, carried: null }],
  follow_ups: { overdue: 0, upcoming: 0, items: [] },
  recent: [],
};

it("explains empty charts and lists while keeping the zero pipeline navigable", async () => {
  mockApi({ "GET /dashboard": empty });
  renderApp(<Dashboard />);
  await screen.findByText("No follow-ups overdue and no deals running late.");
  expect(screen.getByText(/Revenue will show here once/)).toBeTruthy();
  expect(screen.getByText(/Wins will show here/)).toBeTruthy();
  expect(screen.getByText(/Deals will show here/)).toBeTruthy();
  expect(screen.getByText("No follow-ups due.")).toBeTruthy();
  expect(screen.getByText("Nothing has happened yet.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open the pipeline" }).getAttribute("href")).toBe("/pipeline");
});

it("shows monthly figures, stage conversion and follow-ups with links to the records", async () => {
  const about = { id: 3, kind: "deal" as const, name: "Renewal" };
  const data: Figures = {
    ...empty,
    late_deals: 2,
    overdue_follow_ups: 1,
    revenue_this_month: 1400,
    revenue_last_month: 2500,
    deals_won_this_month: 1,
    deals_won_last_month: 2,
    open_pipeline: 2000,
    open_deals: 2,
    expected_revenue: 200,
    expected_share: 10,
    months: [
      { month: "2026-01", label: "Jan", revenue: 2500, deals: 2 },
      { month: "2026-02", label: "Feb", revenue: 1400, deals: 1 },
    ],
    band: [{ stage: "new", value: 2000, count: 2 }],
    funnel: [
      { stage: "new", value: 2000, carried: null },
      { stage: "qualified", value: 1000, carried: 50 },
    ],
    recent: [
      {
        id: 6,
        kind: "stage_change",
        type: null,
        description: "Moved to Qualified",
        at: "2026-01-01T12:00:00Z",
        follow_up_date: null,
        follow_up_done: false,
        about,
      },
    ],
    follow_ups: {
      overdue: 1,
      upcoming: 1,
      items: [
        { id: 42, about, description: "Call buyer", overdue: true, follow_up_date: "2020-01-01" },
        { id: 43, about, description: "Send quote", overdue: false, follow_up_date: today },
      ],
    },
  };
  // jsdom has no layout. Give the charts the panel size a browser would report.
  class PanelObserver extends ResizeObserver {
    constructor(private notify: ResizeObserverCallback) {
      super(() => undefined);
    }
    observe(target: Element) {
      this.notify([{ target, contentRect: new DOMRect(0, 0, 600, 300) } as ResizeObserverEntry], this);
    }
  }
  vi.stubGlobal("ResizeObserver", PanelObserver);
  const calls = mockApi({
    "GET /dashboard": () => ({ body: data }),
    "PATCH /activities/42": () => {
      data.follow_ups = { overdue: 0, upcoming: 1, items: data.follow_ups.items.slice(1) };
      data.overdue_follow_ups = 0;
      return { body: { follow_up_done: true } };
    },
  });
  try {
    renderApp(<Dashboard />);
    await screen.findByText("1 follow-up overdue and 2 deals running late.");
    const months = screen.getByRole("table", { name: "Revenue and deals won per month" });
    expect(within(months).getByRole("row", { name: "Feb $1,400 1" })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Deals won per month.*1 so far/ })).toBeTruthy();
    const funnel = screen.getByRole("img", { name: /Sales funnel.*New \$2,000, Qualified \$1,000/ });
    expect(await within(funnel).findByText("50%")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Revenue won in/ }).getAttribute("href")).toBe(
      "/deals?stage=won&sort=close_date&dir=desc",
    );
    const recent = screen.getByRole("region", { name: "Recent activity" });
    expect(within(recent).getByRole("link", { name: "Renewal" }).getAttribute("href")).toBe("/deals/3");
    await user().click(screen.getByRole("checkbox", { name: "Mark Call buyer done" }));
    await screen.findByText("0 overdue, 1 upcoming");
    await waitFor(() =>
      expect(calls).toContainEqual({ method: "PATCH", path: "/activities/42", body: { follow_up_done: true } }),
    );
    expect(screen.getByText("Today")).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});
