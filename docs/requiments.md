
# Keyloop Challenge Requirements

## Scenario C: Sales Lead Management Tool

### Domain

Demand

### Task

Build a lightweight Sales Lead Management Tool to help salespeople manage and track incoming leads from the dealership's website.

### Core Requirements

1. **Lead Inbox:** Display a list of all incoming sales leads.
2. **Lead Details View:** Clicking a lead must show its full details and a chronological log of all follow-up activities.
3. **Activity Logging:** Provide an interface for a salesperson to log a new follow-up activity for a lead, such as "Called customer", and persist it for future viewing.

## Required Documents

Produce a **System Design Document** that outlines the architectural plan. You are free to choose the format, for example Markdown, PDF, or a diagram.

The document must include:

- An architecture diagram.
- A brief description of each component's role.
- An explanation of the data flow.
- A list of the chosen technologies with justifications.
- Your strategy for observability, including logging and metrics tracing.
- A dedicated section describing how GenAI was used to assist in the design phase.

## Required Deliverables

1. **System Design Document:** Your architectural plan.
2. **Working Code:** A Git repository containing the chosen service implementation. It must include:
   - A `README.md` with clear instructions for building, running, and testing the application.
   - A dedicated section in the `README.md` describing the GenAI collaboration narrative:
     - The high-level strategy for guiding the AI.
     - The process followed to verify and refine its output.
     - The level of output quality.
     - How the output improved the final quality of the code.
   - A suite of tests that validate the core business logic.
