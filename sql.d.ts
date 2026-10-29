// Drizzle migrations are imported as strings (babel-plugin-inline-import).
declare module '*.sql' {
  const content: string;
  export default content;
}
