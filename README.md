# Contracts REST API

A REST API for a small freelance platform: clients sign contracts with contractors, contractors do jobs, and clients pay for them. Built with Node.js, TypeScript, Fastify, PostgreSQL, TypeORM and Zod.

The design (schema, every endpoint, layers, how money is stored) is in [Design.md](Design.md).

## Quick start

You need Node.js (current LTS) and Docker.

```bash
cp .env.example .env    # the defaults work as they are for local development
docker compose up -d db # Postgres on localhost:5432, data kept in a named volume
npm ci
npm run migrate         # create the tables and indexes
npm run seed            # sample data and the admin user (safe to rerun)
npm run dev             # API on http://localhost:3000, Swagger UI at /docs
```

Check it's up with `curl localhost:3000/health`, then log in with one of the seeded accounts. They all use the password `password123`:

| User name                   | Role                                        |
| --------------------------- | ------------------------------------------- |
| `admin`                     | Admin (can call `/admin/*`)                 |
| `client1`–`client3`         | Clients with contracts, jobs and a balance  |
| `contractor1`–`contractor3` | Contractors: Developer, Designer and Writer |

**Or run everything in Docker.** The `backend` service runs `migrate` and `seed`, then starts the server, each time it starts. `docker compose stop` shuts it down cleanly: in-flight requests finish and the database pool closes.

```bash
cp .env.example .env
docker compose up -d --build
```

Use one way or the other: both serve the API on port 3000, so stop `backend` (`docker compose stop backend`) before running `npm run dev` on your machine.

### Environment variables

| Variable                                           | Example                                               | Used for                      |
| -------------------------------------------------- | ----------------------------------------------------- | ----------------------------- |
| `DATABASE_URL`                                     | `postgresql://username:pass@localhost:5432/contracts` | Database connection           |
| `JWT_SECRET`                                       | a long random string                                  | Signing login tokens          |
| `PORT`                                             | `3000`                                                | HTTP port                     |
| `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT` | see `.env.example`                                    | Only for `docker-compose.yml` |

`DATABASE_URL`, `JWT_SECRET` (at least 32 characters) and `PORT` are validated with Zod at startup. If any is missing or invalid, the app prints one line per variable (for example `PORT is required`) and exits with code 1.

### Scripts

| Script                     | What it does                                        |
| -------------------------- | --------------------------------------------------- |
| `npm run dev`              | Build and start the server                          |
| `npm run build`            | Compile TypeScript to `dist/`                       |
| `npm run migrate`          | Run pending migrations                              |
| `npm run seed`             | Fill the database with sample data (safe to rerun)  |
| `npm run lint`             | ESLint (type-checked rules)                         |
| `npm run typecheck`        | TypeScript with no output                           |
| `npm test`                 | Unit and integration tests                          |
| `npm run test:unit`        | Unit tests only (no database needed)                |
| `npm run test:integration` | Integration tests only                              |
| `npm run test:coverage`    | Tests with coverage (80% minimum on `src/services`) |

## Endpoints

All examples assume the server runs on `localhost:3000`. Every endpoint except `/signup`, `/login`, `/health` and `/docs` needs a token:

```bash
TOKEN=$(curl -s -X POST localhost:3000/login \
  -H 'Content-Type: application/json' \
  -d '{"userName":"client1","password":"password123"}' | jq -r .token)
```

Tokens expire after 1 hour. List endpoints accept `?page=1&pageSize=20` (max 100) and return `{ "items": [], "page": 1, "pageSize": 20, "total": 0 }`.

### Health

```bash
curl localhost:3000/health
# 200 {"status":"ok"}, or 503 {"status":"unavailable"} when the database is down
```

### Auth and profile

