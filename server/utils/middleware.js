const { randomUUID } = require("node:crypto");
const { expressjwt } = require("express-jwt");
const logger = require("./logger");
const User = require("../models/user");
const Lead = require("../models/lead");

const requestLogger = (request, response, next) => {
  const startedAt = process.hrtime.bigint();
  const requestId = request.get("x-request-id") || randomUUID();
  request.id = requestId;
  response.set("x-request-id", requestId);

  response.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    logger.info(
      JSON.stringify({
        requestId,
        method: request.method,
        path: request.path,
        status: response.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
      }),
    );
  });

  next();
};

const unknownEndpoint = (_request, response) => {
  response.status(404).send({ error: "unknown endpoint" });
};

const errorHandler = (error, _request, response, next) => {
  logger.error(error.message);

  if (error.name === "CastError") {
    return response.status(400).send({ error: "malformatted id" });
  } else if (error.name === "ValidationError") {
    return response.status(400).json({ error: error.message });
  } else if (
    error.name === "MongoServerError" &&
    error.message.includes("E11000 duplicate key error")
  ) {
    return response
      .status(400)
      .json({ error: "expected `username` to be unique" });
  } else if (error.name === "UnauthorizedError") {
    return response.status(401).json({ error: error.message });
  } else if (
    error.name === "MongooseServerSelectionError" ||
    error.name === "MongoNotConnectedError" ||
    error.name === "MongoNetworkTimeoutError" ||
    error.name === "MongoServerSelectionError"
  ) {
    return response.status(503).json({
      error: "The database is temporarily unavailable. Please try again.",
    });
  }

  next(error);
};

const tokenValidator = expressjwt({
  secret: process.env.SECRET,
  algorithms: ["HS256"],
}).unless({
  path: [
    "/api/login",
    { url: "/api/testing/reset", methods: ["POST"] },
  ],
});

const userExtractor = async (request, response, next) => {
  const userId = request.auth.id;
  if (!userId) {
    return response.status(401).json({ error: "token invalid" });
  }

  const user = await User.findById(userId);
  if (!user) {
    return response.status(400).json({ error: "userId missing or not valid" });
  }

  request.user = user;
  next();
};

const requireRole = (role) => (request, response, next) => {
  if (request.user.role !== role) {
    return response.status(403).json({ error: "Forbidden" });
  }
  next();
};

// Salespeople can only reach leads assigned to them; others look missing.
const leadExtractor = async (request, response, next) => {
  const lead = await Lead.findById(request.params.id);
  const visible =
    lead &&
    (request.user.role === "manager" ||
      lead.assignedTo?.equals(request.user._id));

  if (!visible) {
    return response.status(404).json({ error: "Lead not found" });
  }

  request.lead = lead;
  next();
};

module.exports = {
  requestLogger,
  unknownEndpoint,
  errorHandler,
  tokenValidator,
  userExtractor,
  requireRole,
  leadExtractor,
};
