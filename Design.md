Design.md: Contracts REST API

## 1. Database Schema

All primary keys and foreign keys are `UUID` (v4, generated at insert time). All timestamps are stored as `TIMESTAMP` (UTC). `NUMERIC(p,s)` is used for every monetary column (see Section 4).

### 1.1 PROFILE

Holds both clients and contractors; the `Type` column distinguishes the two.

| Column       | Type                         | Constraints                                       |
| ------------ | ---------------------------- | ------------------------------------------------- |
| Id           | UUID                         | Primary Key, default `gen_random_uuid()`          |
| UserName     | VARCHAR                      | NOT NULL, UNIQUE                                  |
| PasswordHash | VARCHAR                      | NOT NULL                                          |
| FirstName    | VARCHAR                      | NOT NULL                                          |
| LastName     | VARCHAR                      | NOT NULL                                          |
| Profession   | VARCHAR                      | NULL (contractors use this; optional for clients) |
| Type         | ENUM('client', 'contractor') | NOT NULL                                          |
| Balance      | NUMERIC(12,2)                | NOT NULL, DEFAULT 0, CHECK (Balance >= 0)         |
| CreatedAt    | TIMESTAMP                    | NOT NULL, DEFAULT now()                           |
| UpdatedAt    | TIMESTAMP                    | NOT NULL, DEFAULT now(), updated on write         |

**Keys**

- Primary Key: `Id`
- Unique: `UserName`

### 1.2 CONTRACT

A contract links one client to one contractor.

| Column       | Type                                    | Constraints                               |
| ------------ | --------------------------------------- | ----------------------------------------- |
| Id           | UUID                                    | Primary Key, default `gen_random_uuid()`  |
| Terms        | TEXT                                    | NOT NULL                                  |
| Status       | ENUM('new', 'inProgress', 'terminated') | NOT NULL, DEFAULT 'new'                   |
| ClientId     | UUID                                    | NOT NULL, Foreign Key -> PROFILE(Id)      |
| ContractorId | UUID                                    | NOT NULL, Foreign Key -> PROFILE(Id)      |
| CreatedAt    | TIMESTAMP                               | NOT NULL, DEFAULT now()                   |
| UpdatedAt    | TIMESTAMP                               | NOT NULL, DEFAULT now(), updated on write |

**Keys**

- Primary Key: `Id`
- Foreign Key: `ClientId` -> `PROFILE(Id)`
- Foreign Key: `ContractorId` -> `PROFILE(Id)`

### 1.3 JOB

A unit of work and its price, belonging to one contract.

| Column      | Type         | Constraints                               |
| ----------- | ------------ | ----------------------------------------- |
| Id          | UUID         | Primary Key, default `gen_random_uuid()`  |
| Description | TEXT         | NOT NULL                                  |
| Price       | NUMERIC(8,2) | NOT NULL, CHECK (Price > 0)               |
| Paid        | BOOLEAN      | NOT NULL, DEFAULT false                   |
| PaymentDate | TIMESTAMP    | NULL (set when `Paid` becomes true)       |
| ContractId  | UUID         | NOT NULL, Foreign Key -> CONTRACT(Id)     |
| CreatedAt   | TIMESTAMP    | NOT NULL, DEFAULT now()                   |
| UpdatedAt   | TIMESTAMP    | NOT NULL, DEFAULT now(), updated on write |

**Keys**

- Primary Key: `Id`
- Foreign Key: `ContractId` -> `CONTRACT(Id)`

### 1.4 PAYMENTS

An append-only record of money moving between two profiles for a given job.

| Column    | Type                                   | Constraints                              |
| --------- | -------------------------------------- | ---------------------------------------- |
| Id        | UUID                                   | Primary Key, default `gen_random_uuid()` |
| Payer     | UUID                                   | NOT NULL, Foreign Key -> PROFILE(Id)     |
| Receiver  | UUID                                   | NOT NULL, Foreign Key -> PROFILE(Id)     |
| JobId     | UUID                                   | NOT NULL, Foreign Key -> JOB(Id)         |
| Payment   | NUMERIC(8,2)                           | NOT NULL, CHECK (Payment > 0)            |
| Status    | ENUM('pending', 'completed', 'failed') | NOT NULL, DEFAULT 'pending'              |
| CreatedAt | TIMESTAMP                              | NOT NULL, DEFAULT now()                  |

