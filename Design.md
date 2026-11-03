Design.md: Contracts REST API

## 1. Database Schema

All primary keys and foreign keys are `UUID` (v4, default `uuid_generate_v4()` from the `uuid-ossp` extension). All timestamps are stored as `TIMESTAMP` (UTC). `NUMERIC(p,s)` is used for every monetary column (see Section 4).

### 1.1 PROFILE (`profile`)

Holds both clients and contractors; the `type` column distinguishes the two.

| Column       | Type                         | Constraints                                       |
| ------------ | ---------------------------- | ------------------------------------------------- |
| id           | UUID                         | Primary Key, default `uuid_generate_v4()`         |
| userName     | VARCHAR                      | NOT NULL, UNIQUE                                  |
| passwordHash | VARCHAR                      | NOT NULL (argon2 hash)                            |
| firstName    | VARCHAR                      | NOT NULL                                          |
| lastName     | VARCHAR                      | NOT NULL                                          |
| profession   | VARCHAR                      | NULL (contractors use this; optional for clients) |
| type         | ENUM('client', 'contractor') | NOT NULL                                          |
| balance      | NUMERIC(12,2)                | NOT NULL, DEFAULT 0, CHECK (balance >= 0)         |
| isAdmin      | BOOLEAN                      | NOT NULL, DEFAULT false                           |
| createdAt    | TIMESTAMP                    | NOT NULL, DEFAULT now()                           |
| updatedAt    | TIMESTAMP                    | NOT NULL, DEFAULT now(), updated on write         |

**Keys**

- Primary Key: `id`
- Unique: `userName`

`isAdmin` is not settable through the API; admins are flagged directly in the database.

### 1.2 CONTRACT (`contracts`)

A contract links one client to one contractor.

| Column       | Type                                    | Constraints                               |
| ------------ | --------------------------------------- | ----------------------------------------- |
| id           | UUID                                    | Primary Key, default `uuid_generate_v4()` |
| terms        | TEXT                                    | NOT NULL                                  |
| status       | ENUM('new', 'in_progress', 'terminated') | NOT NULL, DEFAULT 'new'                   |
| clientId     | UUID                                    | NOT NULL, Foreign Key -> PROFILE(id)      |
| contractorId | UUID                                    | NOT NULL, Foreign Key -> PROFILE(id)      |
| createdAt    | TIMESTAMP                               | NOT NULL, DEFAULT now()                   |
| updatedAt    | TIMESTAMP                               | NOT NULL, DEFAULT now(), updated on write |

**Keys**

- Primary Key: `id`
- Foreign Key: `clientId` -> `PROFILE(id)`
- Foreign Key: `contractorId` -> `PROFILE(id)`

A contract is **active** when its status is `in_progress`.

### 1.3 JOB (`job`)

A unit of work and its price, belonging to one contract.

| Column      | Type         | Constraints                               |
| ----------- | ------------ | ----------------------------------------- |
| id          | UUID         | Primary Key, default `uuid_generate_v4()` |
| description | TEXT         | NOT NULL                                  |
| price       | NUMERIC(8,2) | NOT NULL, CHECK (price > 0)               |
| paid        | BOOLEAN      | NOT NULL, DEFAULT false                   |
| paymentDate | TIMESTAMP    | NULL (set when `paid` becomes true)       |
| contractId  | UUID         | NOT NULL, Foreign Key -> CONTRACT(id)     |
| createdAt   | TIMESTAMP    | NOT NULL, DEFAULT now()                   |
| updatedAt   | TIMESTAMP    | NOT NULL, DEFAULT now(), updated on write |

**Keys**

- Primary Key: `id`
- Foreign Key: `contractId` -> `CONTRACT(id)`

### 1.4 PAYMENTS (`payments`)

An append-only record of money moving between two profiles for a given job.

