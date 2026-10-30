# Dolcio

Mobile app for a home confectioner: order calendar, cost and profit per cake, shopping list. See [PLAN.md](PLAN.md).

## Commands

```bash
npm install
npm start              # Expo dev server
npm test               # Jest
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm run db:generate    # generate a Drizzle migration after changing src/db/schema.ts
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
- `__tests__` folders next to the code — tests. Service tests run on an in-memory SQLite with the real migrations (`src/test/test-db.ts`).
