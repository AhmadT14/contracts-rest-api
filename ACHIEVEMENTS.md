## What I learned

- How to split an API into routes, services and repositories, so business rules can be unit tested with mocked repositories and no HTTP server.
- How to store money safely: `NUMERIC` columns, arithmetic done in SQL, and comparisons in integer cents in JavaScript.
- That the `pg` driver returns `NUMERIC` as a string, so the type in the entity says `number` but the value isn't one until the response schema converts it.
- How to use a transaction and row locks (`pessimistic_write`) so paying a job changes all three rows or none, even with two requests at once.
- How to use Fastify with Zod schemas: one schema validates the request, shapes the response.

## What was challenging

- Working with TypeORM and PostgreSQL types, especially `NUMERIC` values and dates in the analytics date range.
- Defining TypeORM entities so they match the database exactly.

## What I'd do differently

**Treat a migration as final once it has run.** I deleted and regenerated `CreateInitialSchema` twice: once when I changed the payment statuses (I dropped `pending` and made `failed` the default), and again when I added `isAdmin`. It was quicker than writing a new migration, but any database that had already run the old file no longer matched the code, and the migration history stopped showing how the schema actually changed. Next time I'd add a new migration for every change, the way I later did for the indexes, and only regenerate before anything has been run anywhere.

**Keep business rules out of the repositories from the start.** I wrote `payJob` as one transaction in the repository, with the locking, the checks (`JOB_ALREADY_PAID`, `CONTRACT_NOT_ACTIVE`, `INSUFFICIENT_FUNDS`) and the writes all together. It worked, but it broke the layering I had written in my own Design.md: the service just passed the call through, and the rules could only be tested with a database. Splitting it later showed me how to do it properly. The service owns the transaction and passes the same `EntityManager` to small repository functions, so the row locks still last the whole payment, and each rule can be unit tested on its own.
