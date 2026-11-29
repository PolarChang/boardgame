import { expect, it } from "vitest";
import { summarizeMeetings } from "./meeting-summary";

const now = Date.parse("2026-11-28T10:00+08:00");
const open = {id:"a",title:"公開場",start:"2026-11-29T12:00",deadline:"2026-11-28T11:00"};

it("excludes drafts, elapsed deadlines and cancelled registrations from personal results", () => {
  const events = [open, {...open,id:"draft",draft:true}, {...open,id:"late",deadline:"2026-11-28T10:00"}, {...open,id:"closed",closed:true}];
  expect(summarizeMeetings(events,false,now).events.map(e=>e.id)).toEqual(["a"]);
  for (const status of ["正取","候補"]) {
    const personal = summarizeMeetings([...events,{...open,id:"mine",me:{status}}],false,now);
    expect(personal.kind).toBe("registered");
    expect(personal.events.map(e=>e.status)).toEqual([status]);
  }
  expect(summarizeMeetings([{...open,me:{status:"取消"}}],false,now).kind).toBe("open");
});

it("lists pending work across events and emits only summary fields", () => {
  const result = summarizeMeetings([open,{...open,id:"b",rows:[{cancellationRequestedAt:"today"},{changeRequest:{}}]}],true,now);
  expect(result.events).toEqual([{id:"b",title:open.title,start:open.start,status:"取消申請 1 件、同行變更 1 件"}]);
  expect(summarizeMeetings([],true,now)).toEqual({kind:"host",events:[]});
});
