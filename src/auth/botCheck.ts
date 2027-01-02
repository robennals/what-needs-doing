import { checkBotId } from "botid/server";

/**
 * Vercel BotID's verdict on the current request, for Better Auth's captcha
 * plugin. If the check itself fails, the request is let through: a BotID outage
 * shouldn't lock everyone out, and the limit on sign-in emails still applies.
 */
export async function checkForBot(): Promise<{ isBot: boolean }> {
  try {
    return await checkBotId();
  } catch (error) {
    console.error("BotID check failed", error);
    return { isBot: false };
  }
}
