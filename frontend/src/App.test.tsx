import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { App, queryClient } from "./App";
import { META, mockApi, user } from "./test-utils";

it("can navigate to the organization directory when dashboard figures fail to load", async () => {
  mockApi({
    "GET /meta": META,
    "GET /dashboard": () => ({ status: 500, body: { detail: "Unable to read figures." } }),
    "GET /organizations": [],
  });
  const view = render(<App />);
  try {
    await screen.findByRole("heading", { name: "Dashboard" });
    await screen.findByText("Couldn't load this.");
    const directory = screen.getByRole("link", { name: "Organizations" });
    await user().click(directory);
    await screen.findByText("No organizations yet. Add the first one.");
    expect(directory.getAttribute("aria-current")).toBe("page");
    expect(window.location.pathname).toBe("/organizations");
  } finally {
    view.unmount();
    queryClient.clear();
  }
});
