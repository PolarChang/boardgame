import { fetchPublicKnowledgeRules } from "@/lib/site-discovery";
import KnowledgeGameClient from "./KnowledgeGameClient";

export const revalidate = 60;

export default async function KnowledgeTemplatePage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const initialRules = await fetchPublicKnowledgeRules(gameId).catch(() => null);

  return <KnowledgeGameClient gameId={gameId} initialRules={initialRules} />;
}