| Column     | Type                        | Constraints                               |
| ---------- | --------------------------- | ----------------------------------------- |
| id         | UUID                        | Primary Key, default `uuid_generate_v4()` |
| payerId    | UUID                        | NOT NULL, Foreign Key -> PROFILE(id)      |
| receiverId | UUID                        | NOT NULL, Foreign Key -> PROFILE(id)      |
| jobId      | UUID                        | NOT NULL, Foreign Key -> JOB(id)          |
| amount     | NUMERIC(8,2)                | NOT NULL, CHECK (amount > 0)              |
| status     | ENUM('completed', 'failed') | NOT NULL, no default                      |
| createdAt  | TIMESTAMP                   | NOT NULL, DEFAULT now()                   |

**Keys**

- Primary Key: `id`
- Foreign Key: `payerId` -> `PROFILE(id)`
- Foreign Key: `receiverId` -> `PROFILE(id)`
- Foreign Key: `jobId` -> `JOB(id)`
- Check: `payerId <> receiverId` (a profile cannot pay itself)

### 1.5 Relationships

- `PROFILE (1) -> (N) CONTRACT` twice: once as client, once as contractor
- `CONTRACT (1) -> (N) JOB`
- `JOB (1) -> (N) PAYMENTS`
- `PROFILE (1) -> (N) PAYMENTS` twice: once as payer, once as receiver

---

## 2. Endpoints

### 2.1 Conventions

**Authentication**: every endpoint except `/signup`, `/login`, `/health` and `/docs` requires `Authorization: Bearer <jwt>`. The token carries `{ sub: profileId, type }` and expires after 1 hour.

**Status codes**: `400` request fails validation (body, params or query), `401` no or invalid auth token, `403` authenticated but not allowed to perform this action, `404` resource not found (or not visible to the caller), `409` a valid request that breaks a business rule (the error `code` says which one).

**Error body**: every error response has the same shape:

```json
{
  "error": {
    "code": "STRING_CODE",
    "message": "Human readable message",
    "details": {}
  }
}
```

For validation errors (`400`), `code` is `INVALID_REQUEST` and `details` is a list of `{ "path": "string", "message": "string" }`. Unexpected errors return `500` with code `INTERNAL_ERROR`.

**Pagination**: list endpoints accept `page` (integer, min 1, default 1) and `pageSize` (integer, 1–100, default 20) and respond with:

```json
{ "items": [], "page": 1, "pageSize": 20, "total": 0 }
```

**Money**: monetary values are returned as JSON numbers. Monetary inputs must be positive and have at most 2 decimal places.

### GET /health

- **Who**: anyone (public)
- **What**: checks that the API can reach the database
- **Response** `200`: `{ "status": "ok" }`
- **Errors**: `503` `{ "status": "unavailable" }` when the database cannot be reached

### GET /docs

- **Who**: anyone (public)
- **What**: Swagger UI for the whole API. The OpenAPI spec is generated at startup from the same Zod schemas the routes use, so it cannot drift from the code. The raw spec is at `GET /docs/json` (and `/docs/yaml`)
- **Response** `200`: the Swagger UI page

### POST /signup

- **Who**: anyone (public)
- **What**: creates a new profile, client or contractor
- **Request body**:
  ```json
  {
    "userName": "string (3-30 chars)",
    "password": "string (min 8 chars)",
    "firstName": "string",
    "lastName": "string",
    "type": "client | contractor",
    "profession": "string | null (optional)"
  }
  ```
- **Response** `201`:
  ```json
  {
    "id": "uuid",
    "userName": "string",
    "firstName": "string",
    "lastName": "string",
    "profession": "string | null",
    "type": "client",
    "balance": 0,
    "createdAt": "ts"
  }
  ```
- **Errors**: `400` missing/invalid fields (including a password shorter than 8 characters), `409 USERNAME_EXISTS` username already taken

### POST /login

- **Who**: anyone (public)
- **What**: authenticates a profile and returns a JWT
- **Request body**:
  ```json
  { "userName": "string", "password": "string" }
  ```
