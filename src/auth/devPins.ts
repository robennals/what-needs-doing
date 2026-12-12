/**
 * Local mode only: the PINs most recently issued, so the sign-in screen can
 * show them instead of emailing them. Lives in server memory, like the local
 * database itself.
 */
const processWide = globalThis as typeof globalThis & { __whatNeedsDoingDevPins?: Map<string, string> };
// On globalThis so the sign-in route and server actions (bundled separately) share it.
const pins = (processWide.__whatNeedsDoingDevPins ??= new Map<string, string>());

export function rememberDevPin(email: string, pin: string): void {
  pins.set(email.toLowerCase(), pin);
}

/** The PIN last issued to this address, removed once read. */
export function takeDevPin(email: string): string | undefined {
  const key = email.toLowerCase();
  const pin = pins.get(key);
  pins.delete(key);
  return pin;
}
