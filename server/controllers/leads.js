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
  if (!lead) return null;

  lead.activities.sort(
    (first, second) => first.createdAt.getTime() - second.createdAt.getTime(),
  );
  return lead;
};

const findSalesperson = (id) => User.findOne({ _id: id, role: "salesperson" });

const visibleLeadFilter = (request) => ({
  _id: request.params.id,
  ...(request.user.role === "salesperson" && {
    assignedTo: request.user._id,
  }),
});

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
      request.body ?? {};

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
  const lead = await populateLead(Lead.findOne(visibleLeadFilter(request)));

  if (!lead) {
    return response.status(404).json({ error: "Lead not found" });
  }

  response.json(sortActivities(lead));
});

leadsRouter.patch(
  "/:id/assignee",
  middleware.requireRole("manager"),
  middleware.leadExtractor,
  async (request, response) => {
    const { assignedTo } = request.body ?? {};

    if (assignedTo && !(await findSalesperson(assignedTo))) {
      return response
        .status(400)
        .json({ error: "Assignee must be a salesperson" });
    }

    const lead = await populateLead(
      Lead.findByIdAndUpdate(
        request.lead.id,
        { assignedTo: assignedTo || null },
        { returnDocument: "after" },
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
    const body = request.body ?? {};
    const note =
      typeof body.note === "string" ? body.note.trim() : "";
    const currentStatus = request.lead.status;
    const targetStatus = body.status;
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

    // Recheck ownership and the observed stage in the atomic write.
    const filter = {
      _id: request.lead.id,
      assignedTo: request.user._id,
      status: currentStatus,
    };
    const update = { $push: { activities: activity } };
    if (isTransition) {
      update.$set = { status: targetStatus };
    }

    const lead = await populateLead(
      Lead.findOneAndUpdate(filter, update, {
        returnDocument: "after",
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
