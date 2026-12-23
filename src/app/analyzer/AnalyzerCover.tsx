'use client';

import Image from 'next/image';
import { useState } from 'react';
import { displayTitle, fullTitle, type ReportGame } from '@/lib/analyzer-report';
import coverSnapshot from '@/lib/analyzer-cover-snapshot.json';

const covers: Readonly<Record<string, string>> = coverSnapshot.covers;

function verifiedCover(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return '';
  const value = covers[String(id)]?.trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'cf.geekdo-images.com' && !url.port && !url.username && !url.password && url.pathname !== '/' ? value : '';
  } catch {
    return '';
  }
}

export default function AnalyzerCover({ game, link = false }: { game: ReportGame; link?: boolean }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const primary = game.image?.trim() || '';
  const fallback = verifiedCover(game.id);
  const source = [primary, fallback].find(value => value && !failed.has(value) && (/^https:\/\//i.test(value) || /^\/(?![\/\\])/.test(value)));
  const cover = <span className="an-cover">
    {source ? <Image key={source} src={source} alt={`${displayTitle(game)}盒面`} fill unoptimized sizes="(max-width: 760px) 30vw, 160px" onError={() => setFailed(previous => new Set(previous).add(source))} /> : <span className="an-no-cover">暫無盒面</span>}
  </span>;
  return link && game.pageId ? <a href={`/games/${encodeURIComponent(game.pageId)}`} aria-label={`查看${fullTitle(game)}`}>{cover}</a> : cover;
}
