import { mergeAreas } from "./helpers";
import { area as animals } from "./areas/animals";
import { area as existentialRisk } from "./areas/existential-risk";
import { area as flourishing } from "./areas/flourishing";
import { area as humanSuffering } from "./areas/human-suffering";
import { area as institutions } from "./areas/institutions";
import { area as knowledge } from "./areas/knowledge";
import { area as meta } from "./areas/meta";
import { area as naturalWorld } from "./areas/natural-world";
import { area as opportunity } from "./areas/opportunity";

/**
 * The initial map, one file per goal area (plus the meta problems). Drafted
 * by Claude for Rob's review — every figure, organization and source should
 * be checked before launch.
 */
export const seedGraph = mergeAreas([
  existentialRisk,
  humanSuffering,
  flourishing,
  naturalWorld,
  animals,
  knowledge,
  institutions,
  opportunity,
  meta,
]);
