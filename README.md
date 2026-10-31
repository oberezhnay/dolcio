# Dolcio

Mobile app for a home confectioner: order calendar, cost and profit per cake, shopping list. See [PLAN.md](PLAN.md).

## Commands

```bash
npm install
npm start              # Expo dev server
npm test               # Jest
npm run typecheck      # regenerates Expo Router route types, then tsc --noEmit
npm run lint           # ESLint
npm run db:generate    # generate a Drizzle migration after changing src/db/schema.ts
npm run test:e2e       # Playwright end-to-end tests of the web build (run after every step)
```

### End-to-end tests

`npm run test:e2e` starts its own fresh dev server on port 8090 (so it never reuses a
server with an older config and does not clash with `npm start`), then drives the web
build in the installed Chrome at phone size (390×844). Each test gets a fresh browser
context, so the database starts empty. Device language and theme are emulated
(`locale`, `colorScheme`), not set through the app. A test fails on any page error or
unexpected console message. On failure, a screenshot and a trace are saved in
`test-results/`; open the HTML report with `npx playwright show-report`.

The web build checks layout, translations, navigation and data flow. It does not cover
native Android behaviour (Hermes `Intl`, the system back button, the keyboard).

### Web hosting

expo-sqlite's synchronous API needs `SharedArrayBuffer`, which browsers only enable on
cross-origin isolated pages. The dev server adds the headers itself (`metro.config.js`);
any production web host must send them on every response:

```
Cross-Origin-Embedder-Policy: credentialless
Cross-Origin-Opener-Policy: same-origin
```

expo-sqlite is a native module, so on a device the app runs in a development build (`npx expo run:android` or `eas build --profile development`), not in Expo Go if its bundled version differs.

## Structure

- `src/app` — screens and layouts (Expo Router). Only routes live here.
- `src/domain` — pure calculations (scaling, cost, overhead, profit). No database, no React.
- `src/services` — all data access. Components never query the database directly.
- `src/providers` — app-wide React context (settings).
- `src/i18n` — translations (`locales/en.ts` is the source of keys), language resolution, money/date formatting.
- `src/features/<name>` — feature code shared by screens: form values and schemas, forms, data hooks.
- `src/components/ui` — base components (AppText, Button, TextField, Card, ListItem, StatusBadge, ...).
- `src/theme` — design tokens (semantic colors per light/dark theme, spacing, radius, typography) and `useTheme`.
- `src/db` — Drizzle schema and database client.
- `drizzle/` — generated SQL migrations (do not edit by hand).
- `e2e/` — Playwright end-to-end tests and shared helpers (`fixtures.ts`).
- `__tests__` folders next to the code — tests. Service tests run on an in-memory SQLite with the real migrations (`src/test/test-db.ts`).

### Backup and schema changes

Backups are JSON files of every table (`src/services/backup-service.ts`). Old backups must stay restorable, so a new column needs a default (or must be nullable), and a new table must be added to `BACKUP_TABLES` in `src/domain/backup.ts`; a test fails if one is missing. On a device, saving and picking a file go through `expo-file-system`, `expo-sharing` and `expo-document-picker` (`src/features/backup/backup-files.ts`); the web e2e tests cover only the browser variant (`backup-files.web.ts`), so check the share sheet and the picker on an emulator or a phone.

### Typed routes

Expo Router writes route types to `.expo/types/router.d.ts` (git-ignored). On Windows the
dev server's file watcher sometimes adds bogus routes for files outside `src/app`
(e.g. `/../domain/decor`) and drops real ones, which breaks `tsc`. `npm run typecheck`
therefore regenerates the file from scratch (`expo customize tsconfig.json`, which leaves
`tsconfig.json` unchanged) before running `tsc`.