- **Response** `200`:
  ```json
  { "token": "jwt-string", "expiresIn": 3600 }
  ```
- **Errors**: `400` malformed request, `401` wrong username or password

### GET /profile

- **Who**: the logged-in user
- **What**: returns the caller's own profile
- **Request body**: none
- **Response** `200`:
  ```json
  {
    "id": "uuid",
    "userName": "string",
    "firstName": "string",
    "lastName": "string",
    "profession": "string | null",
    "type": "client",
    "balance": "number",
    "createdAt": "ts",
    "updatedAt": "ts"
  }
  ```
- **Errors**: `401` missing/invalid token, `404` profile no longer exists

### POST /contracts

- **Who**: client
- **What**: creates a contract with a contractor; status starts at `new`
- **Request body**:
  ```json
  { "contractorId": "uuid", "terms": "string" }
  ```
- **Response** `201`:
  ```json
  {
    "id": "uuid",
    "terms": "string",
    "status": "new",
    "clientId": "uuid",
    "contractorId": "uuid",
    "createdAt": "ts",
    "updatedAt": "ts"
  }
  ```
- **Errors**: `400` missing/invalid fields, `401` not authenticated, `403` caller is not a client, `404` contractorId does not exist, `409 INVALID_CONTRACTOR` contractorId does not belong to a contractor profile

### GET /contracts/:id

- **Who**: the client or contractor on that contract
- **What**: returns one contract, only if the caller is a party to it
- **Request body**: none
- **Response** `200`: a contract object (same shape as `POST /contracts`)
- **Errors**: `400` `:id` is not a UUID, `401` not authenticated, `404` contract not found or caller is not a party to it (the two are collapsed into one status so the endpoint does not leak which contracts exist)

### GET /contracts?status=&page=&pageSize=

- **Who**: the logged-in client or contractor
- **What**: lists the caller's own contracts with the given `status`; when `status` is omitted, only active (`in_progress`) contracts are returned; paginated
- **Request body**: none
- **Response** `200`: a page of contract objects
  ```json
  { "items": [/* contract objects */], "page": 1, "pageSize": 20, "total": 0 }
  ```
- **Errors**: `400` invalid `status` or pagination query parameter, `401` not authenticated

### PATCH /contracts/:id/status

- **Who**: the client or contractor on that contract
- **What**: changes a contract's status. Allowed transitions: `new -> in_progress`, `new -> terminated`, `in_progress -> terminated`
- **Request body**:
  ```json
  { "status": "in_progress" }
  ```
- **Response** `200`:
  ```json
  { "status": "in_progress" }
  ```
- **Errors**: `400` invalid status value or `:id`, `401` not authenticated, `404` contract not found or caller is not a party, `409 INVALID_STATUS_CHANGE` transition not allowed, or the status changed concurrently

### POST /contracts/:id/jobs

- **Who**: the contract's client
- **What**: adds a job to a contract that is `new` or `in_progress`. Adding a job to a `new` contract moves it to `in_progress`
- **Request body**:
  ```json
  { "description": "string", "price": "number (> 0, max 999999.99, 2 decimals)" }
  ```
- **Response** `201`: the created job
  ```json
  {
    "id": "uuid",
    "description": "string",
    "price": "number",
    "paid": false,
    "paymentDate": null,
    "contractId": "uuid",
    "createdAt": "ts",
    "updatedAt": "ts"
  }
  ```
- **Errors**: `400` missing/invalid fields, `401` not authenticated, `403` caller is not a client, `404` contract not found or caller is not its client, `409 CONTRACT_TERMINATED` contract is terminated

### GET /jobs?page=&pageSize=

- **Who**: the logged-in client or contractor
- **What**: all jobs across the caller's own contracts, any status; paginated
- **Request body**: none
- **Response** `200`: a page of job objects
  ```json
  { "items": [/* job objects */], "page": 1, "pageSize": 20, "total": 0 }
  ```
