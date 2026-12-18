const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const loginRouter = require("express").Router();
const User = require("../models/user");

loginRouter.post("/", async (request, response) => {
  const { username, password } = request.body ?? {};

  if (typeof username !== "string" || typeof password !== "string") {
    return response.status(400).json({
      error: "username and password must be strings",
    });
  }

  const normalizedUsername = username.trim();
  if (!normalizedUsername || !password) {
    return response.status(400).json({
      error: "username and password are required",
    });
  }

  const user = await User.findOne({ username: normalizedUsername });
  const passwordCorrect =
    user === null ? false : await bcrypt.compare(password, user.passwordHash);

  if (!(user && passwordCorrect)) {
    return response.status(401).json({
      error: "invalid username or password",
    });
  }

  const userForToken = {
    username: user.username,
    id: user._id,
  };

  const token = jwt.sign(userForToken, process.env.SECRET, {
    expiresIn: "10s",
  });

  response.status(200).send({
    token,
    username: user.username,
    name: user.name,
    role: user.role,
  });
});

module.exports = loginRouter;
