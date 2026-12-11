import { getDb } from "@/src/db/client";
import { seedGraph } from "./graph";
import { seedDb } from "./seedDb";

const db = await getDb();
await seedDb(db, seedGraph);
console.log(`Seeded ${seedGraph.problems.length} problems and ${seedGraph.links.length} links.`);
