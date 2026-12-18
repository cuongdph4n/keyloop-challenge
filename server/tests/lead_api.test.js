const assert = require("node:assert");
const { after, before, beforeEach, describe, test } = require("node:test");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const supertest = require("supertest");
const app = require("../app");
const Lead = require("../models/lead");
const User = require("../models/user");
const { databaseIdentity } = require("../utils/config");

const api = supertest(app);
let token;
let managerToken;
let otherToken;
let salesperson;
let otherSalesperson;

const login = async (username) => {
  const response = await api
    .post("/api/login")
    .send({ username, password: "sekret" })
    .expect(200);
  return response.body.token;
};

const createUser = async (username, role) =>
  new User({
    username,
    name: `Test ${username}`,
    role,
    passwordHash: await bcrypt.hash("sekret", 10),
  }).save();

const auth = (value) => ({ Authorization: `Bearer ${value}` });

describe("lead API", () => {
  before(async () => {
    await app.locals.databaseReady;
  });

  beforeEach(async () => {
    await Lead.deleteMany({});
    await User.deleteMany({});

    salesperson = await createUser("salesperson", "salesperson");
    otherSalesperson = await createUser("other", "salesperson");
    await createUser("manager", "manager");

    await Lead.insertMany([
      {
        customerName: "Older Lead",
        receivedAt: new Date("2026-01-01T10:00:00.000Z"),
        assignedTo: salesperson._id,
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
        assignedTo: salesperson._id,
      },
      {
        customerName: "Someone Else's Lead",
        receivedAt: new Date("2026-01-03T10:00:00.000Z"),
        assignedTo: otherSalesperson._id,
      },
    ]);

    token = await login("salesperson");
    otherToken = await login("other");
    managerToken = await login("manager");
  });

  test("requires authentication to read the inbox", async () => {
    await api.get("/api/leads").expect(401);
  });

  test("rejects non-string login selectors without authenticating", async () => {
    for (const username of [
      { $regex: "^manager$" },
      { $ne: "salesperson" },
      { $in: ["manager"] },
      ["manager"],
    ]) {
      await api
        .post("/api/login")
        .send({ username, password: "sekret" })
        .expect(400, { error: "username and password must be strings" });
    }

    await api
      .post("/api/login")
      .send({ username: "manager", password: { $ne: "" } })
      .expect(400, { error: "username and password must be strings" });
  });

  test("normalizes MongoDB database identity for isolation checks", () => {
    assert.strictEqual(
      databaseIdentity(
        "mongodb+srv://first:secret@cluster.example/keyloop?retryWrites=true",
      ),
      databaseIdentity(
        "mongodb+srv://second:other@cluster.example/keyloop?appName=keyloop",
      ),
    );
    assert.notStrictEqual(
      databaseIdentity("mongodb+srv://user:secret@cluster.example/keyloop"),
      databaseIdentity(
        "mongodb+srv://user:secret@cluster.example/keyloop-test",
      ),
    );
  });

  test("returns assigned leads newest first to a salesperson", async () => {
    const response = await api
      .get("/api/leads")
      .set(auth(token))
      .expect(200);

    assert.deepStrictEqual(
      response.body.map((lead) => lead.customerName),
      ["Newest Lead", "Older Lead"],
    );
    assert(response.body.every((lead) => lead.id && !lead._id));
  });

  test("returns every lead to a manager", async () => {
    const response = await api
      .get("/api/leads")
      .set(auth(managerToken))
      .expect(200);

    assert.strictEqual(response.body.length, 3);
  });

  test("hides leads assigned to another salesperson", async () => {
    const lead = await Lead.findOne({ customerName: "Someone Else's Lead" });

    await api.get(`/api/leads/${lead.id}`).set(auth(token)).expect(404);
    await api
      .post(`/api/leads/${lead.id}/activities`)
      .set(auth(token))
      .send({ note: "Sneaky" })
      .expect(404);
  });

  test("a salesperson loses access after a lead is reassigned", async () => {
    const lead = await Lead.findOne({ customerName: "Newest Lead" });

    await api
      .patch(`/api/leads/${lead.id}/assignee`)
      .set(auth(managerToken))
      .send({ assignedTo: otherSalesperson.id })
      .expect(200);

    await api.get(`/api/leads/${lead.id}`).set(auth(token)).expect(404);
    await api
      .post(`/api/leads/${lead.id}/activities`)
      .set(auth(token))
      .send({ note: "Stale salesperson session" })
      .expect(404);

    const persisted = await Lead.findById(lead.id);
    assert.strictEqual(persisted.activities.length, 0);
  });

  test("returns full lead details and activity history", async () => {
    const lead = await Lead.findOne({ customerName: "Older Lead" });
    const response = await api
      .get(`/api/leads/${lead.id}`)
      .set(auth(token))
      .expect(200);

    assert.strictEqual(response.body.customerName, "Older Lead");
    assert.strictEqual(response.body.activities.length, 1);
    assert.strictEqual(response.body.activities[0].note, "Email sent");
    assert.strictEqual(
      response.body.activities[0].createdBy.username,
      "salesperson",
    );
    assert.deepStrictEqual(response.body.allowedTransitions, [
      { status: "contacted", noteRequired: false },
      { status: "closed", noteRequired: true },
    ]);
  });

  test("persists a follow-up activity for a lead", async () => {
    const lead = await Lead.findOne({ customerName: "Newest Lead" });
    const response = await api
      .post(`/api/leads/${lead.id}/activities`)
      .set(auth(token))
      .send({ note: "Called customer" })
      .expect(201);

    assert.strictEqual(response.body.activities.length, 1);
    assert.strictEqual(response.body.activities[0].note, "Called customer");
    assert.strictEqual(
      response.body.activities[0].createdBy.id,
      salesperson.id,
    );
    assert.strictEqual(response.body.status, "new");

    const persisted = await Lead.findById(lead.id);
    assert.strictEqual(persisted.activities[0].note, "Called customer");
  });

  test("rejects an empty activity", async () => {
    const lead = await Lead.findOne({ customerName: "Newest Lead" });

    await api
      .post(`/api/leads/${lead.id}/activities`)
      .set(auth(token))
      .send({ note: "   " })
      .expect(400, { error: "Activity note is required" });
  });

  test("returns 404 for an unknown lead", async () => {
    await api
      .get(`/api/leads/${new mongoose.Types.ObjectId()}`)
      .set(auth(token))
      .expect(404, { error: "Lead not found" });
  });

  describe("stage changes", () => {
    const move = (lead, body, bearer = token) =>
      api
        .post(`/api/leads/${lead.id}/activities`)
        .set(auth(bearer))
        .send(body);

    test("moves forward one stage without a note when contacting", async () => {
      const lead = await Lead.findOne({ customerName: "Newest Lead" });
      const response = await move(lead, { status: "contacted" }).expect(201);

      assert.strictEqual(response.body.status, "contacted");
      assert.strictEqual(response.body.activities[0].fromStatus, "new");
      assert.strictEqual(response.body.activities[0].toStatus, "contacted");
    });

    test("requires a note to qualify or close", async () => {
      const lead = await Lead.findOne({ customerName: "Newest Lead" });
      await Lead.findByIdAndUpdate(lead.id, { status: "contacted" });

      await move(lead, { status: "qualified" }).expect(400, {
        error: "A note is required when moving a lead to qualified",
      });
      await move(lead, { status: "closed", note: " " }).expect(400);

      const response = await move(lead, {
        status: "qualified",
        note: "Budget confirmed",
      }).expect(201);
      assert.strictEqual(response.body.status, "qualified");
    });

    test("rejects skipping a stage", async () => {
      const lead = await Lead.findOne({ customerName: "Newest Lead" });

      await move(lead, { status: "qualified", note: "Skipping" }).expect(400, {
        error: "Cannot move a lead from new to qualified",
      });
      assert.strictEqual((await Lead.findById(lead.id)).status, "new");
    });

    test("allows closing from any open stage but not reopening", async () => {
      const lead = await Lead.findOne({ customerName: "Newest Lead" });

      await move(lead, { status: "closed", note: "Lost to competitor" }).expect(
        201,
      );
      await move(lead, { status: "new", note: "Reopen" }).expect(400);
      await move(lead, { status: "contacted" }).expect(400);
    });

    test("only the assigned salesperson can change a stage", async () => {
      const lead = await Lead.findOne({ customerName: "Newest Lead" });

      await move(lead, { status: "contacted" }, otherToken).expect(404);
      await move(lead, { status: "contacted" }, managerToken).expect(403);
    });
  });

  describe("manager actions", () => {
    test("creates and assigns a lead", async () => {
      const response = await api
        .post("/api/leads")
        .set(auth(managerToken))
        .send({
          customerName: "Jamie Lee",
          vehicleInterest: "Volvo EX30",
          assignedTo: otherSalesperson.id,
        })
        .expect(201);

      assert.strictEqual(response.body.status, "new");
      assert.strictEqual(response.body.assignedTo.username, "other");

      const inbox = await api.get("/api/leads").set(auth(otherToken));
      assert(inbox.body.some((lead) => lead.customerName === "Jamie Lee"));
    });

    test("validates the new lead and its assignee", async () => {
      await api
        .post("/api/leads")
        .set(auth(managerToken))
        .send({ vehicleInterest: "No name" })
        .expect(400);

      const manager = await User.findOne({ username: "manager" });
      await api
        .post("/api/leads")
        .set(auth(managerToken))
        .send({ customerName: "Jamie Lee", assignedTo: manager.id })
        .expect(400, { error: "Assignee must be a salesperson" });
    });

    test("only managers can create or reassign leads", async () => {
      await api
        .post("/api/leads")
        .set(auth(token))
        .send({ customerName: "Nope" })
        .expect(403);

      const lead = await Lead.findOne({ customerName: "Newest Lead" });
      await api
        .patch(`/api/leads/${lead.id}/assignee`)
        .set(auth(token))
        .send({ assignedTo: otherSalesperson.id })
        .expect(403);

      const response = await api
        .patch(`/api/leads/${lead.id}/assignee`)
        .set(auth(managerToken))
        .send({ assignedTo: otherSalesperson.id })
        .expect(200);
      assert.strictEqual(response.body.assignedTo.username, "other");
    });

    test("lists salespeople for assignment", async () => {
      const response = await api
        .get("/api/users/salespeople")
        .set(auth(managerToken))
        .expect(200);

      assert.deepStrictEqual(
        response.body.map((user) => user.username).sort(),
        ["other", "salesperson"],
      );
      await api.get("/api/users/salespeople").set(auth(token)).expect(403);
    });
  });
});

after(async () => {
  await mongoose.connection.close();
});
