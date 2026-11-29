import { z } from "zod";

const prefix = "reading-note.v1.";
const schema = z.object({id:z.string(), gameId:z.string(), gameName:z.string(), version:z.string(), text:z.string(), savedAt:z.number()});
export type ReadingNote = z.infer<typeof schema>;

export function saveReadingNote(storage:Storage, note:ReadingNote) {
  const normalized = schema.parse({...note,text:note.text.trim()});
  if (!normalized.text) throw new Error("請輸入筆記。");
  storage.setItem(prefix+normalized.id,JSON.stringify(normalized));
}
export function readReadingNotes(storage:Storage) {
  const notes:ReadingNote[] = [];
  let invalid = 0;
  for(let index=0; index<storage.length; index++) {
    const key=storage.key(index);
    if(!key?.startsWith(prefix)) continue;
    const raw=storage.getItem(key);
    try {notes.push(schema.parse(JSON.parse(raw ?? "null")));} catch {invalid++;}
  }
  return {notes:notes.sort((a,b)=>b.savedAt-a.savedAt),invalid};
}

export function matchesRecord(query:string, values:string[]) {
  const normalize=(value:string)=>value.normalize("NFKC").toLocaleLowerCase().trim();
  const needle=normalize(query);
  return !needle || values.some(value=>normalize(value).includes(needle));
}
