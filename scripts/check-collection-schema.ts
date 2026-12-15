/**
 * Collection Schema Audit & Optional 4-Game Patch CLI
 *
 * Usage:
 *   npm run check:collection-schema                       # Audit all Notion games
 *   npm run check:collection-schema -- --fix-new4         # Dry-run patch plan for the 4 new games
 *   npm run check:collection-schema -- --fix-new4 --apply # Apply non-destructive updates to Notion
 */
import { config } from "dotenv";
import { resolve } from "path";
import type { UpdatePageParameters } from "@notionhq/client/build/src/api-endpoints";
import { getGamesFromNotion, getNotionClient } from "../src/lib/notion";
import {
  auditCollectionSchema,
  NEW_FOUR_GAME_PATCHES,
  planCollectionPatches,
} from "../src/lib/collection-schema";

config({ path: resolve(process.cwd(), ".env.local") });

function richText(content: string) {
  return { rich_text: [{ text: { content } }] };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const fixNew4 = args.has("--fix-new4");
  const apply = args.has("--apply");
  const strict = args.has("--strict");
  const listAll = args.has("--list");

  const games = await getGamesFromNotion(true);
  const report = auditCollectionSchema(games);

  console.log(`\n=== Collection Schema Audit (${report.totalGames} games) ===`);
  console.log(`Games with missing fields: ${report.gamesWithIssues}`);
  for (const [field, count] of Object.entries(report.missingCounts)) {
    if (count > 0) {
      console.log(`  - ${field}: ${count}`);
    }
  }
  if (listAll || report.issues.length <= 25) {
    for (const issue of report.issues) {
      console.log(`  * ${issue.name} (BGG #${issue.bggId}): missing ${issue.missingFields.join(", ")}`);
    }
  }

  if (fixNew4) {
    const planned = planCollectionPatches(games, NEW_FOUR_GAME_PATCHES);
    console.log(`\n=== 4 New Games Patch Plan (${apply ? "APPLY" : "DRY-RUN"}) ===`);
    if (planned.length === 0) {
      console.log("All 4 target games already have chineseName, bestPlayers, and publisher filled (or were not found).");
    } else {
      for (const item of planned) {
        console.log(`- ${item.name} (BGG #${item.bggId}, pageId=${item.pageId})`);
        for (const [key, value] of Object.entries(item.updates)) {
          console.log(`    ${key} -> "${value}"`);
        }
      }

      if (apply) {
        const notion = getNotionClient();
        for (const item of planned) {
          const properties: UpdatePageParameters["properties"] = {};
          if (item.updates.chineseName) {
            properties["Chinese Name"] = richText(item.updates.chineseName);
          }
          if (item.updates.bestPlayers) {
            properties["Best Player Count"] = richText(item.updates.bestPlayers);
          }
          if (item.updates.publisher) {
            properties["Publisher"] = richText(item.updates.publisher);
          }
          await notion.pages.update({
            page_id: item.pageId,
            properties,
          });
          console.log(`  [UPDATED] ${item.name}`);
        }
      } else {
        console.log("\nDry-run only. No Notion pages were modified.");
        console.log("To apply, run: npm run check:collection-schema -- --fix-new4 --apply");
      }
    }
  }

  if (strict && report.gamesWithIssues > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Schema audit failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
