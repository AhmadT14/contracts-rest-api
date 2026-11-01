## What I learned

- How to split an API into routes, services and repositories, so business rules can be unit tested with mocked repositories and no HTTP server.
- How to store money safely: `NUMERIC` columns, arithmetic done in SQL, and comparisons in integer cents in JavaScript.
- That the `pg` driver returns `NUMERIC` as a string, so the type in the entity says `number` but the value isn't one until the response schema converts it.
- How to use a transaction and row locks (`pessimistic_write`) so paying a job changes all three rows or none, even with two requests at once.
- How to use Fastify with Zod schemas: one schema validates the request, shapes the response.

## What was challenging

- Working with TypeORM and PostgreSQL types, especially `NUMERIC` values and dates in the analytics date range.