- **Errors**: `400` invalid pagination query parameter, `401` not authenticated

### GET /jobs/unpaid?page=&pageSize=

- **Who**: the logged-in client or contractor
- **What**: the caller's unpaid jobs, restricted to jobs on active (`in_progress`) contracts; paginated
- **Request body**: none
- **Response** `200`: a page of job objects (same shape as `GET /jobs`)
- **Errors**: `400` invalid pagination query parameter, `401` not authenticated

### POST /jobs/:id/pay

- **Who**: the contract's client
- **What**: pays for a job in full, in one transaction: debits the client's balance, credits the contractor's balance, marks the job paid with a `paymentDate`, and writes a `completed` `PAYMENTS` row
- **Request body**: none
- **Response** `200`:
  ```json
  {
    "paymentId": "uuid",
    "jobId": "uuid",
    "amountPaid": "number",
    "payerBalance": "number"
  }
  ```
- **Errors**: `400` `:id` is not a UUID, `401` not authenticated, `404` job not found or caller is not the contract's client, `409 JOB_ALREADY_PAID` job already paid, `409 CONTRACT_NOT_ACTIVE` contract is not `in_progress`, `409 INSUFFICIENT_FUNDS` client balance is lower than the job price

### POST /balances/deposit/:id

- **Who**: that client, acting on their own account
- **What**: adds money to the caller's own balance. A deposit may not exceed 25% of the total price of the client's unpaid jobs on active contracts
- **Request body**:
  ```json
  { "amount": "number (> 0, 2 decimals)" }
  ```
- **Response** `200`:
  ```json
  { "userId": "uuid", "newBalance": "number" }
  ```
- **Errors**: `400` missing/invalid amount or `:id`, `401` not authenticated, `403` caller is not a client, `404` `:id` does not match the caller, `409 DEPOSIT_LIMIT_EXCEEDED` amount is more than the deposit limit

**Is the 25% rule the right business rule?** I implemented it as the spec says, but I don't think it's right, for two reasons.

1. **It blocks the wrong clients.** With no unpaid jobs the limit is 0, so a new client can't put money in before hiring anyone. Paying a job only happens after the job exists, so the client has to wait for work to be added before they can even start funding it. A client who wants to pre-pay for the next month's work is turned away, even though that's exactly the kind of client the platform wants.
2. **It doesn't actually limit anything.** The limit is checked per deposit, against the unpaid total, and a deposit doesn't change the unpaid total. A client with 400 of unpaid jobs can deposit 100, then 100 again, as often as they like. So it slows honest clients down without stopping anyone from building up a large balance.

If the goal is to stop the platform holding money with no work behind it, I would cap the **balance**, not each deposit: `balance + deposit ≤ unpaid total`. That lets a client fund all the work they owe in one step, keeps the money tied to real jobs, and closes the repeated-deposit loophole.

### GET /admin/best-profession?start=&end=

- **Who**: admin (`isAdmin = true`)
- **What**: the contractor profession that earned the most from completed payments in the given date range
- **Query**: `start` and `end` are dates (`YYYY-MM-DD`, UTC); both days are included; `start` must not be after `end`
- **Request body**: none
- **Response** `200`:
  ```json
  { "profession": "string | null", "earned": "number" }
  ```
  When there are no completed payments in the range, the response is `{ "profession": null, "earned": 0 }`.
- **Errors**: `400` missing/invalid `start` or `end`, `401` not authenticated, `403` caller is not admin

### GET /admin/best-clients?start=&end=&limit=

- **Who**: admin (`isAdmin = true`)
- **What**: the clients who paid the most from completed payments in the given date range, highest first
- **Query**: `start` and `end` as in `best-profession`; `limit` is an integer from 1 to 100, default 2
- **Request body**: none
- **Response** `200`:
  ```json
  [{ "id": "uuid", "fullName": "string", "totalPaid": "number" }]
  ```
