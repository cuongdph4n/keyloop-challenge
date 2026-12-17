import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import LeadInbox from "./LeadInbox";
import leadService from "../services/leads";

vi.mock("../services/leads", () => ({
  default: {
    getAll: vi.fn(),
  },
}));

test("renders leads and links to their details", async () => {
  leadService.getAll.mockResolvedValue([
    {
      id: "lead-1",
      customerName: "Alex Morgan",
      email: "alex@example.com",
      vehicleInterest: "2026 Polestar 2",
      receivedAt: "2026-12-17T08:30:00.000Z",
      status: "new",
    },
  ]);

  render(
    <MemoryRouter>
      <LeadInbox />
    </MemoryRouter>,
  );

  expect(await screen.findByText("Alex Morgan")).toBeInTheDocument();
  expect(screen.getByText("2026 Polestar 2")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "View Alex Morgan's lead" }),
  ).toHaveAttribute("href", "/leads/lead-1");
});
