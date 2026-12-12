/**
 * Local mode: the app is running on its own throwaway in-memory database
 * (no DATABASE_URL). Only then do the shortcuts switch on — PIN on screen,
 * one-click demo accounts, stubbed abuse check, emails to the console, photos
 * stored inline — so a deployment pointed at real data can never use them.
 */
export function isLocalMode(): boolean {
  return !process.env.DATABASE_URL;
}

/** An environment variable that must be set outside local mode. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set`);
  return value;
}
