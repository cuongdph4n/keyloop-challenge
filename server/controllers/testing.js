const router = require("express").Router();
const Lead = require("../models/lead");
const User = require("../models/user");

router.post("/reset", async (_request, response) => {
  await Lead.deleteMany({});
  await User.deleteMany({});

  response.status(204).end();
});

module.exports = router;
