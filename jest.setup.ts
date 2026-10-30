// expo-crypto is native; in Jest its randomUUID is a stub returning undefined.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('crypto') as { randomUUID: () => string }).randomUUID(),
}));
