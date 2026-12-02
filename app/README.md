# React + TypeScript + Vite

## Account and survey data persistence

Account creation and login use the MySQL `User` table. Successful sign-in
creates an HTTP-only session cookie, and survey, course-selection, and degree
survey data are read and written for the signed-in account. Signing out revokes
the current database session; deleting an account also deletes its related data.
Three failed login attempts within 30 seconds trigger a 10-second lockout. This
in-memory demo lockout resets when the API restarts.

The MySQL database must already exist; these commands only connect to it and
apply the app's tables and seed data. Survey answers use the existing
`UserInputInfo` table, while survey interests, course selections, degree-survey
details, and sessions use account-linked tables.

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to the existing MySQL
   database.
2. Stop a running API process before regenerating Prisma Client (Windows can
   lock its query-engine file), then run `npm run db:generate`.
3. If the `20261202000000_account_data_retention` migration is recorded as
   failed, resolve it for retry and deploy the corrected additive migration:

   ```powershell
   npx prisma migrate resolve --rolled-back 20261202000000_account_data_retention --schema prisma/schema.prisma
   npm run db:deploy
   ```

   Do this only after confirming the deployed migration file is the corrected
   one. It uses `CREATE TABLE IF NOT EXISTS` and does not create or drop the
   database or existing user/course data.
4. Run `npm run db:seed` only when you need the sample course catalog and
   presentation account. Seeding creates missing records but leaves existing
   users and courses unchanged; an already-existing presentation account's
   password is not reset.
5. Run `npm run dev` with `npm run api` in a second terminal, or start the
   project with `run-app.cmd` from the project root.

The API listens on `127.0.0.1:3001`; Vite proxies `/api` requests to it.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
