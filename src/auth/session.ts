import { headers } from "next/headers";
import { getAuth } from "./auth";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  replyEmails: boolean;
  digestEmails: boolean;
};

/** The signed-in person for this request, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const auth = await getAuth();
  const result = await auth.api.getSession({ headers: await headers() });
  if (!result) return null;
  const { id, name, email, image, replyEmails, digestEmails } = result.user;
  return { id, name, email, image: image ?? null, replyEmails, digestEmails };
}
