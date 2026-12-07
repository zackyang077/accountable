import { screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import type { ContactRow, Deal as DealRow, OrganizationRow } from "../queries";
import { Contact } from "./Contact";
import { Contacts } from "./Contacts";
import { Deal } from "./Deal";
import { Deals } from "./Deals";
import { Organization } from "./Organization";
import { Organizations } from "./Organizations";

const organization: OrganizationRow = {
  id: 1,
  name: "Cedar Studio",
  website: "https://cedar.example",
  industry: "Design",
  notes: "Quarterly planning",
  contact_count: 1,
  open_deal_count: 1,
  open_value: 1000,
  last_activity: "2025-03-01T10:00:00Z",
};
const contact: ContactRow = {
  id: 2,
  name: "Sam Brooks",
  email: "sam@cedar.example",
  phone: "555-0142",
  job_title: "Buyer",
  organization_id: 1,
  organization_name: organization.name,
  status: "customer",
  last_activity: organization.last_activity,
};
const deal: DealRow = {
  id: 3,
  name: "Annual subscription",
  stage: "qualified",
  value: 1000,
  probability: 20,
  close_date: "2020-01-01",
  expected_revenue: 200,
  position: 0,
  organization_id: 1,
  organization_name: organization.name,
  main_contact_id: 2,
  main_contact_name: contact.name,
};
const won: DealRow = {
  ...deal,
  id: 4,
  name: "Renewal",
  stage: "won",
  probability: 100,
  expected_revenue: 1000,
  organization_id: null,
  organization_name: null,
  main_contact_id: null,
  main_contact_name: null,
};
const emptyTimeline = { entries: [], total: 0 };
const routes = {
  "GET /meta": META,
  "GET /organizations": [organization],
  "GET /organizations/1": { ...organization, contacts: [contact], deals: [deal] },
  "GET /contacts": [
    contact,
    { ...contact, id: 5, name: "New lead", organization_name: null, status: "lead", last_activity: null },
  ],
  "GET /contacts/2": { ...contact, deals: [deal] },
  "GET /deals": [deal, won],
  "GET /deals/3": deal,
  "GET /deals/4": won,
  "GET /organizations/1/timeline?limit=50&offset=0": emptyTimeline,
  "GET /contacts/2/timeline?limit=50&offset=0": emptyTimeline,
  "GET /deals/3/timeline?limit=50&offset=0": emptyTimeline,
  "GET /deals/4/timeline?limit=50&offset=0": emptyTimeline,
};

function open(path: string, overrides: Record<string, unknown> = {}) {
  const calls = mockApi({ ...routes, ...overrides });
  renderApp(
    <Routes>
      <Route path="/organizations" element={<Organizations />} />
      <Route path="/organizations/:id" element={<Organization />} />
      <Route path="/contacts" element={<Contacts />} />
      <Route path="/contacts/:id" element={<Contact />} />
      <Route path="/deals" element={<Deals />} />
      <Route path="/deals/:id" element={<Deal />} />
    </Routes>,
    path,
  );
  return calls;
}

describe("sales records", () => {
  it("follows relationships from the company directory to a contact and a late deal", async () => {
    open("/organizations");
    const operator = user();
    const row = await screen.findByRole("row", { name: /Cedar Studio/ });
    expect(within(row).getByText("$1,000")).toBeTruthy();
    expect(within(row).getByRole("link", { name: "cedar.example" }).getAttribute("href")).toBe(organization.website);
    await operator.click(within(row).getByRole("link", { name: organization.name }));
    expect(await screen.findByText("Quarterly planning")).toBeTruthy();
    await operator.click(screen.getByRole("link", { name: contact.name }));
    expect(await screen.findByRole("link", { name: contact.email! })).toHaveProperty(
      "href",
      "mailto:sam@cedar.example",
    );
    await operator.click(screen.getByRole("link", { name: deal.name }));
    expect(await screen.findByText("Late")).toBeTruthy();
    expect(screen.getByText("$200")).toBeTruthy();
    expect(screen.getByRole("link", { name: organization.name }).getAttribute("href")).toBe("/organizations/1");
  });

  it("filters contacts by status, clears the filter and sorts leads before customers", async () => {
    open("/contacts");
    const operator = user();
    await operator.click(await screen.findByRole("button", { name: /Customer\s*1/ }));
    expect(screen.queryByRole("link", { name: "New lead" })).toBeNull();
    expect(screen.getByRole("link", { name: contact.name })).toBeTruthy();
    await operator.click(screen.getByRole("button", { name: /All\s*2/ }));
    await operator.click(screen.getByRole("button", { name: "Status" }));
    expect(within(screen.getAllByRole("row")[1]).getByRole("link", { name: "New lead" })).toBeTruthy();
  });

  it("opens won deals from a filtered address and restores all stages", async () => {
    open("/deals?stage=won");
    const operator = user();
    const row = await screen.findByRole("row", { name: /Renewal/ });
    expect(within(row).getAllByText("None")).toHaveLength(2);
    expect(within(row).getAllByRole("cell")[6].textContent).toBe("");
    expect(screen.queryByRole("link", { name: deal.name })).toBeNull();
    await operator.click(screen.getByRole("button", { name: "Show every stage" }));
    const openRow = await screen.findByRole("row", { name: /Annual subscription/ });
    expect(within(openRow).getByText("Late")).toBeTruthy();
    expect(within(openRow).getByText("$200")).toBeTruthy();
  });

  it.each([
    [
      "organizations",
      "1",
      "organization",
      organization.name,
      { contacts: 1, deals: 2 },
      "1 contact and 2 deals will stay",
    ],
    ["contacts", "2", "contact", contact.name, { activities: 3, deals: 1 }, "3 activities logged on this contact"],
    [
      "deals",
      "4",
      "deal",
      won.name,
      { activities: 1, stage_changes: 2, won: true, value: 1000 },
      "revenue of $1,000 will leave",
    ],
  ] as const)(
    "confirms the impact and returns to the %s directory after deletion",
    async (kind, id, noun, name, impact, warning) => {
      const path = `/${kind}/${id}`;
      const calls = open(path, {
        [`GET ${path}/delete-impact`]: impact,
        [`DELETE ${path}`]: () => ({ status: 204 }),
      });
      const operator = user();
      await screen.findByRole("heading", { name });
      await operator.click(screen.getByRole("button", { name: "Delete" }));
      const dialog = await screen.findByRole("alertdialog", { name: `Delete ${name}?` });
      expect(await within(dialog).findByText((text) => text.includes(warning))).toBeTruthy();
      await operator.click(within(dialog).getByRole("button", { name: `Delete ${noun}` }));
      await screen.findByRole("heading", { name: new RegExp(`^${kind}$`, "i") });
      expect(calls.filter((call) => call.method === "DELETE").map((call) => call.path)).toEqual([path]);
    },
  );

  it("keeps deletion disabled when it cannot read the impact", async () => {
    const calls = open("/deals");
    const operator = user();
    await operator.click(await screen.findByRole("button", { name: `Delete ${deal.name}` }));
    const dialog = screen.getByRole("alertdialog");
    await within(dialog).findByText(/Couldn't check what's linked/);
    expect(within(dialog).getByRole("button", { name: "Delete deal" })).toHaveProperty("disabled", true);
    await operator.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(calls.filter((call) => call.method === "DELETE")).toHaveLength(0);
  });

  it.each([
    ["organizations", "organization"],
    ["contacts", "contact"],
    ["deals", "deal"],
  ])("links invalid and deleted %s back to their directory", async (kind, noun) => {
    mockApi({});
    for (const id of ["bad", "99"]) {
      const view = renderApp(
        <Routes>
          <Route path="/organizations/:id" element={<Organization />} />
          <Route path="/contacts/:id" element={<Contact />} />
          <Route path="/deals/:id" element={<Deal />} />
        </Routes>,
        `/${kind}/${id}`,
      );
      await screen.findByRole("heading", { name: `This ${noun} no longer exists` });
      expect(screen.getByRole("link", { name: /Back to/ }).getAttribute("href")).toBe(`/${kind}`);
      view.unmount();
    }
  });

  it("prefills a new contact's organization from its record", async () => {
    open("/organizations/1");
    const operator = user();
    await operator.click(await screen.findByRole("button", { name: "Add contact" }));
    const dialog = await screen.findByRole("dialog", { name: "Add contact" });
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: /Organization/ }).textContent).toContain(organization.name),
    );
    await operator.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: organization.name })).toBeTruthy();
  });
});
