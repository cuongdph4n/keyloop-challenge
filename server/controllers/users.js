const usersRouter = require("express").Router();
const User = require("../models/user");
const middleware = require("../utils/middleware");

usersRouter.get(
  "/salespeople",
  middleware.userExtractor,
  middleware.requireRole("manager"),
  async (_request, response) => {
    const salespeople = await User.find({ role: "salesperson" }).sort({
      name: 1,
    });

    response.json(salespeople);
  },
);

module.exports = usersRouter;
