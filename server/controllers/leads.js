const leadsRouter = require("express").Router();
const Lead = require("../models/lead");
const middleware = require("../utils/middleware");

const populateActivities = (query) =>
  query.populate("activities.createdBy", { username: 1, name: 1 });

const sortActivities = (lead) => {
  lead.activities.sort(
    (first, second) =>
      first.createdAt.getTime() - second.createdAt.getTime(),
  );
  return lead;
};

leadsRouter.get("/", async (_request, response) => {
  const leads = await Lead.find({})
    .sort({ receivedAt: -1, createdAt: -1 })
    .populate("assignedTo", { username: 1, name: 1 });

  response.json(leads);
});

leadsRouter.get("/:id", middleware.leadExtractor, async (request, response) => {
  const lead = await populateActivities(
    Lead.findById(request.lead.id),
  ).populate("assignedTo", { username: 1, name: 1 });

  response.json(sortActivities(lead));
});

leadsRouter.post(
  "/:id/activities",
  middleware.userExtractor,
  middleware.leadExtractor,
  async (request, response) => {
    const note = request.body.note?.trim();

    if (!note) {
      return response.status(400).json({ error: "Activity note is required" });
    }

    const lead = await populateActivities(
      Lead.findByIdAndUpdate(
        request.lead.id,
        {
          $push: {
            activities: {
              note,
              createdAt: new Date(),
              createdBy: request.user._id,
            },
          },
        },
        { new: true, runValidators: true },
      ),
    ).populate("assignedTo", { username: 1, name: 1 });

    response.status(201).json(sortActivities(lead));
  },
);

module.exports = leadsRouter;
