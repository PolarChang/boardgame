"""Authenticated local PC worker: polls relay -> reads authorized subtitles -> runs v7b radar-edit.py on local Ollama.

No open router ports. Ollama stays bound to 127.0.0.1:11434 only.
Runs strictly 1 job at a time. Never falls back to paid cloud APIs.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.request
from typing import Any

SCRIPT_DIR = pathlib.Path(__file__).resolve().parent
RADAR_EDIT_PATH = SCRIPT_DIR / "radar-edit.py"


def load_radar_edit():
    spec = importlib.util.spec_from_file_location("radar_edit_v7b", RADAR_EDIT_PATH)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules["radar_edit_v7b"] = mod
    spec.loader.exec_module(mod)
    return mod


def relay_call(base_url: str, token: str, method: str, path: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
    headers = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(f"{base_url.rstrip('/')}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def find_authorized_subtitle(subtitle_dir: pathlib.Path | None, video_id: str) -> pathlib.Path | None:
    if not subtitle_dir or not subtitle_dir.exists():
        return None
    for ext in (".txt", ".vtt", ".srt"):
        direct = subtitle_dir / f"{video_id}{ext}"
        if direct.is_file():
            return direct
    for candidate in sorted(subtitle_dir.glob(f"*{video_id}*")):
        if candidate.is_file() and candidate.suffix.lower() in {".txt", ".vtt", ".srt"}:
            return candidate
    return None


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="本機 Ollama 主動領取任務小程式（不開埠、不公開 Ollama）。")
    parser.add_argument("--relay-url", default=os.environ.get("RADAR_RELAY_URL", "http://127.0.0.1:3045"))
    parser.add_argument("--token", default=os.environ.get("RADAR_RELAY_TOKEN", ""))
    parser.add_argument("--model", default=os.environ.get("RADAR_OLLAMA_MODEL", "qwen3:8b"))
    parser.add_argument(
        "--subtitle-dir",
        type=pathlib.Path,
        default=pathlib.Path(os.environ["RADAR_SUBTITLE_DIR"]) if os.environ.get("RADAR_SUBTITLE_DIR") else None,
        help="本機存放有權使用的帶時間戳字幕資料夾（檔名含 YouTube videoId）。",
    )
    parser.add_argument("--poll-sec", type=float, default=2.0)
    args = parser.parse_args()

    radar_edit = load_radar_edit()
    print(f"RADAR_LOCAL_WORKER_READY model={args.model} relay={args.relay_url}", flush=True)

    while True:
        try:
            claimed = relay_call(args.relay_url, args.token, "POST", "/jobs/claim", {})
            job = claimed.get("job")
            if not job:
                time.sleep(args.poll_sec)
                continue

            job_id = job["jobId"]
            video_id = job["videoId"]
            print(f"[worker] claimed {job_id} video={video_id}", flush=True)

            sub_file = find_authorized_subtitle(args.subtitle_dir, video_id)
            if not sub_file:
                relay_call(
                    args.relay_url,
                    args.token,
                    "PATCH",
                    f"/jobs/{job_id}",
                    {
                        "status": "stopped",
                        "progress": "已停止",
                        "error": f"本機找不到影片 {video_id} 的合法帶時間戳字幕檔。本次已停止，不猜內容，未使用付費服務。",
                    },
                )
                continue

            relay_call(
                args.relay_url,
                args.token,
                "PATCH",
                f"/jobs/{job_id}",
                {"status": "running", "progress": f"本機 Ollama（{args.model}）整理中…"},
            )

            try:
                raw_text = sub_file.read_text(encoding="utf-8-sig")
                output, _merged, meta = radar_edit.process_transcript(
                    raw_text,
                    args.model,
                    emit_stderr=lambda msg: print(f"[ollama] {msg}", flush=True),
                )
                if not output.strip():
                    relay_call(
                        args.relay_url,
                        args.token,
                        "PATCH",
                        f"/jobs/{job_id}",
                        {
                            "status": "stopped",
                            "progress": "已停止",
                            "error": "本機整理未抽出已確認遊戲條目（可檢查待人工確認項目）。本次已停止，未使用付費服務。",
                        },
                    )
                else:
                    relay_call(
                        args.relay_url,
                        args.token,
                        "PATCH",
                        f"/jobs/{job_id}",
                        {
                            "status": "completed",
                            "progress": f"本機整理完成（共 {meta['merged_entries']} 筆草稿，玩法仍待人工核對）",
                            "draftText": output,
                            "model": args.model,
                        },
                    )
            except Exception as exc:
                relay_call(
                    args.relay_url,
                    args.token,
                    "PATCH",
                    f"/jobs/{job_id}",
                    {
                        "status": "stopped",
                        "progress": "已停止",
                        "error": f"本機 Ollama 整理失敗（{exc}）。本次已停止，未使用付費服務。",
                    },
                )
        except (urllib.error.URLError, OSError, ValueError) as exc:
            print(f"[worker] relay poll error: {exc}", file=sys.stderr, flush=True)
            time.sleep(max(2.0, args.poll_sec))


if __name__ == "__main__":
    raise SystemExit(main())