- **Errors**: `400` missing/invalid `start`, `end` or `limit`, `401` not authenticated, `403` caller is not admin

---

## 3. Folder Structure

```
.github/workflows/ci.yml       CI pipeline (at the repo root, one level up)
Contracts_REST_API/
  src/
    app.ts                     starts the server
    buildApp.ts                creates the Fastify app: JWT, Swagger, /health, error handlers, routes
    api/                       routes: schemas, auth hook, call a service, send the reply
      auth.ts                  /signup, /login, /profile
      contracts.ts             /contracts
      jobs.ts                  /contracts/:id/jobs, /jobs, /jobs/unpaid, /jobs/:id/pay
      balance.ts               /balances/deposit/:id
      admin.ts                 /admin/best-profession, /admin/best-clients
    config/
      configSchema.ts          app environment: database env + PORT, JWT_SECRET
      databaseEnv.ts           DATABASE_URL only, so migrations and the seed need nothing else
      parseEnv.ts              validates process.env, one line per bad variable, then exits
      schemas.ts               request/response Zod schemas, shared types and constants
    db/
      config.ts                TypeORM data source
      entities/                Profile, Contract, Job, Payments
      repositories/            one file per area; the only place that runs SQL
      migrations/              schema migrations
    errors/
      appErrors.ts             AppError and its subclasses (status code + error code)
      databaseErrors.ts        Postgres error checks (e.g. unique violation)
      errorHandler.ts          the one error handler and the 404 handler
      formatError.ts           turns any error into { error: { code, message, details } }
    middlewares/
      auth.ts                  verifies the JWT and sets request.user
    services/                  business rules, one file per area
    types/
      fastify-jwt.d.ts         types for the JWT payload on request.user
  tests/
    unit/                      service tests with mocked repositories
    integration/               HTTP tests (app.inject) against a real *_test database
      globalSetup.ts           creates the test database and runs migrations
      setup.ts                 connects and truncates tables before each test
      helpers.ts               test data factories and auth helpers
  docker-compose.yml           local PostgreSQL
  Dockerfile
  vitest.config.ts             unit and integration test projects, coverage
  eslint.config.mjs, prettier.config.ts
  tsconfig.json, tsconfig.build.json
```

**Layering, request to response**: `api/` receives the HTTP request and validates its shape with the Zod schemas from `config/schemas.ts`, `middlewares/` authenticates it, `services/` enforces the business rules and authorization and coordinates whatever the rule requires across one or more entities, `repositories/` is the only layer that issues SQL, and `entities/` describes what a row looks like. Nothing above the repository layer talks to the database directly, which keeps the business rules testable without a live DB and keeps the SQL in one place per table.

---

## 4. How Money Is Stored

Every monetary column (`PROFILE.balance`, `JOB.price`, `PAYMENTS.amount`) is a `NUMERIC(p,s)` fixed-point decimal, not `FLOAT`/`DOUBLE`.

**Why**: binary floating point cannot represent most base-10 fractions exactly (`0.1 + 0.2 !== 0.3`), so a `FLOAT` balance will drift after enough additions and subtractions, and a client could be shorted or overpaid by fractions of a cent that compound over time. `NUMERIC` stores the value as an exact base-10 number, so arithmetic on it matches what a person would compute by hand.

**Precision**: `NUMERIC(12,2)` for balances and `NUMERIC(8,2)` for job prices and payments. Postgres rejects a value that has too many digits before the decimal point, but it silently rounds extra decimal places (`10.005` is stored as `10.01`). Rounding is prevented in the application instead: the Zod `money` schema rejects any amount with more than 2 decimal places, and job prices above `999999.99`, before they reach the database.

**Arithmetic**: balance changes run in SQL (`"balance" + :amount`, `"balance" - :price`), so the database does the decimal math. The `pg` driver returns `NUMERIC` values as strings; they are converted to numbers only when the response is serialized. Comparisons done in JavaScript, like the deposit limit, are done on integer cents to avoid floating-point error.
