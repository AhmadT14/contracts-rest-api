# Contracts REST API

A REST API for a small freelance platform: clients sign contracts with contractors, contractors do jobs, and clients pay for them. Built with Node.js, TypeScript, Fastify, PostgreSQL, TypeORM and Zod.

The design (schema, every endpoint, layers, how money is stored) is in [Design.md](Design.md).

### Environment variables

| Variable                                           | Example                                               | Used for                      |
| -------------------------------------------------- | ----------------------------------------------------- | ----------------------------- |
| `DB_URL`                                           | `postgresql://username:pass@localhost:5432/contracts` | Database connection           |
| `JWT_SECRET`                                       | a long random string                                  | Signing login tokens          |
| `SERVER_PORT`                                      | `3000`                                                | HTTP port                     |
| `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT` | see `.env.example`                                    | Only for `docker-compose.yml` |

`DB_URL`, `JWT_SECRET` and `SERVER_PORT` are validated with Zod at startup. If one is missing or invalid, the app stops with a message naming it.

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

# Your contracts (default: active only; status = new | inProgress | terminated)
curl "localhost:3000/contracts?status=new&page=1&pageSize=20" -H "Authorization: Bearer $TOKEN"

# Change a contract's status
curl -X PATCH localhost:3000/contracts/<contract-uuid>/status \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"status":"inProgress"}'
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

### Indexes

The `AddIndexes` migration adds:

| Index                                                  | Used by                                     |
| ------------------------------------------------------ | ------------------------------------------- |
| `payments ("createdAt")` where `status = 'completed'`  | The date-range filter in both admin queries |
| `payments ("payerId")`, `payments ("receiverId")`      | Joining payments to clients and contractors |
| `contracts ("clientId")`, `contracts ("contractorId")` | Finding a user's contracts                  |
| `job ("contractId")`                                   | Listing a contract's jobs                   |

With only the seed's 14 payments, Postgres reads the whole table no matter what, because that's cheaper than using an index. To get a meaningful plan, first copy the seeded payments into roughly 200,000 rows spread over two years (only do this on a throwaway database):

```sql
INSERT INTO payments ("payerId", "receiverId", "jobId", payment, status, "createdAt")
SELECT p."payerId", p."receiverId", p."jobId", p.payment,
       CASE WHEN random() < 0.8 THEN 'completed' ELSE 'failed' END::payments_status_enum,
       timestamp '2025-01-01' + random() * interval '730 days'
FROM payments p, generate_series(1, 15000);
ANALYZE payments;
```

Then run this before and after `npm run migrate` adds the indexes:

```sql
EXPLAIN ANALYZE
SELECT c.profession, SUM(p.payment) AS earned
FROM payments p
JOIN profile c ON c.id = p."receiverId"
WHERE p.status = 'completed'
  AND p."createdAt" >= '2026-01-01' AND p."createdAt" < '2026-02-01'
  AND c.type = 'contractor'
GROUP BY c.profession
ORDER BY earned DESC, c.profession ASC
LIMIT 1;
```

**Before the indexes:**

```text
TODO: paste EXPLAIN ANALYZE output
```

**After the indexes:**

```text
TODO: paste EXPLAIN ANALYZE output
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

| Status | When                                                                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Invalid body, params or query (`INVALID_REQUEST`, with details)                                                                                               |
| `401`  | Missing, invalid or expired token; wrong username or password                                                                                                 |
| `403`  | Logged in but not allowed (e.g. a contractor creating a contract)                                                                                             |
| `404`  | Not found, **or not yours**: other users' records look like they don't exist                                                                                  |
| `409`  | Breaks a business rule: `USERNAME_EXISTS`, `INVALID_STATUS_CHANGE`, `JOB_ALREADY_PAID`, `CONTRACT_NOT_ACTIVE`, `INSUFFICIENT_FUNDS`, `DEPOSIT_LIMIT_EXCEEDED` |
| `422`  | Wrong kind of record (contract with a non-contractor), or a job on a terminated contract                                                                      |
| `500`  | A bug; the response only says `Internal Server Error`                                                                                                         |

## Testing

Integration tests run against a separate database whose name must end in `_test`. By default it is your `DB_URL` with `_test` added (`contracts_test`); set `TEST_DB_URL` to use another one. The test setup creates the database if needed, runs the migrations, and empties the tables before each test.
