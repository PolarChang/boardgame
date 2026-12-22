import { describe, expect, it } from "vitest";
import { analyzePreference, type AnalyzerGame } from "./collection-analyzer";
import { eligibleStyleGames, findStyleGames, getStyleAudit, playstyleCounts, playstyles, styleMembership } from "./analyzer-playstyles";
import evidence from "./analyzer-playstyle-evidence.json";

const g=(id:number,title=String(id),english=title):AnalyzerGame=>({id,title,english,tags:null});

// 固定的 151 款已審核資料，依 evidence keys 建立測試樣本，並非現場館藏。
const auditedGames=Object.keys(evidence).map(id=>g(Number(id)));
const expectedCounts=[
  [97,47,7],
  [124,27,0],
  [51,100,0],
  [102,47,2],
  [48,101,2],
  [150,1,0],
  [100,48,3],
  [23,128,0],
];
const expectedUnknown:Record<string,string[]>={
  "402366":["space","engine","market","deduction"],
  "329379":["space","market","deduction"],
  "420931":["engine"],
  "356080":["deduction"],
  "213460":["space"],
  "266121":["space"],
  "330084":["space"],
  "228867":["space"],
  "239307":["space"],
};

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

describe("fixed audited playstyle evidence",()=>{
  it("contains 151 unique eligible BGG IDs and eight distinct styles",()=>{
    expect(auditedGames).toHaveLength(151);
    expect(new Set(auditedGames.map(x=>x.id)).size).toBe(151);
    expect(Object.keys(evidence).every(id=>/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)))).toBe(true);
    expect(eligibleStyleGames(auditedGames)).toEqual(auditedGames);
    expect(playstyles).toHaveLength(8);
    expect(new Set(playstyles.map(s=>s.id)).size).toBe(8);
  });

  it("matches the audited yes, no and unknown counts in catalogue style order",()=>{
    const counts=playstyles.map(s=>{
      const {yes,no,unknown}=playstyleCounts(auditedGames,s.id);
      expect(yes+no+unknown).toBe(151);
      return [yes,no,unknown];
    });
    expect(counts).toEqual(expectedCounts);
    expect([0,1,2].map(i=>counts.reduce((sum,row)=>sum+row[i],0))).toEqual([695,499,14]);
  });

  it("has valid sources, notes and disjoint positive and negative evidence",()=>{
    const styles=new Set<string>(playstyles.map(s=>s.id));
    for(const {id} of auditedGames){
      const audit=getStyleAudit(id);
      expect(audit,`BGG ${id}`).toBeDefined();
      if(!audit) throw new Error(`Missing audit for BGG ${id}`);
      expect(audit.note.trim().length,`BGG ${id}`).toBeGreaterThan(0);
      expect(audit.sources.length,`BGG ${id}`).toBeGreaterThan(0);
      for(const source of audit.sources){
        const url=new URL(source);
        expect(url.protocol,`BGG ${id}`).toBe("https:");
        expect(url.hostname,`BGG ${id}`).not.toBe("");
      }
      const yes=new Set<string>(audit.yes);
      const no=new Set<string>(audit.no);
      for(const key of [...yes,...no]) expect(styles.has(key),`BGG ${id}: ${key}`).toBe(true);
      expect([...yes].filter(key=>no.has(key)),`BGG ${id}`).toEqual([]);
      for(const {id:key} of playstyles){
        const expected=yes.has(key)?"yes":no.has(key)?"no":"unknown";
        expect(styleMembership(id,key),`BGG ${id}: ${key}`).toBe(expected);
      }
    }
  });

  it("keeps exactly 14 unresolved cells across nine IDs out of negative results",()=>{
    const actual:Record<string,string[]>={};
    for(const {id} of auditedGames){
      const unknown=playstyles.filter(s=>styleMembership(id,s.id)==="unknown").map(s=>s.id).sort();
      if(unknown.length) actual[String(id)]=unknown;
    }
    expect(Object.keys(actual)).toHaveLength(9);
    expect(actual).toEqual(Object.fromEntries(Object.entries(expectedUnknown).map(([id,keys])=>[id,[...keys].sort()])));
    for(const {id:key} of playstyles){
      const expectedIds=Object.entries(expectedUnknown).filter(([,keys])=>keys.includes(key)).map(([id])=>Number(id)).sort((a,b)=>a-b);
      const unknown=findStyleGames(auditedGames,key,"unknown","").map(x=>x.id).sort((a,b)=>a-b);
      const negative=new Set(findStyleGames(auditedGames,key,"no","").map(x=>x.id));
      expect(unknown,key).toEqual(expectedIds);
      expect(expectedIds.filter(id=>negative.has(id)),key).toEqual([]);
    }
  });

  it("keeps unaudited new games unknown without evidence",()=>{
    expect(getStyleAudit(9000001)??null).toBeNull();
    for(const {id} of playstyles){
      expect(styleMembership(9000001,id)).toBe("unknown");
      expect(playstyleCounts([g(9000001)],id)).toEqual({yes:0,no:0,unknown:1});
    }
  });
});
