import { initBotId } from "botid/client/core";

// Routes where the browser must show Vercel BotID it isn't a bot. Each
// endpoint given to the captcha plugin must be listed here, or it refuses everyone.
// BotID's script exists only on Vercel; without it, these requests would fail.
if (location.hostname !== "localhost") {
  initBotId({ protect: [{ path: "/api/auth/email-otp/send-verification-otp", method: "POST" }] });
}
