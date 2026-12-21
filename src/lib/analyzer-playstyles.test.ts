import { describe, expect, it } from "vitest";
import { analyzePreference, type AnalyzerGame } from "./collection-analyzer";
import { eligibleStyleGames, findStyleGames, getStyleAudit, playstyleCounts, playstyles, styleMembership } from "./analyzer-playstyles";
const g=(id:number,title=String(id),english=title):AnalyzerGame=>({id,title,english,tags:null});
describe("owned collection custom playstyles",()=>{
  it("has eight evidence-backed categories; a game can match more than one",()=>{
    expect(playstyles).toHaveLength(8);
    expect(styleMembership(163412,"space")).toBe("yes");
    expect(styleMembership(163412,"actions")).toBe("yes");
    expect(styleMembership(163412,"map")).toBe("no");
    expect(getStyleAudit(163412)?.sources[0]).toMatch(/^https:/);
  });
  it("excludes the mislabeled expansion, dedupes and keeps new games as unknown",()=>{
    const list=eligibleStyleGames([g(163412),g(163412),g(280885),g(9000001),g(224517)]);
    expect(playstyleCounts(list,"space")).toEqual({yes:1,no:1,unknown:1});
    expect(list.map(x=>x.id)).toEqual([163412,9000001,224517]);
  });
  it("filters by live membership and Chinese or English title (without promoting unknown)",()=>{
    const list=[g(182874,"奧地利大飯店","Grand Austria Hotel"),g(9000001,"另一本體","Unknown Hotel")];
    expect(findStyleGames(list,"actions","yes","austria").map(x=>x.id)).toEqual([182874]);
    expect(findStyleGames(list,"actions","yes","奧地利").map(x=>x.id)).toEqual([182874]);
    expect(findStyleGames(list,"actions","yes","不存在")).toEqual([]);
    expect(findStyleGames(list,"actions","unknown","hotel").map(x=>x.id)).toEqual([9000001]);
  });
  it("does not use an unknown rating as a negative",()=>{
    const games=[g(42),g(9000001),g(163412)];
    const pref=analyzePreference(games,{"42":10,"9000001":1,"163412":3},x=>styleMembership(x.id,"map"));
    expect([pref.yes.length,pref.no.length,pref.unknown,pref.gap]).toEqual([1,1,1,null]);
  });
});
