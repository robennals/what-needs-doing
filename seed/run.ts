import { getDb } from "@/src/db/client";
import { seedGraph } from "./graph";
import { seedDb } from "./seedDb";

if (!process.env.DATABASE_URL) {
  console.error("Set DATABASE_URL to the Neon database to seed. (Without it the app seeds an in-memory copy itself.)");
  process.exit(1);
}
const db = await getDb();
await seedDb(db, seedGraph);
console.log(`Seeded ${seedGraph.problems.length} problems and ${seedGraph.links.length} links.`);
