import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  type BoardGameNewsData,
  type BoardGameNewsEntry,
} from '@/lib/boardgamenews';
import { getCollectionGames } from '@/lib/collection-games';
import { getVisiblePlayerCountSections } from '@/lib/picks';
import { getPicks } from "@/lib/picks-source";
import type { NotionGame } from '@/lib/types';
import SpotifyMusicRecommendation from '@/components/SpotifyMusicRecommendation';

const OPTIMIZED_IMAGE_HOSTS = new Set(["cf.geekdo-images.com", "boardgamegeek.com"]);

function isOptimizableImage(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && OPTIMIZED_IMAGE_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function formatBestPlayers(entry: BoardGameNewsEntry): string {
  const nums = entry.best_for
    .map((n) => String(n))
    .filter((n) => ['2', '3', '4', '5', '6'].includes(n));

  if (nums.length === 0) {
    const unique = Array.from(new Set(entry.best_players_summary)).sort((a, b) => a - b);
    if (unique.length > 0) {
      return `${unique[0]}–${unique[unique.length - 1]}人`;
    }
    return `${entry.min_players}–${entry.max_players}人`;
  }

  if (nums.length === 1) return `${nums[0]}人`;
  return `${nums[0]}–${nums[nums.length - 1]}人`;
}

function PlayerCountSection({
  count,
  games,
  collectionByBggId,
}: {
  count: number;
  games: BoardGameNewsEntry[];
  collectionByBggId: Map<string, NotionGame>;
}) {
  return (
    <section className='mb-12'>
      <div className='mb-4 flex items-center gap-3'>
        <h2 className='font-heading text-xl font-bold tracking-wide text-ink'>
          {count} 人遊戲
        </h2>
        <span className='rounded-full border border-brass/40 bg-brass/10 px-2.5 py-0.5 text-xs font-semibold text-brass'>
          BEST {count}
        </span>
      </div>

      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
        {games.map((game) => {
          const owned = collectionByBggId.get(String(game.bgg_id));
          const chineseName = owned?.chineseName?.trim();
          const primaryName = chineseName || game.name;
          return (
            <article
              key={`${count}-${game.bgg_id}`}
              className='card-euro flex flex-col rounded-sm overflow-hidden'
            >
              <div className='relative h-44 bg-parchment-dark'>
                {game.image ? (
                  isOptimizableImage(game.image) ? (
                    <Image
                      src={game.image}
                      alt={primaryName}
                      fill
                      sizes='(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw'
                      className='object-contain p-3'
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={game.image}
                      alt={primaryName}
                      loading='lazy'
                      decoding='async'
                      className='h-full w-full object-contain p-3'
                    />
                  )
                ) : (
                  <div className='flex h-full items-center justify-center text-xs text-ink-muted'>
                    No cover image
                  </div>
                )}

                <div className='absolute left-2 top-2 flex items-center gap-1'>
                  <span className='rounded-full bg-[#1a1512]/85 px-2 py-1 text-[10px] font-bold text-[#f2d797]'>
                    #{game.bgg_rank}
                  </span>
                  {owned && (
                    <span className='rounded-full bg-emerald-800/90 px-2 py-1 text-[10px] font-bold text-[#f4efe6]'>
                      已收藏
                    </span>
                  )}
                </div>

                <div className='absolute right-2 top-2 rounded-full bg-[#1a1512]/85 px-2 py-1'>
                  <span className='text-[10px] font-bold text-[#f2d797]'>
                    ★{game.weight.toFixed(1)}
                  </span>
                </div>
              </div>

              <div className='flex flex-1 flex-col gap-2 p-4'>
                <div>
                  <h3 className='truncate text-sm font-bold text-ink'>{primaryName}</h3>
                  <p className='mt-0.5 truncate text-[11px] text-ink-light'>
                    {chineseName ? `${game.name} · ${game.year}` : game.year}
                  </p>
                </div>

                <div className='flex flex-wrap items-center gap-1.5'>
                  <span className='rounded-full border border-grid-line bg-parchment px-2 py-0.5 text-[10px] font-medium text-ink-light'>
                    {game.min_players}–{game.max_players}人
                  </span>
                  <span className='rounded-full border border-brass/30 bg-brass/10 px-2 py-0.5 text-[10px] font-semibold text-brass'>
                    {formatBestPlayers(game)}
                  </span>
                  <span className='rounded-full border border-grid-line bg-parchment px-2 py-0.5 text-[10px] font-medium text-ink-light'>
                    {game.play_time}分
                  </span>
                </div>

                <div className='flex items-center justify-between pt-1 text-[11px] text-ink-light'>
                  <span>BGG {game.rating.toFixed(2)}</span>
                  <span>{game.users_rated.toLocaleString()} 人評價</span>
                </div>

                <div className='flex flex-wrap gap-1 pt-1'>
                  {game.categories.slice(0, 3).map((category) => (
                    <span
                      key={category}
                      className='rounded-full border border-grid-line bg-parchment-light px-2 py-0.5 text-[10px] text-ink-light'
                    >
                      {category}
                    </span>
                  ))}
                </div>

                <div className='mt-auto flex gap-2 pt-2'>
                  {owned && (
                    <Link
                      href={`/games/${encodeURIComponent(owned.pageId)}`}
                      className='btn-euro-primary flex-1 rounded-sm text-center text-xs'
                    >
                      查看館藏
                    </Link>
                  )}
                  <Link
                    href={`https://boardgamegeek.com/boardgame/${game.bgg_id}`}
                    target='_blank'
                    rel='noreferrer'
                    className='btn-euro flex-1 rounded-sm text-center text-xs'
                  >
                    在 BGG 查看
                  </Link>
                </div>
                <SpotifyMusicRecommendation
                  compact
                  game={{
                    name: game.name,
                    chineseName,
                    mechanics: game.mechanics,
                    complexity: game.weight,
                  }}
                />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Skeleton() {
  return (
    <div className='mx-auto max-w-7xl px-6 py-10 sm:px-8'>
      {[2, 3, 4, 5, 6].map((count) => (
        <section key={count} className='mb-12'>
          <div className='mb-4 h-6 w-24 animate-pulse rounded bg-euro-border/40' />
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className='card-euro rounded-sm overflow-hidden'
              >
                <div className='h-44 animate-pulse bg-parchment-dark' />
                <div className='space-y-2 p-4'>
                  <div className='h-4 w-3/4 animate-pulse rounded bg-euro-border/40' />
                  <div className='h-3 w-1/4 animate-pulse rounded bg-euro-border/30' />
                  <div className='flex gap-2'>
                    <div className='h-5 w-16 animate-pulse rounded-full bg-euro-border/30' />
                    <div className='h-5 w-16 animate-pulse rounded-full bg-euro-border/30' />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function parseSelectedCount(
  searchParams?: Record<string, string | string[] | undefined>,
): number | null {
  const rawValue = searchParams?.count;
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;

  if (typeof value !== 'string') {
    return null;
  }

  const parsed = Number.parseInt(value, 10);
  return [2, 3, 4, 5, 6].includes(parsed) ? parsed : null;
}

export default async function PicksPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = await searchParams;
  const selectedCount = parseSelectedCount(resolvedSearchParams);

  return (
    <div className='mx-auto max-w-7xl px-6 py-10 sm:px-8'>
      <div className='mb-4'>
        <h1 className='font-heading text-3xl font-bold tracking-wide text-ink'>
          精選推薦
        </h1>
      </div>

      <div className='brass-border-thin mb-6 rounded-sm bg-parchment-light p-5'>
        <div className='flex flex-col gap-3 text-sm text-ink-light sm:flex-row sm:items-end sm:justify-between'>
          <details className='order-last'>
            <summary className='min-h-11 cursor-pointer py-3'>推薦依據</summary>
            <p>依 BoardGameNews 的最佳遊玩人數分組，每週二至週六更新。</p>
          </details>
          <form method='get' action='/picks' className='flex flex-wrap items-center gap-2'>
            <label htmlFor='count' className='text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted'>
              最佳人數
            </label>
            <select
              id='count'
              name='count'
              defaultValue={selectedCount ?? ''}
              className='rounded-sm border border-euro-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brass/30 dark:border-dark-grid-line dark:bg-dark-parchment-light dark:text-dark-ink'
            >
              <option value=''>全部 2–6 人</option>
              {[2, 3, 4, 5, 6].map((count) => (
                <option key={count} value={count}>
                  {count} 人
                </option>
              ))}
            </select>
            <button
              type='submit'
              className='btn-euro rounded-sm px-3 py-2 text-sm'
            >
              套用
            </button>
            {selectedCount !== null && (
              <Link href='/picks' className='text-sm font-medium text-brass hover:underline'>
                清除
              </Link>
            )}
          </form>
        </div>
      </div>

      <div className='mb-8 flex flex-wrap items-center gap-2 text-sm text-ink-light'>
        <span className='rounded-full border border-brass/30 bg-brass/10 px-2.5 py-0.5 text-brass'>
          {selectedCount === null ? '顯示全部 2–6 人推薦' : `顯示 ${selectedCount} 人推薦`}
        </span>
        <span className='text-xs text-ink-muted'>
          你可以直接選擇特定最佳人數來查看對應清單。
        </span>
      </div>

      <Suspense fallback={<Skeleton />}>
        <PicksContent selectedCount={selectedCount} />
      </Suspense>
    </div>
  );
}

async function PicksContent({ selectedCount }: { selectedCount: number | null }) {
  let data: BoardGameNewsData;
  let loadError: string | null = null;
  let collectionGames: NotionGame[] = [];

  try {
    [data, collectionGames] = await Promise.all([
      getPicks(),
      getCollectionGames().catch(() => []),
    ]);
  } catch (err) {
    data = {};
    loadError = err instanceof Error ? err.message : '無法載入精選推薦資料';
  }

  if (loadError) {
    return (
      <div className='rounded-sm border border-wax-red/40 bg-wax-red/5 p-6 text-sm text-ink-light'>
        <p className='font-semibold text-wax-red mb-2'>⚠️ {loadError}</p>
        <p className='text-xs text-ink-muted'>
          資料來源暫時無法存取，請稍後再試。
        </p>
      </div>
    );
  }

  const sections = getVisiblePlayerCountSections(data, selectedCount);

  if (sections.length === 0) {
    return (
      <div className='rounded-sm border border-euro-border/60 bg-parchment-light p-6 text-sm text-ink-light'>
        目前沒有符合 {selectedCount} 人的推薦遊戲。
      </div>
    );
  }

  const collectionByBggId = new Map<string, NotionGame>(
    collectionGames.filter((g) => g.bggId > 0).map((g) => [String(g.bggId), g])
  );

  return (
    <>
      {sections.map((section) => (
        <PlayerCountSection
          key={section.count}
          count={section.count}
          games={section.games}
          collectionByBggId={collectionByBggId}
        />
      ))}
    </>
  );
}