**Keys**

- Primary Key: `Id`
- Foreign Key: `Payer` -> `PROFILE(Id)`
- Foreign Key: `Receiver` -> `PROFILE(Id)`
- Foreign Key: `JobId` -> `JOB(Id)`
- Check: `Payer <> Receiver` (a profile cannot pay itself)

### 1.5 Relationships

- `PROFILE (1) -> (N) CONTRACT` twice: once as client, once as contractor
- `CONTRACT (1) -> (N) JOB`
- `JOB (1) -> (N) PAYMENTS`
- `PROFILE (1) -> (N) PAYMENTS` twice: once as payer, once as receiver

---

## 2. Endpoints

Error codes used throughout: `400` bad or missing fields, `401` no or invalid auth token, `403` authenticated but not allowed to act on this resource, `404` resource not found, `409` conflict with current state, `422` well-formed request that fails a business rule.

### POST /signup

- **Who**: anyone (public)
- **What**: creates a new profile, client or contractor
- **Request body**:
  ```json
  {
    "userName": "string",
    "passwordHash": "string",
    "firstName": "string",
    "lastName": "string",
    "type": "client | contractor",
    "profession": "string"
  }
  ```
- **Response** `201`:
  ```json
  {
    "id": "uuid",
    "userName": "string",
    "firstName": "string",
    "lastName": "string",
    "profession": "string",
    "type": "client",
    "balance": 0.0,
    "createdAt": "ts"
  }
  ```
- **Errors**: `400` missing/invalid fields, `409` username already taken, `422` password does not meet policy

### POST /login

- **Who**: anyone (public)
- **What**: authenticates a profile and returns a JWT
- **Request body**:
  ```json
  { "userName": "string", "passwordHash": "string" }
  ```
- **Response** `200`:
  ```json
  { "token": "jwt-string", "expiresIn": "number" }
  ```
