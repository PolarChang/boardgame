import { describe, expect, it } from "vitest";
import { analyzePreference, bggMembership, isScore, parseRatingBackup, tagIndex, type AnalyzerGame } from "./collection-analyzer";
const games: AnalyzerGame[] = Array.from({ length:12 }, (_,i)=>({ id:i+1,title:String(i+1),english:"",tags:i===10?null:{categories:i<5||i===11?["E","E"]:[],mechanics:[]} }));
const ratings = { 1:9,2:8,3:8,4:8,5:8,6:7,7:8,8:7,9:7,10:7,11:10 };
const analyze = (r:typeof ratings) => analyzePreference(games,r,g=>bggMembership(g,"categories","E"));
describe("館藏分析",()=>{
  it("隔開標籤分布、有效評分和未知標籤",()=>{
    expect(tagIndex(games,"categories")).toEqual([{label:"E",count:6}]);
    const r=analyze(ratings);
    expect([r.gap,r.yes.length,r.no.length,r.unknown]).toEqual([1,5,5,1]);
  });
  it("改分和清除後重新算；兩組各須五筆",()=>{
    expect(analyze({...ratings,1:7}).gap).toBe(.6);
    expect(analyze({...ratings,1:0}).gap).toBeNull();
    expect(analyzePreference(games,{},()=> "yes").gap).toBeNull();
  });
  it("只接受 1 到 10 整數；損毀、污染或版本錯誤的備份不接受",()=>{
    expect([0,1,5.5,10,11,"8"].map(isScore)).toEqual([false,true,false,true,false,false]);
    expect(parseRatingBackup('{"version":1,"ratings":{"3":8}}')).toEqual({3:8});
    for(const data of ['{"version":2,"ratings":{}}','{"version":1,"ratings":{"__proto__":4}}','{"version":1,"ratings":{"1":1.5}}','x'])
      expect(()=>parseRatingBackup(data)).toThrow();
  });
});
