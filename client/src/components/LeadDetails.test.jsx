import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi } from "vitest";
import LeadDetails from "./LeadDetails";
import leadService from "../services/leads";

vi.mock("../services/leads", () => ({
  default: {
    getById: vi.fn(),
    addActivity: vi.fn(),
    getSalespeople: vi.fn(),
  },
}));

const lead = {
  id: "lead-1",
  customerName: "Alex Morgan",
  status: "new",
  source: "dealership-website",
  receivedAt: "2026-12-17T08:30:00.000Z",
  activities: [],
  allowedTransitions: [
    { status: "contacted", noteRequired: false },
    { status: "closed", noteRequired: true },
  ],
};

const renderDetails = () => {
  leadService.getById.mockResolvedValue(lead);
  render(
    <MemoryRouter initialEntries={["/leads/lead-1"]}>
      <Routes>
        <Route
          path="/leads/:id"
          element={<LeadDetails user={{ role: "salesperson" }} />}
        />
      </Routes>
    </MemoryRouter>,
  );
};

test("only offers allowed stages and adapts the note requirement", async () => {
  const user = userEvent.setup();
  renderDetails();

  await user.click(await screen.findByRole("combobox", { name: "Stage" }));
  expect(
    screen.getByRole("option", { name: "contacted" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("option", { name: "closed" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("option", { name: /Move to qualified/ }),
  ).not.toBeInTheDocument();

  await user.click(screen.getByRole("option", { name: "contacted" }));
  expect(screen.getByLabelText(/Note \(optional\)/)).not.toBeRequired();

  await user.click(screen.getByRole("combobox", { name: "Stage" }));
  await user.click(screen.getByRole("option", { name: "closed" }));
  expect(screen.getByLabelText(/Note \(required\)/)).toBeRequired();
});

test("submits a stage change with its note", async () => {
  const user = userEvent.setup();
  leadService.addActivity.mockResolvedValue({ ...lead, status: "contacted" });
  renderDetails();

  await user.click(await screen.findByRole("combobox", { name: "Stage" }));
  await user.click(screen.getByRole("option", { name: "contacted" }));
  await user.type(screen.getByLabelText(/Note/), "Called customer");
  await user.click(screen.getByRole("button", { name: "Move to contacted" }));
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Move to contacted",
    }),
  );

  expect(leadService.addActivity).toHaveBeenCalledWith("lead-1", {
    note: "Called customer",
    status: "contacted",
  });
});

test("shows a closed lead's manager assignment as read-only", async () => {
  leadService.getById.mockResolvedValue({
    ...lead,
    status: "closed",
    assignedTo: { id: "sales-1", name: "Demo Salesperson" },
  });

  render(
    <MemoryRouter initialEntries={["/leads/lead-1"]}>
      <Routes>
        <Route
          path="/leads/:id"
          element={<LeadDetails user={{ role: "manager" }} />}
        />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText(/Demo Salesperson/)).toBeInTheDocument();
  expect(
    screen.queryByRole("combobox", { name: "Assigned to" }),
  ).not.toBeInTheDocument();
});
