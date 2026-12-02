import { z } from "zod";

export const recentReadingKey = "collection-recent-reading.v1";
export const readingViewNames = {rules:"查規則", source:"看原書", questions:"問細節", community:"規則討論"} as const;
const schema = z.object({
  gameId:z.string().min(1), title:z.string().min(1), version:z.string().min(1),
  displayVersion:z.string().optional(),
  view:z.enum(["rules","source","questions","community"]),
});
export type RecentReading = z.infer<typeof schema>;

export function readRecentReading(storage:Storage): RecentReading | null {
  try {
    const value=schema.safeParse(JSON.parse(storage.getItem(recentReadingKey) || "null"));
    return value.success ? value.data : null;
  } catch {return null;}
}
