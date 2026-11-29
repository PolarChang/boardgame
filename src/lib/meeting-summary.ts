interface MeetingEvent {
  id: string;
  title: string;
  start: string;
  deadline: string;
  closed?: boolean;
  done?: boolean;
  draft?: boolean;
  me?: {status: string} | null;
  rows?: {cancellationRequestedAt?: string; changeRequest?: unknown}[];
}

export interface MeetingSummary {
  kind: "host" | "registered" | "open";
  events: {id: string; title: string; start: string; status: string}[];
}

export function summarizeMeetings(events: MeetingEvent[], admin: boolean, now = Date.now()): MeetingSummary {
  const upcoming = events.filter(event => !event.closed && !event.done && Date.parse(event.start + "+08:00") >= now)
    .sort((a, b) => a.start.localeCompare(b.start));
  const personal = upcoming.filter(event => !event.draft && ["正取", "候補"].includes(event.me?.status ?? ""));
  const kind = admin ? "host" : personal.length ? "registered" : "open";
  const selected = admin ? upcoming : personal.length ? personal : upcoming.filter(event => !event.draft && Date.parse(event.deadline + "+08:00") > now);
  const summaries = selected.map(event => {
    const rows = admin ? event.rows ?? [] : [];
    const cancellations = rows.filter(row => row.cancellationRequestedAt).length;
    const changes = rows.filter(row => row.changeRequest).length;
    const pending = [cancellations && `取消申請 ${cancellations} 件`, changes && `同行變更 ${changes} 件`].filter(Boolean).join("、");
    const status = admin ? pending || (event.draft ? "草稿" : "目前無待處理申請") : kind === "registered" ? event.me!.status : "開放報名";
    return {id:event.id, title:event.title, start:event.start, status, pending: Boolean(pending)};
  });
  const visible = admin && summaries.some(event => event.pending) ? summaries.filter(event => event.pending) : summaries.slice(0, 3);
  return {kind, events: visible.map(({id,title,start,status}) => ({id,title,start,status}))};
}
