const mongoose = require("mongoose");
const { STAGES, allowedTransitions } = require("../utils/leadStages");

const activitySchema = new mongoose.Schema(
  {
    // Optional only for a stage change that does not require a note.
    note: { type: String, trim: true, maxlength: 1000, default: "" },
    fromStatus: { type: String, enum: STAGES },
    toStatus: { type: String, enum: STAGES },
    createdAt: { type: Date, default: Date.now, required: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: false },
);

const leadSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true },
    email: { type: String, trim: true },
    phone: { type: String, trim: true },
    vehicleInterest: { type: String, trim: true },
    message: { type: String, trim: true },
    source: { type: String, default: "dealership-website", trim: true },
    receivedAt: { type: Date, default: Date.now, required: true },
    status: {
      type: String,
      enum: STAGES,
      default: "new",
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    activities: { type: [activitySchema], default: [] },
  },
  { timestamps: true },
);

const serializeId = (_document, returnedObject) => {
  returnedObject.id = returnedObject._id.toString();
  delete returnedObject._id;
  delete returnedObject.__v;
};

activitySchema.set("toJSON", { transform: serializeId });
leadSchema.set("toJSON", {
  transform: (document, returnedObject) => {
    serializeId(document, returnedObject);
    returnedObject.allowedTransitions = allowedTransitions(
      returnedObject.status,
    );
  },
});

module.exports = mongoose.model("Lead", leadSchema);