```bash
# Sign up a client (or "type":"contractor" with a "profession")
curl -X POST localhost:3000/signup \
  -H 'Content-Type: application/json' \
  -d '{"userName":"client1","password":"password123","firstName":"Sara","lastName":"Ali","type":"client"}'

# Log in
curl -X POST localhost:3000/login \
  -H 'Content-Type: application/json' \
  -d '{"userName":"client1","password":"password123"}'

# Your own profile
curl localhost:3000/profile -H "Authorization: Bearer $TOKEN"
```

### Contracts

```bash
# Create a contract with a contractor (clients only)
curl -X POST localhost:3000/contracts \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"contractorId":"<contractor-uuid>","terms":"Build a landing page"}'

# One contract you are on
curl localhost:3000/contracts/<contract-uuid> -H "Authorization: Bearer $TOKEN"

# Your contracts (default: active only; status = new | in_progress | terminated)
curl "localhost:3000/contracts?status=new&page=1&pageSize=20" -H "Authorization: Bearer $TOKEN"

# Change a contract's status
curl -X PATCH localhost:3000/contracts/<contract-uuid>/status \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"status":"in_progress"}'
```

### Jobs

```bash
# Add a job to a contract (the contract's client only)
curl -X POST localhost:3000/contracts/<contract-uuid>/jobs \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"description":"Homepage design","price":150.50}'

# All your jobs
curl "localhost:3000/jobs?page=1&pageSize=20" -H "Authorization: Bearer $TOKEN"

# Your unpaid jobs on active contracts
curl localhost:3000/jobs/unpaid -H "Authorization: Bearer $TOKEN"

# Pay a job (the contract's client only)
curl -X POST localhost:3000/jobs/<job-uuid>/pay -H "Authorization: Bearer $TOKEN"
```

### Balance

```bash
# Deposit into your own balance (clients only; <your-uuid> must be you)
curl -X POST localhost:3000/balances/deposit/<your-uuid> \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"amount":25}'
```

### Admin

`isAdmin` can't be set through `/signup`. `npm run seed` creates the only admin, `admin` / `password123`. It also creates `client1`–`client3` and `contractor1`–`contractor3` with the same password, plus contracts, jobs and payments (several in January 2026). If the `admin` user already exists, the seed does nothing.

```bash
ADMIN_TOKEN=$(curl -s -X POST localhost:3000/login \
  -H 'Content-Type: application/json' \
  -d '{"userName":"admin","password":"password123"}' | jq -r .token)

# Profession that earned the most (dates are YYYY-MM-DD, both inclusive)
curl "localhost:3000/admin/best-profession?start=2026-01-01&end=2026-01-31" \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Clients who paid the most (limit defaults to 2, max 100)
curl "localhost:3000/admin/best-clients?start=2026-01-01&end=2026-01-31&limit=3" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

Both queries count only `completed` payments in the date range. Days are UTC days: `end=2026-01-31` counts payments up to `2026-02-01T00:00:00Z`, whatever timezone the server runs in.

**Ties:**

- `best-profession`: if two professions earned the same amount, they are sorted alphabetically and the first one is returned.
- `best-clients`: clients who paid the same amount are ordered by profile `id` ascending, so the result (and what `limit` cuts off) is the same every time.

Clients are grouped by `id`, not by name, so two clients with the same name show up as two rows.

### Indexes

The `AddIndexes` migration adds:

| Index                                                  | Used by                                     |
| ------------------------------------------------------ | ------------------------------------------- |
| `payments ("createdAt")` where `status = 'completed'`  | The date-range filter in both admin queries |
| `payments ("payerId")`, `payments ("receiverId")`      | Joining payments to clients and contractors |
| `contracts ("clientId")`, `contracts ("contractorId")` | Finding a user's contracts                  |
| `job ("contractId")`                                   | Listing a contract's jobs                   |

**EXPLAIN ANALYZE.** The admin queries filter completed payments by date, so that's the part to check. The seed's 14 payments are too few: Postgres reads the whole table either way. On a throwaway database, copy them into about 210,000 rows first:

```sql
INSERT INTO payments ("payerId", "receiverId", "jobId", amount, status, "createdAt")
SELECT "payerId", "receiverId", "jobId", amount,
       CASE WHEN random() < 0.8 THEN 'completed' ELSE 'failed' END::payments_status_enum,
       timestamp '2025-01-01' + random() * interval '730 days'
