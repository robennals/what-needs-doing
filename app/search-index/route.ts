import { getDb } from "@/src/db/client";
import { getSearchIndex } from "@/src/graph/queries";

/** Built once per deploy, like the pages: problems and organizations only change then. */
export const dynamic = "force-static";
export const revalidate = false;

/** Every problem and organization, for the search box to filter in the browser. */
export async function GET() {
  return Response.json(await getSearchIndex(await getDb()));
}
