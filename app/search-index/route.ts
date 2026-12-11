import { getDb } from "@/src/db/client";
import { getSearchIndex } from "@/src/graph/queries";

/** Built once and refreshed at most once a minute, like the pages. */
export const dynamic = "force-static";
export const revalidate = 60;

/** Every problem and organization, for the search box to filter in the browser. */
export async function GET() {
  return Response.json(await getSearchIndex(await getDb()));
}
