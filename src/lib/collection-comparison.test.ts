import { expect, it } from "vitest";
import { candidateSnapshot } from "./collection-comparison";
import type { NotionGame } from "./types";

it("keeps missing measurements distinct and captures the collection revision and notes", () => {
  const game: NotionGame = {pageId:"a",bggId:1,name:"Example",collectionRevision:"2026-11-28T01:00Z",
    image:"",minPlayers:0,maxPlayers:4,bestPlayers:"",playTime:0,complexity:0,rating:0,playCount:0,bggLink:"",comment:"家庭聚會"};
  const snapshot = candidateSnapshot(game);
  game.comment = "新筆記";
  expect(snapshot.values).toEqual({人數:"未提供",時間:"未提供",難度:"未提供",玩家評分:"未提供",收藏筆記:"家庭聚會"});
  expect(snapshot.revision).toBe("2026-11-28T01:00Z");
});
