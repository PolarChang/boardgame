"use client";

import { useEffect, useState } from "react";
import type { NotionGame } from "@/lib/types";
import { getCollectionAdmin } from "@/lib/collection-admin";
import PlayRecordModal from "./PlayRecordModal";

export default function GamePlayRecords({ game }: { game: NotionGame }) {
  const [open, setOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => { void getCollectionAdmin().then(setIsAdmin).catch(() => {}); }, []);
  return <>
    <button type="button" className="btn-euro my-4 min-h-11 rounded-lg px-4" onClick={() => setOpen(true)}>遊玩紀錄</button>
    <PlayRecordModal open={open} onClose={() => setOpen(false)} gameId={game.pageId} gameName={game.chineseName || game.name} gameEnglishName={game.name} gameImage={game.image} comment={game.comment} isAdmin={isAdmin} />
  </>;
}
