import {expect,it} from "vitest";
import {readReadingNotes, saveReadingNote, matchesRecord} from "./reading-notes";
it("retains damaged records and rejects blank personal notes",()=>{
  localStorage.clear();
  localStorage.setItem("reading-note.v1.broken","broken");
  const note={id:"a",gameId:"harbor",gameName:"港灣",version:"v1",savedAt:1,text:"  船  "};
  saveReadingNote(localStorage,note);
  expect(()=>saveReadingNote(localStorage,{...note,text:" "})).toThrow();
  expect(readReadingNotes(localStorage)).toEqual({notes:[{...note,text:"船"}],invalid:1});
  expect(localStorage.getItem("reading-note.v1.broken")).toBe("broken");
  expect(matchesRecord(" ＡＢ ",["abacus"])).toBe(true);
});
