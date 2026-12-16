import { getDetailedPlayLogs } from "@/lib/notion";
import DashboardClient from "./DashboardClient";

export const revalidate = 60;

export default async function DashboardPage() {
  const initialLogs = await getDetailedPlayLogs().catch(() => null);
  return <DashboardClient initialLogs={initialLogs} />;
}
