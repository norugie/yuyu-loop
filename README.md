# YuyuLoop

A habit and goal tracker with a character, Yuyu, who cheers you on. It is a personal project, still being built, and it has no login yet, so run it only on your own computer.

## Set it up
1. Install [Node.js 26](https://nodejs.org) and [PostgreSQL 18](https://www.postgresql.org/download/).
2. In PostgreSQL, create a user and two databases that it owns, for example in pgAdmin's query tool. Run the lines one at a time, with your own password:
   ```sql
   create role yuyuloop login password 'your-password';
   create database yuyuloop_dev owner yuyuloop;
   create database yuyuloop_test owner yuyuloop;
   ```
3. Run `npm ci`.
4. Copy `.env.example` to `.env` and fill in every value. The comments say what each one needs.
5. Run `npm run db:migrate` to create the tables.
6. Run `npm run dev` and open http://localhost:5173.

## Work on it
- `npm run check` runs every check and test. The tests empty the database in `TEST_DATABASE_URL`.
- `npm run eval` runs only the evals. `ARCHITECTURE.md` section 5 explains them.
- After pulling, run `npm ci` if `package-lock.json` changed, and `npm run db:migrate` if there are new files in `server/drizzle/`.
- What it should do is in `PRD.md`, how it's built in `ARCHITECTURE.md`, how it looks in `DESIGN.md`, and what's next in `TASKS.md`.
