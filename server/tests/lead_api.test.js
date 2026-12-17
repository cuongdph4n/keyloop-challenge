const assert = require("node:assert");
const { after, beforeEach, describe, test } = require("node:test");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const supertest = require("supertest");
const app = require("../app");
const Lead = require("../models/lead");
const User = require("../models/user");

const api = supertest(app);
let token;
let salesperson;

const login = async () => {
  const response = await api
    .post("/api/login")
    .send({ username: "salesperson", password: "sekret" })
    .expect(200);
  return response.body.token;
};

describe("lead API", () => {
  beforeEach(async () => {
    await Lead.deleteMany({});
    await User.deleteMany({});

    salesperson = await new User({
      username: "salesperson",
      name: "Test Salesperson",
      passwordHash: await bcrypt.hash("sekret", 10),
    }).save();

    await Lead.insertMany([
      {
        customerName: "Older Lead",
        receivedAt: new Date("2026-01-01T10:00:00.000Z"),
        activities: [
          {
            note: "Email sent",
            createdAt: new Date("2026-01-01T12:00:00.000Z"),
            createdBy: salesperson._id,
          },
        ],
      },
      {
        customerName: "Newest Lead",
        receivedAt: new Date("2026-01-02T10:00:00.000Z"),
      },
    ]);

    token = await login();
  });

  test("requires authentication to read the inbox", async () => {
    await api.get("/api/leads").expect(401);
  });

  test("returns all leads newest first", async () => {
    const response = await api
      .get("/api/leads")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    assert.strictEqual(response.body.length, 2);
    assert.deepStrictEqual(
      response.body.map((lead) => lead.customerName),
      ["Newest Lead", "Older Lead"],
    );
    assert(response.body.every((lead) => lead.id && !lead._id));
  });

  test("returns full lead details and activity history", async () => {
    const lead = await Lead.findOne({ customerName: "Older Lead" });
    const response = await api
      .get(`/api/leads/${lead.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    assert.strictEqual(response.body.customerName, "Older Lead");
    assert.strictEqual(response.body.activities.length, 1);
    assert.strictEqual(response.body.activities[0].note, "Email sent");
    assert.strictEqual(
      response.body.activities[0].createdBy.username,
      "salesperson",
    );
  });

  test("persists a follow-up activity for a lead", async () => {
    const lead = await Lead.findOne({ customerName: "Newest Lead" });
    const response = await api
      .post(`/api/leads/${lead.id}/activities`)
      .set("Authorization", `Bearer ${token}`)
      .send({ note: "Called customer" })
      .expect(201);

    assert.strictEqual(response.body.activities.length, 1);
    assert.strictEqual(response.body.activities[0].note, "Called customer");
    assert.strictEqual(
      response.body.activities[0].createdBy.id,
      salesperson.id,
    );

    const persisted = await Lead.findById(lead.id);
    assert.strictEqual(persisted.activities[0].note, "Called customer");
  });

  test("rejects an empty activity", async () => {
    const lead = await Lead.findOne({});

    await api
      .post(`/api/leads/${lead.id}/activities`)
      .set("Authorization", `Bearer ${token}`)
      .send({ note: "   " })
      .expect(400, { error: "Activity note is required" });
  });

  test("returns 404 for an unknown lead", async () => {
    await api
      .get(`/api/leads/${new mongoose.Types.ObjectId()}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(404, { error: "Lead not found" });
  });
});

after(async () => {
  await mongoose.connection.close();
});