- **Errors**: `401` wrong credentials, `422` malformed request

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
    "profession": "string",
    "type": "client",
    "balance": "number",
    "createdAt": "ts",
    "updatedAt": "ts"
  }
  ```
- **Errors**: `401` missing/invalid token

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
- **Errors**: `400` missing/invalid fields, `401` not authenticated, `403` caller is not a client, `404` contractorId does not exist, `422` contractorId does not belong to a contractor profile

### GET /contracts/:id

- **Who**: the client or contractor on that contract
- **What**: returns one contract, only if the caller is a party to it
- **Request body**: none
- **Response** `200`:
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
- **Errors**: `401` not authenticated, `404` contract not found or caller is not a party to it (the two are collapsed into one status so the endpoint does not leak which contracts exist)

### GET /contracts?status=

- **Who**: the logged-in client or contractor
- **What**: lists the caller's own contracts; defaults to active (non-terminated) contracts only; paginated
- **Request body**: none
- **Response** `200`:
  ```json
  {
    "contracts": [
      /* contract objects, see above */
    ]
  }
  ```
- **Errors**: `401` not authenticated, `400` invalid `status` or pagination query parameter

### PATCH /contracts/:id/status

- **Who**: the client or contractor on that contract
- **What**: moves a contract's status forward (`new` -> `inProgress` -> `terminated`)
- **Request body**:
  ```json
  { "status": "inProgress" }
  ```
- **Response** `200`: the updated contract object
- **Errors**: `401` not authenticated, `404` contract not found or caller is not a party, `400` invalid status value, `409` status transition not allowed

### POST /contracts/:id/jobs

- **Who**: the contract's client
- **What**: adds a job to a contract that is not terminated
- **Request body**:
  ```json
  { "description": "string", "price": "number" }
  ```
- **Response** `201`: the created job object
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
- **Errors**: `401` not authenticated, `403` caller is not the contract's client, `404` contract not found, `400` missing/invalid fields, `422` contract is terminated

### GET /jobs

- **Who**: the logged-in client or contractor
- **What**: all jobs across the caller's own contracts; paginated
- **Request body**: none
- **Response** `200`:
  ```json
  {
    "jobs": [
      /* job objects */
    ]
  }
  ```
- **Errors**: `401` not authenticated, `400` invalid pagination query parameter

### GET /jobs/unpaid

- **Who**: the logged-in client or contractor
- **What**: the caller's unpaid jobs, restricted to jobs on active (non-terminated) contracts
- **Request body**: none
- **Response** `200`:
  ```json
  {
    "jobs": [
      /* job objects */
    ]
  }
  ```
- **Errors**: `401` not authenticated

### POST /jobs/:id/pay

- **Who**: the contract's client
- **What**: pays for a job in full; debits the client's balance, credits the contractor's balance, marks the job paid, and writes a `PAYMENTS` row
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
- **Errors**: `401` not authenticated, `403` caller is not the contract's client, `404` job not found, `400` job already paid, `422` client balance is lower than the job price

### POST /balances/deposit/:userId

- **Who**: that client, acting on their own account
- **What**: adds money to the caller's own balance
- **Request body**:
  ```json
  { "amount": "number" }
  ```
- **Response** `200`:
  ```json
  { "userId": "uuid", "newBalance": "number" }
  ```
- **Errors**: `401` not authenticated, `403` `:userId` does not match the caller or caller is not a client, `400` missing/invalid amount, `422` amount exceeds the deposit limit (depositing is capped as a fraction of the sum of the client's unpaid jobs, so this guard enforces that cap)

### GET /admin/best-profession?start=&end=

- **Who**: admin
- **What**: the contractor profession that earned the most in the given date range
- **Request body**: none
- **Response** `200`:
  ```json
  { "profession": "string", "totalEarned": "number" }
  ```
- **Errors**: `401` not authenticated, `403` caller is not admin, `400` missing/invalid start or end, `404` no completed payments in that range

### GET /admin/best-clients?start=&end=&limit=

- **Who**: admin
- **What**: the clients who paid the most in the given date range; `limit` defaults to 2
- **Request body**: none
- **Response** `200`:
  ```json
  {
    "data": [{ "id": "uuid", "fullName": "string", "totalPaid": "number" }]
  }
  ```
- **Errors**: `401` not authenticated, `403` caller is not admin, `400` missing/invalid start, end, or limit

---

## 3. Folder Structure

```
.github/workflows/
src/
  config/
    configSchema.ts
    config.ts
  app.ts
  API/
  db/
    config.ts
    entities/
    repositories/
    migrations/
  services/
  middlewares/
tests/
docs/
```

**Layering, request to response**: `API/` receives the HTTP request and validates its shape, `middlewares/` authenticates and authorizes it, `services/` enforces the business rules and coordinates whatever the rule requires across one or more entities, `repositories/` is the only layer that issues SQL, and `entities/` describes what a row looks like. Nothing above the repository layer talks to the database directly, which keeps the business rules testable without a live DB and keeps the SQL in one place per table.

---

## 4. How Money Is Stored

Every monetary column (`PROFILE.Balance`, `JOB.Price`, `PAYMENTS.Payment`) is a `NUMERIC(p,s)` fixed-point decimal, not `FLOAT`/`DOUBLE`.

**Why**: binary floating point cannot represent most base-10 fractions exactly (`0.1 + 0.2 !== 0.3`), so a `FLOAT` balance will drift after enough additions and subtractions, and a client could be shorted or overpaid by fractions of a cent that compound over time. `NUMERIC` stores the value as an exact base-10 number, so arithmetic on it matches what a person would compute by hand.

Declaring the precision and scale on the column (`NUMERIC(12,2)` for balances, `NUMERIC(8,2)` for job prices and payments) makes the two-decimal-place invariant a database-enforced constraint rather than an application convention: an insert or update that tries to store a third decimal place is rejected at the schema level, regardless of which code path wrote it.
