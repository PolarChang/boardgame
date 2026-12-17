import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site-metadata";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollectionGames } from "@/lib/collection-games";
import { parseDesigners } from "@/lib/designer";
import { decodeHtmlEntities, formatBestPlayers, formatComplexity } from "@/lib/game-display";
import GameRulesEntry from "@/components/GameRulesEntry";
import GamePlayRecords from "@/components/GamePlayRecords";
import SpotifyMusicRecommendation from "@/components/SpotifyMusicRecommendation";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const games = await getCollectionGames().catch(() => null);
  const game = games?.find((item) => item.pageId === id);
  if (!game) {
    return { title: "找不到遊戲" };
  }
  const englishName = decodeHtmlEntities(game.name);
  const chineseName = decodeHtmlEntities(game.chineseName).trim();
  const primaryName = chineseName || englishName;
  const title =
    chineseName && chineseName !== englishName
      ? `${chineseName}（${englishName}）`
      : primaryName;
  const complexityText = formatComplexity(game.complexity, "");
  const summaryParts = [
    game.minPlayers && game.maxPlayers ? `${game.minPlayers}–${game.maxPlayers} 人` : null,
    game.playTime ? `${game.playTime} 分鐘` : null,
    complexityText ? `難度 ${complexityText}` : null,
    parseDesigners(game.designer).length ? `作者：${parseDesigners(game.designer).join("、")}` : null,
  ].filter(Boolean);
  const description =
    [summaryParts.join(" · "), game.description?.trim()?.slice(0, 120)]
      .filter(Boolean)
      .join(" — ") || `${primaryName} 的館藏資訊、規則與遊玩紀錄。`;

  return {
    title,
    description,
    openGraph: {
      type: "website",
      locale: "zh_TW",
      siteName: SITE_NAME,
      description,
      ...(game.image ? { images: [game.image] } : {}),
    },
  };
}

export default async function GamePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string,string | string[] | undefined>> }) {
  const { id } = await params;
  const filters = new URLSearchParams();
  for (const [key,value] of Object.entries(await searchParams)) if (typeof value === "string") filters.set(key,value);
  const collectionHref = filters.size ? `/?${filters}` : "/";
  const games = await getCollectionGames().catch(() => null);
  if (!games) return <main className="mx-auto max-w-4xl p-8"><h1>暫時無法讀取遊戲</h1><Link href={collectionHref}>返回收藏重試</Link></main>;
  const game = games.find(item => item.pageId === id);
  if (!game) notFound();
  const englishName = decodeHtmlEntities(game.name);
  const chineseName = decodeHtmlEntities(game.chineseName).trim();
  return <main className="mx-auto max-w-4xl px-6 py-10">
    <Link href={collectionHref} className="underline">返回收藏</Link>
    <article className="my-8 grid gap-8 border-y border-grid-line py-8 sm:grid-cols-[1fr_2fr]">
      {game.image && <Image width={480} height={480} sizes="(max-width: 640px) 90vw, 280px" src={game.image} alt="" className="aspect-square w-full object-contain" />}
      <div><h1 className="font-heading text-4xl">{chineseName || englishName}</h1>
        {chineseName && <p className="mt-2 text-ink-light">{englishName}</p>}
        <dl className="my-6 flex flex-wrap gap-6">{Object.entries({
          人數: game.minPlayers && game.maxPlayers ? `${game.minPlayers}–${game.maxPlayers} 人` : "待補",
          時間: game.playTime ? `${game.playTime} 分鐘` : "待補",
          難度: formatComplexity(game.complexity, "待補"),
        }).map(([label,value]) => <div key={label}><dt>{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
        <h2 className="text-xl">遊戲介紹</h2><p className="my-3 whitespace-pre-line">{decodeHtmlEntities(game.description) || "尚未收錄遊戲介紹。"}</p>
        {!game.description && game.bggId > 0 && <a className="inline-block py-2 underline" href={`https://boardgamegeek.com/boardgame/${game.bggId}`}>閱讀 BoardGameGeek 遊戲介紹</a>}
        {game.comment?.trim() && <section className="my-5"><h2 className="text-xl">收藏筆記</h2><p className="mt-2 whitespace-pre-line">{decodeHtmlEntities(game.comment)}</p></section>}
        {parseDesigners(game.designer).length > 0 && (
          <p className="my-2">
            作者 ·{" "}
            {parseDesigners(game.designer).map((name, index) => (
              <span key={name}>
                {index > 0 && "、"}
                <Link className="underline" href={`/?${new URLSearchParams({ designer: name })}`}>
                  {name}
                </Link>
              </span>
            ))}
          </p>
        )}
        {game.mechanics?.length ? <p>遊戲機制 · {game.mechanics.join("、")}</p> : null}
        {game.playFeel?.length ? <p>管理者標註的遊玩感受 · {game.playFeel.join("、")}</p> : null}
        <SpotifyMusicRecommendation game={game} />
        <p className="mt-4 text-sm text-ink-muted">最佳人數 · {game.bestPlayers ? formatBestPlayers(game.bestPlayers, game.minPlayers, game.maxPlayers) + " · " : ""}{game.recommendationSource || "未確認"}</p>
        <GameRulesEntry bggId={game.bggId} names={[game.name, game.chineseName || ""]} />
        <GamePlayRecords game={game} />
      </div>
    </article>
  </main>;
}
