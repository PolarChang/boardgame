import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clubHandler, recommendTableLineup } from "./meet.js";

const token = "a".repeat(64);
const oldAdmin = "b".repeat(64);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
describe("meeting roles and existing registrations", () => {
  let db: any;
  let put: ReturnType<typeof vi.fn>;
  let call: (action?: string, body?: object, admin?: boolean, cookie?: string) => Promise<any>;
  beforeEach(() => {
    vi.stubEnv("MEETING_ADMIN_BRIDGE_SECRET", "bridge-secret");
    db = { adminHash: hash(oldAdmin), catalog: [], members: { [hash(token)]: { name: "既有玩家", active: true } }, events: [{ id: "existing-event", title: "既有場次", area: "台北", start: "2099-01-02T18:00", end: "2099-01-02T22:00", deadline: "2099-01-01T18:00", rows: [], log: [] }] };
    put = vi.fn(async (_path, data) => { db = JSON.parse(data); });
    const handler = clubHandler("club/v1.json", { get: async () => ({ stream: JSON.stringify(db), blob: { etag: '"existing"' } }), put });
    call = async (action, body = {}, admin = false, cookie = token) => {
      const result: any = { statusCode: 200, headers: {} };
      const res = { setHeader: (k: string,v: string) => { result.headers[k]=v; }, status: (s: number) => { result.statusCode=s; return res; }, json: (value: any) => { result.body=value; return result; } };
      await handler({ method: action ? "POST" : "GET", body: { action,...body }, headers: { host: "meeting.test", cookie: `club=${cookie}`, ...(admin ? { "x-meeting-admin": "bridge-secret" } : {}) } },res);
      return result;
    };
  });
  afterEach(() => vi.unstubAllEnvs());
  describe("published seats", () => {
    const event = "existing-event";
    const publish = { event, useSavedTables: true, address: "舊地址", travel: "舊交通",
      gameNotes: "舊安排", arrivalContact: "小林", teachingStart: "18:00" };
    beforeEach(async () => {
      await call("join", { event, companions: ["同行"], pref: ["中"] });
      const current = db.events[0];
      current.tables = [{ id: "a", name: "A", game: "甲", capacity: 4 }, { id: "b", name: "B", game: "乙", capacity: 2 }];
      current.rows[0].table = "A｜甲";
      current.rows[1].table = "B｜乙";
    });

    it("isolates same-name invitations before and after republishing", async () => {
      const other = "b".repeat(64);
      db.members[hash(other)] = { name: "同名", active: true };
      const current = db.events[0];
      for (const row of current.rows) { row.name = "同名"; delete row.groupId; }
      current.rows[1].uid = hash(other);
      current.featuredGame = "甲";
      current.backupGame = "乙";
      const read = async (key: string) => (await call(undefined, {}, false, key)).body.events[0];
      for (const key of [token, other]) {
        expect(await read(key)).toMatchObject({ tables: [], attendees: [], featuredGame: "", backupGame: "" });
      }
      expect((await call("publish", publish, true)).statusCode).toBe(200);
      for (const [key, game] of [[token, "甲"], [other, "乙"]]) {
        const view = await read(key);
        expect(view.tables).toMatchObject([{ game }]);
        expect(view.attendees).toHaveLength(1);
        expect(JSON.stringify(view)).not.toContain(game === "甲" ? "乙" : "甲");
      }
      const [a,b] = db.events[0].rows;
      [a.table,b.table] = [b.table,a.table];
      expect((await call("publish", publish, true)).statusCode).toBe(200);
      expect((await read(token)).tables).toMatchObject([{ game: "乙" }]);
      expect((await read(other)).tables).toMatchObject([{ game: "甲" }]);
    });

    it("keeps legacy seats private until a successful republish", async () => {
      const current = db.events[0];
      Object.assign(current, publish, { published: true });
      for (const [index, tableId] of ["a", "b"].entries()) {
        const row = current.rows[index];
        const response = await call("editTableRoster", {
          event, tableId, kind: "remove", row: row.id, previousName: row.name,
        }, true);
        expect(response.statusCode).toBe(200);
      }
      const before = (await call()).body.events[0];
      expect(before.me).toMatchObject({ table: "A｜甲", companions: [{ table: "" }] });
      expect(JSON.stringify(before)).not.toContain(current.rows[0].id);
      expect((await call(undefined, {}, true)).body.events[0].rows[0].table).toBe("");
      put.mockRejectedValueOnce(new Error("offline"));
      const next = { ...publish, address: "新地址", travel: "新交通", teachingStart: "19:00", arrivalContact: "小王", gameNotes: "新安排" };
      expect((await call("publish", next, true)).statusCode).toBe(503);
      expect((await call()).body.events[0]).toEqual(before);
      expect((await call("publish", next, true)).statusCode).toBe(200);
      expect((await call()).body.events[0]).toMatchObject({
        address: "新地址", travel: "新交通", teachingStart: "19:00", arrivalContact: "小王", gameNotes: "新安排",
        me: { table: "", companions: [{ table: "" }] },
      });
    });

    it.each([{ area: "新北" }, { start: "2099-01-02T19:00" }, { draft: true }])(
      "withdraws private details when the event is unpublished by %o", async change => {
        await call("publish", publish, true);
        const edit = { ...db.events[0], event, ...change };
        expect((await call("edit", edit, true)).statusCode).toBe(200);
        const response = (await call()).body;
        expect(JSON.stringify(response)).not.toContain("舊地址");
        expect(JSON.stringify(response)).not.toContain("A｜甲");
      },
    );

    it("rejects stale publications and prevents duplicate writes on retry", async () => {
      const version = (await call(undefined, {}, true)).body.events[0].rosterVersion;
      const request = { ...publish, rosterVersion: version, publicationId: "retry-1" };
      expect((await call("publish", request, true)).statusCode).toBe(200);
      const stored = JSON.stringify(db);
      expect((await call("publish", request, true)).statusCode).toBe(200);
      expect(JSON.stringify(db)).toBe(stored);
      const stale = { ...request, address: "過期", publicationId: "retry-2" };
      expect((await call("publish", stale, true)).statusCode).toBe(409);
      expect(JSON.stringify(db)).toBe(stored);
    });
  });

  it("accepts an existing invitation exclusively as a player", async () => {
    const result = await call("login",{ key: token });
    expect(result.statusCode).toBe(200);
    expect(result.body.admin).toBe(false);
    expect(result.body.members).toBeUndefined();
    expect(result.headers["Set-Cookie"]).toContain(`club=${token}`);
  });
  it("saves the nine-person roster in a draft with details pending", async () => {
    const roster = Array.from({ length: 7 }, (_, index) => ({
      name: `玩家 ${index}`,
      notionPlayerId: `11111111-2222-4333-8444-55555555555${index}`,
      ...(index < 2 ? { companions: [`同行 ${index}`] } : {}),
    }));
    const created = await call("create", {
      title: "九人場次", start: "2027-01-09T13:00", draft: true, capacity: 9, roster,
    }, true);
    expect(created.statusCode).toBe(200);
    expect(created.body.events[0]).toMatchObject({ capacity: 9, count: 9, end: "", area: "", deadline: "" });
    expect((await call()).body.events).toHaveLength(1);
    const blocked = await call("edit", {
      event: created.body.selected, title: "九人場次", start: "2027-01-09T13:00", draft: true, capacity: 8,
    }, true);
    expect(blocked.statusCode).toBe(400);
  });
  it("can bind a new invitation to an existing Notion player without duplicating the identity", async () => {
    const notionPlayerId = "11111111-2222-4333-8444-555555555555";
    const result = await call("invite", { name: "熟客", notionPlayerId }, true);
    expect(result.statusCode).toBe(200);
    const invite = result.body.invite;
    expect((await call(undefined, {}, false, invite)).body.profile.notionPlayerId).toBe(notionPlayerId);
    expect((await call("invite", { name: "熟客", notionPlayerId }, true)).statusCode).toBe(400);
  });
  it("revokes a deleted invitation and restores its registrations under a new link", async () => {
    await call("join", { event: "existing-event", pref: ["中"] });
    const uid = hash(token);
    expect((await call("deleteInvite", { uid })).statusCode).toBe(403);
    expect((await call("deleteInvite", { uid }, true)).statusCode).toBe(200);
    expect((await call()).statusCode).toBe(401);
    expect((await call("login", { key: token })).statusCode).toBe(401);
    expect((await call("member", { uid, active: true }, true)).statusCode).toBe(400);
    expect(db.events[0].rows).toHaveLength(1);
    const restored = await call("restoreInvite", { uid }, true);
    expect(restored.body.invite).not.toBe(token);
    expect((await call()).statusCode).toBe(401);
    expect((await call(undefined, {}, false, restored.body.invite)).body.events[0].me.status).toBe("正取");
  });
  it("publishes saved assignments with no address and leaves unassigned players pending", async () => {
    const event = "existing-event";
    expect((await call("join", { event, companions: ["同行"], pref: ["中"] })).statusCode).toBe(200);
    db.events[0].rows[0].table = "A 桌｜遊戲";
    const legacy = await call("publish", { event, tables: {} }, true);
    expect(legacy.statusCode).toBe(400);
    const published = await call("publish", {
      event, useSavedTables: true, address: "", tables: { [db.events[0].rows[0].id]: "不可覆寫" },
    }, true);
    expect(published.statusCode).toBe(200);
    expect((await call()).body.events[0]).toMatchObject({ published: true, address: "", me: { table: "A 桌｜遊戲" } });
    expect(db.events[0].rows[1].table).toBeUndefined();
  });
  it("keeps a requested cancellation seated until the organizer approves it", async () => {
    await call("join", { event: "existing-event", pref: ["中"] });
    const row = db.events[0].rows[0];
    const requested = await call("requestCancellation", { event: "existing-event", row: "ignored" });
    expect(requested.body.events[0]).toMatchObject({
      count: 1, me: { status: "正取", cancellationRequested: true },
    });
    expect((await call("cancel", { event: "existing-event", row: row.id })).statusCode).toBe(403);
    await call("cancel", { event: "existing-event", row: row.id }, true);
    expect((await call()).body.events[0]).toMatchObject({
      count: 0, me: { status: "取消", cancellationRequested: false },
    });
  });
  it("admits the organizer and five companions in a single registration", async () => {
    const event = "existing-event";
    const result = await call("join", {
      event, companions: ["甲", "乙", "丙", "丁", "戊"], pref: ["中"],
    });
    expect(result.body.events[0]).toMatchObject({ count: 6, waiting: 0, me: { status: "正取" } });
    expect(new Set(db.events[0].rows.map((row: { groupId: string }) => row.groupId)).size).toBe(1);
    expect((await call("join", { event, companions: ["己"], pref: ["中"] })).statusCode).toBe(400);
    expect(db.events[0].rows).toHaveLength(6);
  });

  it("requires approval of companion changes and preserves the other seats", async () => {
    const event = "existing-event";
    await call("join", { event, companions: ["甲", "乙"], pref: ["中"] });
    const [, first, second] = db.events[0].rows;
    const stranger = await call("invite", { name: "他團玩家" }, true);
    expect((await call("requestCompanionChange", {
      event, row: first.id, kind: "remove",
    }, false, stranger.body.invite)).statusCode).toBe(403);
    expect((await call("requestCompanionChange", {
      event, row: first.id, kind: "replace", name: "丙",
    })).statusCode).toBe(200);
    expect((await call()).body.events[0]).toMatchObject({ count: 3, me: { companions: [
      { name: "甲", changeRequest: { kind: "replace", name: "丙" } }, { name: "乙" },
    ] } });
    expect((await call("resolveCompanionChange", { event, row: first.id, decision: "approve" })).statusCode).toBe(403);
    await call("resolveCompanionChange", { event, row: first.id, decision: "approve" }, true);
    await call("requestCompanionChange", { event, row: second.id, kind: "remove" });
    expect((await call()).body.events[0].count).toBe(3);
    await call("resolveCompanionChange", { event, row: second.id, decision: "approve" }, true);
    expect((await call()).body.events[0]).toMatchObject({ count: 2, me: {
      companions: [{ name: "丙" }], removedCompanions: ["乙"],
    } });
  });

  it("lets only an administrator directly adjust a companion on a draft", async () => {
    const event = "existing-event";
    await call("join", { event, companions: ["甲", "乙"], pref: ["中"] });
    const [leader, first, second] = db.events[0].rows;
    db.events[0].draft = true;
    expect((await call("editCompanion", { event, row: first.id, kind: "remove" })).statusCode).toBe(403);
    expect((await call("editCompanion", { event, row: leader.id, kind: "remove" }, true)).statusCode).toBe(400);
    expect((await call("editCompanion", { event, row: first.id, kind: "replace", name: "乙" }, true)).statusCode).toBe(400);
    expect((await call("editCompanion", { event, row: first.id, kind: "replace", name: "丙" }, true)).statusCode).toBe(200);
    expect((await call("editCompanion", { event, row: second.id, kind: "remove" }, true)).statusCode).toBe(200);
    const saved = (await call("read", {}, true)).body.events[0];
    expect(saved.count).toBe(2);
    expect(saved.rows).toMatchObject([
      { id: leader.id, status: "正取" }, { id: first.id, name: "丙", status: "正取" },
      { id: second.id, name: "乙", status: "取消" },
    ]);
  });

  it("waitlists a party together, keeps later applicants behind it, and promotes only when it fits", async () => {
    const event = "existing-event";
    for (let i = 0; i < 5; i++) {
      expect((await call("guest", { event, name: `Guest ${i}`, pref: ["中"] }, true)).statusCode).toBe(200);
    }
    expect((await call("join", { event, companions: ["同行一"], pref: ["中"] })).body.events[0]).toMatchObject({
      count: 5, waiting: 2, me: { status: "候補", waitPosition: 1, companions: [{ name: "同行一" }] },
    });
    const invite = await call("invite", { name: "下一位" }, true);
    expect((await call("join", { event, pref: ["中"] }, false, invite.body.invite)).body.events[0].me).toMatchObject({
      status: "候補", waitPosition: 2,
    });
    const leader = db.events[0].rows.find((row: { groupLeader?: boolean }) => row.groupLeader);
    expect((await call("promote", { event, row: leader.id }, true)).statusCode).toBe(400);
    await call("cancel", { event, row: db.events[0].rows[0].id }, true);
    expect((await call("promote", { event, row: leader.id }, true)).body.events[0]).toMatchObject({ count: 6, waiting: 1 });
    await call("requestCancellation", { event });
    expect((await call()).body.events[0].count).toBe(6);
    expect((await call("cancel", { event, row: leader.id }, true)).body.events[0]).toMatchObject({ count: 4, waiting: 1 });
  });

  it.each([["既有玩家"], ["甲", "甲"], ["一","二","三","四","五","六"], [" "]])(
    "rejects invalid companion names %j before changing seats",
    async (...names) => {
      const result = await call("join", { event: "existing-event", companions: names, pref: ["中"] });
      expect(result.statusCode).toBe(400);
      expect(put).not.toHaveBeenCalled();
    },
  );
  it("persists a player's signup under the existing member identity", async () => {
    expect((await call("join",{ event: "existing-event", pref: ["中"] })).statusCode).toBe(200);
    expect(db.events[0].rows[0].uid).toBe(hash(token));
    expect((await call()).body.events[0].me.status).toBe("正取");
    expect((await call("join",{ event: "existing-event", pref: ["中"] })).statusCode).toBe(400);
    expect(db.events[0].rows).toHaveLength(1);
  });
  it("preserves stable player identity and registration when an invitation is reissued", async () => {
    await call("join", { event: "existing-event", pref: ["中"] });
    const initial = await call("reissue", { uid: hash(token) }, true);
    const firstInvite = initial.body.invite;
    const playerId = db.members[hash(firstInvite)].playerId;
    expect(playerId).toEqual(expect.any(String));
    const reissued = await call("reissue", { uid: hash(firstInvite) }, true);
    const nextInvite = reissued.body.invite;
    expect(db.members[hash(nextInvite)].playerId).toBe(playerId);
    expect((await call(undefined, {}, false, nextInvite)).body.events[0].me.status).toBe("正取");
    expect((await call(undefined, {}, false, firstInvite)).statusCode).toBe(401);
  });
  it.each(["create","edit","invite","reissue","member","catalog","restore","guest","cancel","promote","publish","account","stop","finish","backup"])("rejects player management action %s without storage writes", async action => {
    const before=JSON.stringify(db);
    expect((await call(action,{ event: "existing-event" })).statusCode).toBe(403);
    expect(put).not.toHaveBeenCalled();
    expect(JSON.stringify(db)).toBe(before);
  });
  it("rejects old organizer-key login and cookie authentication", async () => {
    expect((await call("login",{ key: oldAdmin })).statusCode).toBe(401);
    expect((await call(undefined,{},false,oldAdmin)).statusCode).toBe(401);
  });
  it.each(["rotate","recover"])("disables %s even for administrators", async action => {
    expect((await call(action,{},true)).statusCode).toBe(410);
    expect(put).not.toHaveBeenCalled();
  });
  it("allows verified Boardgame administrators without a legacy key", async () => {
    const result=await call("create",{ title:"測試場次",area:"台北",start:"2099-02-02T18:00",end:"2099-02-02T22:00",deadline:"2099-02-01T18:00" },true,"");
    expect(result.statusCode).toBe(200);
    expect(result.body.admin).toBe(true);
    expect(db.events).toHaveLength(2);
    expect((await call(undefined,{},true,"")).body.events[0].title).toBe("測試場次");
  });

  it("supports custom fee, minPlayers, capacity up to 20, and validates bounds", async () => {
    const invalid = await call("create", {
      title: "無效門檻", area: "台北", start: "2099-03-02T18:00", end: "2099-03-02T22:00", deadline: "2099-03-01T18:00",
      capacity: 3, minPlayers: 4, fee: 450,
    }, true);
    expect(invalid.statusCode).toBe(400);

    const created = await call("create", {
      title: "兩人重策局", area: "台北", start: "2099-03-02T18:00", end: "2099-03-02T22:00", deadline: "2099-03-01T18:00",
      capacity: 12, minPlayers: 2, fee: 450,
      tables: [{ name: "A桌", game: "工業革命", capacity: 4 }, { name: "B桌", game: "火星殖民", capacity: 4 }],
    }, true);
    expect(created.statusCode).toBe(200);
    const eventId = created.body.selected;
    expect(created.body.events[0]).toMatchObject({ capacity: 12, minPlayers: 2, fee: 450 });
    expect(created.body.events[0].tables).toHaveLength(2);

    const tableA = created.body.events[0].tables[0].id;
    const joined = await call("join", { event: eventId, pref: ["重"], teachingRole: "can_teach", preferredTable: tableA });
    expect(joined.statusCode).toBe(200);
    const ev = joined.body.events.find((e: { id: string }) => e.id === eventId);
    expect(ev.me).toMatchObject({ status: "正取", teachingRole: "can_teach", preferredTable: "" });
    expect(ev.tables).toEqual([]);
    expect(ev.attendees).toEqual([]);
    const organizer = (await call(undefined, {}, true)).body.events.find((e: { id: string }) => e.id === eventId);
    expect(organizer.tables[0].selectedCount).toBe(1);
    expect(organizer.attendees[0]).toMatchObject({ name: "既有玩家", preferredTable: tableA });
    expect(organizer.attendees[0]).not.toHaveProperty("uid");
    expect(organizer.attendees[0]).not.toHaveProperty("paid");

    await call("guest", { event: eventId, name: "對手", pref: ["重"], teachingRole: "need_teaching" }, true);
    const confirmed = await call("confirmEvent", { event: eventId }, true);
    expect(confirmed.statusCode).toBe(200);
  });

  it("supports wish pool voting, deduplication, and admin-only removal", async () => {
    const event = "existing-event";
    const first = await call("voteWish", { event, game: "Brass: Birmingham" });
    expect(first.statusCode).toBe(200);
    expect(first.body.events[0].wishes).toMatchObject([{ game: "Brass: Birmingham", voteCount: 1, votedByMe: true }]);
    const wishId = first.body.events[0].wishes[0].id;

    const invited = await call("invite", { name: "第二位玩家" }, true);
    const upvoted = await call("voteWish", { event, game: "brass: birmingham" }, false, invited.body.invite);
    expect(upvoted.body.events[0].wishes).toHaveLength(1);
    expect(upvoted.body.events[0].wishes[0]).toMatchObject({ id: wishId, voteCount: 2, votedByMe: true });

    expect((await call("removeWish", { event, wishId })).statusCode).toBe(403);
    const unvoted = await call("voteWish", { event, wishId });
    expect(unvoted.body.events[0].wishes[0]).toMatchObject({ voteCount: 1, votedByMe: false });

    const removed = await call("removeWish", { event, wishId }, true);
    expect(removed.statusCode).toBe(200);
    expect(removed.body.events[0].wishes).toEqual([]);
  });

  it("exposes sanitized public showcase without authentication or PII", async () => {
    db.events[0].address = "台北市秘境路 99 號";
    db.events[0].featuredGame = "工業革命";
    await call("join", { event: "existing-event", pref: ["中"] });
    await call("create", { title: "私密草稿", start: "2099-05-01T18:00", draft: true }, true);

    const handler = clubHandler("club/v1.json", { get: async () => ({ stream: JSON.stringify(db), blob: { etag: '"existing"' } }), put });
    const result: any = { statusCode: 200, headers: {} };
    const res = { setHeader: (k: string, v: string) => { result.headers[k] = v; }, status: (s: number) => { result.statusCode = s; return res; }, json: (v: any) => { result.body = v; return result; } };
    await handler({ method: "GET", url: "/api/club?public=1", headers: { host: "meeting.test" } }, res);

    expect(result.statusCode).toBe(200);
    expect(result.body.public).toBe(true);
    expect(result.body.events).toHaveLength(1);
    expect(result.body.events[0]).toMatchObject({ id: "existing-event", title: "既有場次", featuredGame: "", count: 1, fee: 300, minPlayers: 4 });
    expect(result.body.events[0]).not.toHaveProperty("address");
    expect(result.body.events[0]).not.toHaveProperty("rows");
    expect(result.body.events[0]).not.toHaveProperty("attendees");
    expect(result.body).not.toHaveProperty("members");
  });

  it("computes historical memberStats for admin and triggers optional onNotify hook", async () => {
    const eventsFired: any[] = [];
    const handler = clubHandler(
      "club/v1.json",
      { get: async () => ({ stream: JSON.stringify(db), blob: { etag: '"existing"' } }), put },
      { onNotify: async (item: any) => { eventsFired.push(item); } },
    );
    const run = async (action?: string, body: object = {}, admin = false) => {
      const result: any = { statusCode: 200, headers: {} };
      const res = { setHeader: (k: string, v: string) => { result.headers[k] = v; }, status: (s: number) => { result.statusCode = s; return res; }, json: (v: any) => { result.body = v; return result; } };
      await handler({ method: action ? "POST" : "GET", body: { action, ...body }, headers: { host: "meeting.test", cookie: `club=${token}`, ...(admin ? { "x-meeting-admin": "bridge-secret" } : {}) } }, res);
      return result;
    };

    await run("join", { event: "existing-event", pref: ["中"] });
    const rowId = db.events[0].rows[0].id;
    const accounted = await run("account", { event: "existing-event", row: rowId, due: 300, paid: 300, attend: "到場" }, true);
    expect(accounted.body.memberStats[hash(token)]).toEqual({ attended: 1, absent: 0, cancelled: 0 });
    expect((await run()).body.memberStats).toBeUndefined();

    await run("cancel", { event: "existing-event", row: rowId }, true);
    await new Promise(r => setTimeout(r, 10));
    expect(eventsFired).toEqual([expect.objectContaining({ type: "cancel", eventId: "existing-event", rowId })]);
  });

  it("preserves table IDs and player preferredTable when organizer edits event without table IDs", async () => {
    const created = await call("create", {
      title: "桌次保留測試", area: "台北", start: "2099-06-01T14:00", end: "2099-06-01T18:00", deadline: "2099-05-31T20:00",
      capacity: 8, minPlayers: 4, fee: 300,
      tables: [{ name: "A桌", game: "工業革命", capacity: 4 }, { name: "B桌", game: "火星殖民", capacity: 4 }],
    }, true);
    const eventId = created.body.selected;
    const [tableA, tableB] = created.body.events[0].tables;

    const joined = await call("join", { event: eventId, pref: ["重"], teachingRole: "need_teaching", preferredTable: tableA.id });
    expect(joined.statusCode).toBe(200);

    // Organizer edits only the deadline; tables payload omits IDs (simulating textarea save).
    const edited = await call("edit", {
      event: eventId,
      title: "桌次保留測試", area: "台北", start: "2099-06-01T14:00", end: "2099-06-01T18:00", deadline: "2099-05-31T22:00",
      capacity: 8, minPlayers: 4, fee: 300,
      tables: [{ name: "A桌", game: "工業革命", capacity: 4 }, { name: "B桌", game: "火星殖民", capacity: 4 }, { name: "C桌", game: "方舟動物園", capacity: 4 }],
    }, true);
    expect(edited.statusCode).toBe(200);
    const updated = edited.body.events.find((e: { id: string }) => e.id === eventId);
    expect(updated.tables[0].id).toBe(tableA.id);
    expect(updated.tables[1].id).toBe(tableB.id);
    expect(updated.tables[2].id).toBeTruthy();
    expect(updated.tables[0].selectedCount).toBe(1);
    expect(updated.rows[0].preferredTable).toBe(tableA.id);

    // Player can still update registration without hitting "找不到指定的桌次".
    const updatedReg = await call("registration", { event: eventId, pref: ["中", "重"], wish: "想玩工業革命" });
    expect(updatedReg.statusCode).toBe(200);
    expect(updatedReg.body.events.find((e: { id: string }) => e.id === eventId).me.preferredTable).toBe("");
    expect(db.events.find((e: { id: string }) => e.id === eventId).rows[0].preferredTable).toBe(tableA.id);
  });

  it("allows organizer to set lineup and sync table game while preserving table IDs", async () => {
    const created = await call("create", {
      title: "定桌測試場", area: "台北", start: "2099-06-02T14:00", end: "2099-06-02T16:00", deadline: "2099-06-01T20:00",
      tables: [{ name: "A桌", game: "待定", capacity: 4 }],
    }, true);
    const eventId = created.body.selected;
    const tableA = created.body.events[0].tables[0].id;
    await call("join", { event: eventId, pref: ["中"], preferredTable: tableA });

    expect((await call("setLineup", { event: eventId, featuredGame: "卡斯卡迪亞" })).statusCode).toBe(403);

    const applied = await call("setLineup", {
      event: eventId,
      featuredGame: "卡斯卡迪亞",
      backupGame: "璀璨寶石",
      teachingMinutes: 70,
      teachingMode: "有新手・安排現場教學",
      syncTable: true,
      tableId: tableA,
    }, true);
    expect(applied.statusCode).toBe(200);
    const ev = applied.body.events.find((e: { id: string }) => e.id === eventId);
    expect(ev).toMatchObject({
      featuredGame: "卡斯卡迪亞",
      backupGame: "璀璨寶石",
      teachingMinutes: 70,
      teachingMode: "有新手・安排現場教學",
    });
    expect(ev.tables[0]).toMatchObject({ id: tableA, name: "A桌", game: "卡斯卡迪亞", selectedCount: 1 });
  });

  it("recommends primary and backup games by wish votes, player count, time with teaching, and teacher availability", () => {
    const games = [
      { name: "Brass: Birmingham", chineseName: "工業革命：伯明罕", minPlayers: 2, maxPlayers: 4, bestPlayers: "4", playTime: 90, complexity: 3.87, rating: 8.6 },
      { name: "7 Wonders Duel", chineseName: "七大奇蹟：對決", minPlayers: 2, maxPlayers: 2, bestPlayers: "2", playTime: 30, complexity: 2.2, rating: 8.1 },
      { name: "Heat: Pedal to the Metal", chineseName: "極速賽車", minPlayers: 1, maxPlayers: 6, bestPlayers: "4,5,6", playTime: 60, complexity: 2.2, rating: 8.0 },
      { name: "Wingspan", chineseName: "展翅翱翔", minPlayers: 1, maxPlayers: 5, bestPlayers: "3,4", playTime: 65, complexity: 2.5, rating: 8.1 },
      { name: "Cascadia", chineseName: "卡斯卡迪亞", minPlayers: 1, maxPlayers: 4, bestPlayers: "2,3,4", playTime: 45, complexity: 1.85, rating: 7.9 },
    ];
    const wishes = [
      { game: "工業革命：伯明罕", voteCount: 5 },
      { game: "展翅翱翔", voteCount: 3 },
      { game: "極速賽車", voteCount: 2 },
      { game: "卡斯卡迪亞", voteCount: 1 },
    ];

    type LineupOptions = Omit<NonNullable<Parameters<typeof recommendTableLineup>[0]>, "games" | "wishes"> & {
      games: typeof games;
      wishes: typeof wishes;
    };
    const recommendFixtureLineup = recommendTableLineup as (options: LineupOptions) => ReturnType<typeof recommendTableLineup>;

    // Scenario A: 4 players, 90 min, 1 newbie, teacher available -> Brass (90+30=120) excluded by time, Duel excluded by players;
    // Wingspan (65+20=85, 3 votes) is primary, Heat (60+20=80, 2 votes) is backup.
    const withTeacher = recommendFixtureLineup({ games, wishes, playerCount: 4, availableMinutes: 90, hasNewbie: true, hasTeacher: true });
    expect(withTeacher.primary?.name).toBe("展翅翱翔");
    expect(withTeacher.primary?.totalMinutes).toBe(85);
    expect(withTeacher.backup?.name).toBe("極速賽車");
    expect(withTeacher.excluded).toEqual({ players: 1, time: 1, teaching: 0 });

    // Scenario B: 4 players, 90 min, 1 newbie, NO teacher -> Wingspan (2.5) and Brass (3.87) excluded by teaching gate;
    // Heat (2.2, 2 votes) becomes primary, Cascadia (1.85, 1 vote) becomes backup.
    const withoutTeacher = recommendFixtureLineup({ games, wishes, playerCount: 4, availableMinutes: 90, hasNewbie: true, hasTeacher: false });
    expect(withoutTeacher.primary?.name).toBe("極速賽車");
    expect(withoutTeacher.backup?.name).toBe("卡斯卡迪亞");
    expect(withoutTeacher.excluded.teaching).toBe(2);
  });
});
