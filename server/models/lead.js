const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 1000,
    },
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
      enum: ["new", "contacted", "qualified", "closed"],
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
leadSchema.set("toJSON", { transform: serializeId });

module.exports = mongoose.model("Lead", leadSchema);
