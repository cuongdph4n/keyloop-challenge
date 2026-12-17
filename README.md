# Keyloop Sales Lead Management Tool

The first version of the Sales Lead Management Tool implements a protected lead inbox, lead detail view, chronological follow-up history, and persisted activity logging. It uses the supplied React and Express baseline as an architectural starting point rather than retaining its Blog domain.

The implementation plan is in [`docs/plan.md`](docs/plan.md), the first-version scope is in [`docs/version-1.md`](docs/version-1.md), and the challenge requirements are in [`docs/requiments.md`](docs/requiments.md).

## Stack

- React 19, Vite, React Router, and Material UI
- Express 5 and Mongoose
- JWT authentication
- Vitest and Testing Library for client tests
- Node's test runner and Supertest for API tests

## Structure

- `client/` — React application
- `server/` — Express API and MongoDB models
- `docs/` — requirements, planning, and version documentation

## Setup

1. Install Node.js 22 or later and MongoDB.
2. Install dependencies:

   ```shell
   npm ci
   npm ci --prefix client
   npm ci --prefix server
   ```

3. Copy `server/.env.example` to `server/.env` and replace the JWT secret and database URLs.
4. Seed a controlled demo salesperson and representative leads:

   ```shell
   npm run seed --prefix server
   ```

The application assumes lead ingestion already exists upstream. The seed command is only an idempotent local/demo convenience and does not expose a lead-creation endpoint.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Run client and server in development mode |
| `npm run build` | Build the client |
| `npm start` | Run the server in production mode |
| `npm run lint` | Lint the client |
| `npm test` | Run server and client tests |
| `npm run test:server` | Run API tests |
| `npm run test:client` | Run client tests |
| `npm run seed --prefix server` | Create/update the local demo salesperson and sample leads |

## Authentication

The first version does not expose public registration. Use the `SEED_USERNAME` and `SEED_PASSWORD` values from `server/.env` to sign in after running the seed command.

## API

All lead endpoints require a bearer token:

- `GET /api/leads`
- `GET /api/leads/:id`
- `POST /api/leads/:id/activities`

`POST /api/login` accepts `username` and `password`.
