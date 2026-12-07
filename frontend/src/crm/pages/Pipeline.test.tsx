import { screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import { STAGES } from "../deals";
import type { Deal, Stage } from "../queries";
import { Pipeline } from "./Pipeline";

const prospect: Deal = {
  id: 1,
  name: "Annual support",
  organization_id: 1,
  organization_name: "Cedar",
  main_contact_id: 5,
  main_contact_name: "Sam",
  value: 2000,
  probability: 5,
  expected_revenue: 100,
  close_date: "2020-04-03",
  stage: "new",
  position: 0,
};

it("adds the first deal in the chosen column", async () => {
  mockApi({ "GET /meta": META, "GET /deals": [], "GET /contacts": [], "GET /organizations": [] });
  renderApp(<Pipeline />);
  await screen.findByText("No deals yet. Add the first one.");
  expect(screen.getByTestId("board-value").textContent).toBe("$0");
  await user().click(screen.getByRole("button", { name: "Add deal to Proposal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  expect(await within(dialog).findByLabelText("Stage")).toHaveProperty("value", "proposal");
  expect(within(dialog).getByLabelText("Probability")).toHaveProperty("value", "40");
});

// dnd-kit reads native rectangles to locate the column under the dragged card.
// jsdom returns zero-sized rectangles, so give each column its own position.
function measureBoard() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const column = this.closest("section");
    const stage = column?.getAttribute("aria-label")?.toLowerCase() as Stage;
    const left = Math.max(0, STAGES.indexOf(stage)) * 208;
    const isCard = this.hasAttribute("data-deal-id");
    return new DOMRect(left, 0, 200, isCard ? 100 : 500);
  });
}

it("moves a focused card to the next stage, and keeps the card there after a cancelled move", async () => {
  measureBoard();
  let current = prospect;
  const calls = mockApi({
    "GET /deals": () => ({ body: [current] }),
    "GET /meta": META,
    "POST /deals/1/move": () => {
      current = { ...prospect, stage: "qualified", probability: 20, expected_revenue: 400 };
      return { body: { deal: current, changes: { close_date: null, new_customer: null } } };
    },
  });
  renderApp(<Pipeline />);
  const operator = user();
  const card = await screen.findByRole("link", { name: /Annual support/ });
  expect(within(card).getByText("Late")).toBeTruthy();
  expect(screen.getByTestId("board-expected").textContent).toBe("$100");
  card.focus();
  await operator.keyboard("[Space]");
  await operator.keyboard("[ArrowRight]");
  const qualified = screen.getByRole("region", { name: "Qualified" });
  await screen.findByText(/moved over droppable area qualified/);
  await operator.keyboard("[Space]");
  const moved = await within(qualified).findByRole("link", { name: /Annual support/ });
  await waitFor(() => expect(screen.getByTestId("board-expected").textContent).toBe("$400"));
  moved.focus();
  await operator.keyboard("[Space]");
  await operator.keyboard("[ArrowLeft]");
  await screen.findByText(/moved over droppable area new/);
  await operator.keyboard("[Escape]");
  expect(within(qualified).getByRole("link", { name: /Annual support/ })).toBeTruthy();
  expect(calls.filter((call) => call.method === "POST")).toEqual([
    { method: "POST", path: "/deals/1/move", body: { stage: "qualified", before_deal_id: null } },
  ]);
});
