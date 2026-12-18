const leadsRouter = require("express").Router();
const Lead = require("../models/lead");
const User = require("../models/user");
const middleware = require("../utils/middleware");
const { nextStages, isNoteRequired } = require("../utils/leadStages");

const userFields = { username: 1, name: 1 };

const populateLead = (query) =>
  query
    .populate("activities.createdBy", userFields)
    .populate("assignedTo", userFields);

const sortActivities = (lead) => {
  lead.activities.sort(
    (first, second) => first.createdAt.getTime() - second.createdAt.getTime(),
  );
  return lead;
};

const findSalesperson = (id) => User.findOne({ _id: id, role: "salesperson" });

leadsRouter.use(middleware.userExtractor);

leadsRouter.get("/", async (request, response) => {
  const filter =
    request.user.role === "manager" ? {} : { assignedTo: request.user._id };
  const leads = await Lead.find(filter)
    .sort({ receivedAt: -1, createdAt: -1 })
    .populate("assignedTo", userFields);

  response.json(leads);
});

leadsRouter.post(
  "/",
  middleware.requireRole("manager"),
  async (request, response) => {
    const { customerName, email, phone, vehicleInterest, message, assignedTo } =
      request.body;

    if (assignedTo && !(await findSalesperson(assignedTo))) {
      return response
        .status(400)
        .json({ error: "Assignee must be a salesperson" });
    }

    const lead = await new Lead({
      customerName,
      email,
      phone,
      vehicleInterest,
      message,
      assignedTo: assignedTo || undefined,
    }).save();

    response.status(201).json(await populateLead(Lead.findById(lead.id)));
  },
);

leadsRouter.get("/:id", middleware.leadExtractor, async (request, response) => {
  const lead = await populateLead(Lead.findById(request.lead.id));

  response.json(sortActivities(lead));
});

leadsRouter.patch(
  "/:id/assignee",
  middleware.requireRole("manager"),
  middleware.leadExtractor,
  async (request, response) => {
    const { assignedTo } = request.body;

    if (assignedTo && !(await findSalesperson(assignedTo))) {
      return response
        .status(400)
        .json({ error: "Assignee must be a salesperson" });
    }

    const lead = await populateLead(
      Lead.findByIdAndUpdate(
        request.lead.id,
        { assignedTo: assignedTo || null },
        { new: true },
      ),
    );

    response.json(sortActivities(lead));
  },
);

leadsRouter.post(
  "/:id/activities",
  middleware.requireRole("salesperson"),
  middleware.leadExtractor,
  async (request, response) => {
    const note = request.body.note?.trim() ?? "";
    const currentStatus = request.lead.status;
    const targetStatus = request.body.status;
    const isTransition =
      targetStatus !== undefined && targetStatus !== currentStatus;

    if (isTransition) {
      if (!nextStages(currentStatus).includes(targetStatus)) {
        return response.status(400).json({
          error: `Cannot move a lead from ${currentStatus} to ${targetStatus}`,
        });
      }
      if (isNoteRequired(targetStatus) && !note) {
        return response.status(400).json({
          error: `A note is required when moving a lead to ${targetStatus}`,
        });
      }
    } else if (!note) {
      return response.status(400).json({ error: "Activity note is required" });
    }

    const activity = {
      note,
      createdAt: new Date(),
      createdBy: request.user._id,
      ...(isTransition && {
        fromStatus: currentStatus,
        toStatus: targetStatus,
      }),
    };

    // Matching on the status read above rejects concurrent stage changes.
    const filter = { _id: request.lead.id };
    const update = { $push: { activities: activity } };
    if (isTransition) {
      filter.status = currentStatus;
      update.$set = { status: targetStatus };
    }

    const lead = await populateLead(
      Lead.findOneAndUpdate(filter, update, {
        new: true,
        runValidators: true,
      }),
    );

    if (!lead) {
      return response.status(409).json({
        error: "This lead was updated by someone else. Reload and try again.",
      });
    }

    response.status(201).json(sortActivities(lead));
  },
);

module.exports = leadsRouter;