FROM payments, generate_series(1, 15000);
ANALYZE payments;
```

Then run this query without the index (`DROP INDEX "IDX_payments_completed_createdAt";`) and again with it (`CREATE INDEX "IDX_payments_completed_createdAt" ON payments ("createdAt") WHERE status = 'completed';`):

```sql
EXPLAIN ANALYZE
SELECT SUM(amount) FROM payments
WHERE status = 'completed'
  AND "createdAt" >= '2026-01-01' AND "createdAt" < '2026-02-01';
```

**Before (17.2 ms):** Postgres reads every row and throws away the ones outside January.

```text
Finalize Aggregate  (actual time=13.730..17.090 rows=1.00 loops=1)
  ->  Gather
        ->  Partial Aggregate
              ->  Parallel Seq Scan on payments  (actual time=0.015..10.848 rows=3627.50 loops=2)
                    Filter: (("createdAt" >= '2026-01-01') AND ("createdAt" < '2026-02-01') AND (status = 'completed'))
                    Rows Removed by Filter: 101380
Execution Time: 17.161 ms
```

**After (6.1 ms):** the index finds the 7,255 matching rows directly. Nothing is filtered out.

```text
Aggregate  (actual time=6.047..6.048 rows=1.00 loops=1)
  ->  Bitmap Heap Scan on payments  (actual time=1.346..5.075 rows=7255.00 loops=1)
        ->  Bitmap Index Scan on "IDX_payments_completed_createdAt"  (actual time=0.901..0.902 rows=7255.00 loops=1)
              Index Cond: (("createdAt" >= '2026-01-01') AND ("createdAt" < '2026-02-01'))
Execution Time: 6.128 ms
```

### Errors

Every error has the same shape:

```json
{
  "error": {
    "code": "INSUFFICIENT_FUNDS",
    "message": "Insufficient funds",
    "details": {}
  }
}
```

| Status | When                                                                         |
| ------ | ---------------------------------------------------------------------------- |
| `400`  | Invalid body, params or query (`INVALID_REQUEST`, with details)              |
| `401`  | Missing, invalid or expired token; wrong username or password                |
| `403`  | Logged in but not allowed (e.g. a contractor creating a contract)            |
| `404`  | Not found, **or not yours**: other users' records look like they don't exist |
| `409`  | The request is valid but breaks a business rule; `code` says which (below)   |
| `500`  | A bug; the response only says `Internal Server Error`                        |

Business-rule codes (all `409`):

| Code                     | When                                                       |
| ------------------------ | ---------------------------------------------------------- |
| `USERNAME_EXISTS`        | Signing up with a username that is taken                   |
| `INVALID_CONTRACTOR`     | Creating a contract with a profile that isn't a contractor |
| `INVALID_STATUS_CHANGE`  | A contract status change that isn't allowed                |
| `CONTRACT_TERMINATED`    | Adding a job to a terminated contract                      |
| `JOB_ALREADY_PAID`       | Paying a job that is already paid                          |
| `CONTRACT_NOT_ACTIVE`    | Paying a job whose contract isn't `in_progress`            |
| `INSUFFICIENT_FUNDS`     | Paying a job that costs more than the client's balance     |
| `DEPOSIT_LIMIT_EXCEEDED` | Depositing more than 25% of the client's unpaid jobs       |

Services throw errors that carry only a code. The error handler maps each code to its HTTP status in one place (`STATUS_BY_CODE` in `src/errors/formatError.ts`).

## Testing

Integration tests run against a separate database whose name must end in `_test`. By default it is your `DATABASE_URL` with `_test` added (`contracts_test`); set `TEST_DATABASE_URL` to use another one. The test setup creates the database if needed, runs the migrations, and empties the tables before each test.
