require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Lead = require("../models/lead");
const User = require("../models/user");
const config = require("../utils/config");

const demoUsers = [
  {
    username: "manager",
    name: "Demo Manager",
    role: "manager",
    password: process.env.SEED_MANAGER_PASSWORD,
  },
  {
    username: "sales1",
    name: "Demo Salesperson 1",
    role: "salesperson",
    password: process.env.SEED_SALES1_PASSWORD,
  },
  {
    username: "sales2",
    name: "Demo Salesperson 2",
    role: "salesperson",
    password: process.env.SEED_SALES2_PASSWORD,
  },
];

if (process.env.NODE_ENV === "production") {
  throw new Error("Demo seed data cannot be installed in production");
}

const missingPassword = demoUsers.find(
  ({ password }) =>
    !password ||
    password.length < 12 ||
    /replace|change[-_ ]?me|example/i.test(password),
);
if (missingPassword) {
  throw new Error(
    `A unique password of at least 12 characters is required for ${missingPassword.username}`,
  );
}

if (new Set(demoUsers.map(({ password }) => password)).size !== demoUsers.length) {
  throw new Error("Each seeded demo account must use a unique password");
}

const sampleLeads = [
  {
    customerName: "Alex Morgan",
    email: "alex.morgan@example.com",
    phone: "+44 7700 900123",
    vehicleInterest: "2026 Polestar 2",
    message: "Please contact me about a test drive this Saturday.",
    source: "dealership-website",
    receivedAt: new Date("2026-12-17T08:30:00.000Z"),
    status: "new",
    assignee: "sales1",
  },
  {
    customerName: "Sam Taylor",
    email: "sam.taylor@example.com",
    phone: "+44 7700 900456",
    vehicleInterest: "2025 Volvo XC40",
    message: "I would like a finance quote.",
    source: "dealership-website",
    receivedAt: new Date("2026-12-16T14:15:00.000Z"),
    status: "contacted",
    assignee: "sales2",
  },
];

const seed = async () => {
  await mongoose.connect(config.MONGODB_URI, { family: 4 });

  const usersByUsername = {};
  for (const demoUser of demoUsers) {
    const { password, ...userDetails } = demoUser;
    const passwordHash = await bcrypt.hash(password, 12);
    usersByUsername[demoUser.username] = await User.findOneAndUpdate(
      { username: demoUser.username },
      { ...userDetails, passwordHash },
      {
        upsert: true,
        returnDocument: "after",
        setDefaultsOnInsert: true,
      },
    );
  }

  for (const { assignee, ...sampleLead } of sampleLeads) {
    await Lead.findOneAndUpdate(
      { email: sampleLead.email },
      {
        $setOnInsert: {
          ...sampleLead,
          assignedTo: usersByUsername[assignee]._id,
        },
      },
      { upsert: true, returnDocument: "after" },
    );
  }

  console.log("Seeded demo users (manager, sales1, sales2) and sample leads");
};

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
