import { Suspense } from 'react';
import Link from 'next/link';
import { type BoardGameNewsData } from '@/lib/boardgamenews';
import { getCollectionGames } from '@/lib/collection-games';
import { getVisiblePlayerCountSections } from '@/lib/picks';
import { toPicksComparisonItem } from '@/lib/picks-comparison';
import { getPicks } from "@/lib/picks-source";
import type { NotionGame } from '@/lib/types';
import PicksComparison from '@/components/PicksComparison';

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
  const totalGames = sections.reduce((sum, section) => sum + section.games.length, 0);

  if (totalGames === 0) {
    return (
      <div
        className='rounded-sm border border-euro-border/60 bg-parchment-light p-6 text-sm text-ink-light'
        data-testid='picks-empty-state'
      >
        <p className='font-medium text-ink'>
          {selectedCount !== null
            ? `目前沒有符合 ${selectedCount} 人的推薦遊戲。`
            : '目前沒有可顯示的推薦遊戲。'}
        </p>
        <p className='mt-1 text-xs text-ink-muted'>
          你可以重新選擇上方最佳人數條件，或先查看全部 2–6 人推薦清單。
        </p>
        <div className='mt-4 flex flex-wrap gap-3'>
          <Link
            href='/picks'
            className='btn-euro-primary inline-flex min-h-11 items-center rounded-sm px-4 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass'
          >
            調整條件：查看全部 2–6 人
          </Link>
        </div>
      </div>
    );
  }

  const collectionByBggId = new Map<string, NotionGame>(
    collectionGames.filter((g) => g.bggId > 0).map((g) => [String(g.bggId), g])
  );

  const comparisonSections = sections.map((section) => ({
    count: section.count,
    games: section.games.map((game) => {
      const owned = collectionByBggId.get(String(game.bgg_id));
      return toPicksComparisonItem(
        game,
        owned ? { pageId: owned.pageId, chineseName: owned.chineseName } : undefined,
      );
    }),
  }));

  return <PicksComparison sections={comparisonSections} />;
}
