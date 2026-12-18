require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const config = require("./utils/config");
const logger = require("./utils/logger");
const middleware = require("./utils/middleware");
const leadsRouter = require("./controllers/leads");
const loginRouter = require("./controllers/login");
const usersRouter = require("./controllers/users");
const path = require("path");

mongoose.set("sanitizeFilter", true);

const app = express();

const mongoUrl = config.MONGODB_URI;

const databaseReady = mongoose.connect(mongoUrl, {
  family: 4,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 15000,
  bufferCommands: false,
});

app.locals.databaseReady = databaseReady;

databaseReady
  .then(() => {
    logger.info("connected to MongoDB");
  })
  .catch((error) => {
    logger.info("error connecting to MongoDB:", error.message);
  });

app.use(express.json());
app.use(middleware.requestLogger);

app.use("/api", middleware.tokenValidator);

app.use("/api/leads", leadsRouter);
app.use("/api/login", loginRouter);
app.use("/api/users", usersRouter);

if (process.env.NODE_ENV === "test") {
  const testingRouter = require("./controllers/testing");
  app.use("/api/testing", testingRouter);
}

app.use("/api", middleware.unknownEndpoint);

if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../client/dist")));
  app.get("/{*splat}", (_, res) => {
    res.sendFile(path.join(__dirname, "../client/dist/index.html"));
  });
}

app.use(middleware.unknownEndpoint);
app.use(middleware.errorHandler);

module.exports = app;
