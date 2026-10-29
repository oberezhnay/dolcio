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
- `src/db` — Drizzle schema and database client.
- `drizzle/` — generated SQL migrations (do not edit by hand).
- `src/__tests__` — tests.
