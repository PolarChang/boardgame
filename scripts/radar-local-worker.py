"""Authenticated local PC worker: polls relay -> fetches public captions -> runs v7b radar-edit.py on local Ollama.

No open router ports. Ollama stays bound to 127.0.0.1 only.
Runs strictly 1 job at a time. Never falls back to paid cloud APIs.
"""
from __future__ import annotations

import argparse
import http.client
import importlib.util
import json
import os
import pathlib
import subprocess
import sys
import time
import urllib.error
import urllib.request
from typing import Any

SCRIPT_DIR = pathlib.Path(__file__).resolve().parent
RADAR_EDIT_PATH = SCRIPT_DIR / "radar-edit.py"
FETCH_CAPTIONS_SCRIPT = SCRIPT_DIR / "radar-fetch-captions.mjs"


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


def fetch_public_captions(video_id: str) -> tuple[str | None, int, str | None]:
    """Invoke local Playwright script to read public YouTube transcript panel."""
    try:
        proc = subprocess.run(
            ["node", str(FETCH_CAPTIONS_SCRIPT), video_id],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=90,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return None, 0, "讀取公開字幕逾時，本次已停止，不補猜內容，未使用付費服務。"
    except OSError as exc:
        return None, 0, f"無法啟動地端字幕讀取工具（{exc}），本次已停止，未使用付費服務。"

    raw_out = (proc.stdout or "").strip().splitlines()
    if not raw_out:
        return None, 0, "無法讀取公開字幕輸出，本次已停止，不補猜內容，未使用付費服務。"
    try:
        payload = json.loads(raw_out[-1])
    except json.JSONDecodeError:
        return None, 0, "公開字幕讀取結果格式異常，本次已停止，不補猜內容，未使用付費服務。"

    if payload.get("ok") and isinstance(payload.get("text"), str) and payload["text"].strip():
        return payload["text"], int(payload.get("segments") or 0), None
    reason = str(payload.get("reason") or "此影片無可用公開字幕，本次已停止，不補猜內容，未使用付費服務。")
    return None, 0, reason


def make_ollama_requester(port: int):
    def _request(path: str, data: dict[str, Any], timeout: int = 180) -> dict[str, Any]:
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=timeout)
        try:
            connection.request("POST", path, json.dumps(data), {"Content-Type": "application/json"})
            response = connection.getresponse()
            if response.status != 200:
                raise ValueError("請確認 Ollama 已啟動且模型已安裝。")
            return json.load(response)
        finally:
            connection.close()

    return _request


def check_ollama_online(port: int) -> bool:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
    try:
        connection.request("GET", "/api/tags")
        resp = connection.getresponse()
        resp.read()
        return resp.status == 200
    except OSError:
        return False
    finally:
        connection.close()


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="本機 Ollama 主動領取任務小程式（不開埠、不公開 Ollama）。")
    parser.add_argument("--relay-url", default=os.environ.get("RADAR_RELAY_URL", "http://127.0.0.1:3045"))
    parser.add_argument("--token", default=os.environ.get("RADAR_RELAY_TOKEN", ""))
    parser.add_argument("--model", default=os.environ.get("RADAR_OLLAMA_MODEL", "qwen3:8b"))
    parser.add_argument("--ollama-port", type=int, default=int(os.environ.get("RADAR_OLLAMA_PORT", "11434")))
    parser.add_argument(
        "--subtitle-dir",
        type=pathlib.Path,
        default=pathlib.Path(os.environ["RADAR_SUBTITLE_DIR"]) if os.environ.get("RADAR_SUBTITLE_DIR") else None,
        help="可選：本機手動放置有權使用的帶時間戳字幕資料夾（優先使用；否則自動讀取公開字幕）。",
    )
    parser.add_argument("--poll-sec", type=float, default=1.5)
    args = parser.parse_args()

    radar_edit = load_radar_edit()
    requester = make_ollama_requester(args.ollama_port)
    print(
        f"RADAR_LOCAL_WORKER_READY model={args.model} ollama=127.0.0.1:{args.ollama_port} relay={args.relay_url}",
        flush=True,
    )

    while True:
        try:
            claimed = relay_call(args.relay_url, args.token, "POST", "/jobs/claim", {})
            job = claimed.get("job")
            if not job:
                time.sleep(args.poll_sec)
                continue

            job_id = job["jobId"]
            video_id = job["videoId"]
            t_start = time.time()
            print(f"[worker] claimed {job_id} video={video_id}", flush=True)

            # Step 1: Check Ollama availability early? Wait — check captions OR Ollama cleanly.
            # Fetch captions first (unless manual subtitle file exists) so no-caption vs Ollama-off have distinct reasons.
            sub_file = find_authorized_subtitle(args.subtitle_dir, video_id)
            t_cap0 = time.time()
            if sub_file:
                raw_text = sub_file.read_text(encoding="utf-8-sig")
                seg_count = len([ln for ln in raw_text.splitlines() if ln.strip()])
                cap_err = None
                cap_source = "local_file"
            else:
                relay_call(
                    args.relay_url,
                    args.token,
                    "PATCH",
                    f"/jobs/{job_id}",
                    {"status": "running", "progress": "正在地端取得影片公開字幕…"},
                )
                raw_text, seg_count, cap_err = fetch_public_captions(video_id)
                cap_source = "youtube_public_panel"
            t_cap_sec = round(time.time() - t_cap0, 2)
            print(f"[worker] caption_step source={cap_source} segments={seg_count} elapsed={t_cap_sec}s err={cap_err}", flush=True)

            if cap_err or not raw_text:
                relay_call(
                    args.relay_url,
                    args.token,
                    "PATCH",
                    f"/jobs/{job_id}",
                    {
                        "status": "stopped",
                        "progress": "已停止（無可用字幕）",
                        "error": cap_err or "此影片無可用公開字幕，本次已停止，不補猜內容，未使用付費服務。",
                    },
                )
                continue

            # Step 2: Verify local Ollama is running before invoking radar-edit.py
            if not check_ollama_online(args.ollama_port):
                err_msg = f"本機 Ollama 未啟動或無法連線（127.0.0.1:{args.ollama_port}）。本次已停止，未產出假摘要，未使用付費服務。"
                print(f"[worker] ollama_offline port={args.ollama_port}", flush=True)
                relay_call(
                    args.relay_url,
                    args.token,
                    "PATCH",
                    f"/jobs/{job_id}",
                    {"status": "stopped", "progress": "已停止（Ollama 未啟動）", "error": err_msg},
                )
                continue

            relay_call(
                args.relay_url,
                args.token,
                "PATCH",
                f"/jobs/{job_id}",
                {"status": "running", "progress": f"已取得公開字幕（{seg_count} 段，{t_cap_sec}s），本機 Ollama（{args.model}）整理中…"},
            )

            try:
                t_llm0 = time.time()
                output, _merged, meta = radar_edit.process_transcript(
                    raw_text,
                    args.model,
                    requester=requester,
                    emit_stderr=lambda msg: print(f"[ollama] {msg}", flush=True),
                )
                t_llm_sec = round(time.time() - t_llm0, 2)
                t_total = round(time.time() - t_start, 2)
                print(f"[worker] ollama_done entries={meta['merged_entries']} llm_sec={t_llm_sec} total_sec={t_total}", flush=True)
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
                            "progress": f"本機整理完成（取字幕 {t_cap_sec}s、Ollama {t_llm_sec}s、共 {meta['merged_entries']} 筆草稿，玩法仍待人工核對）",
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
                        "progress": "已停止（Ollama 整理失敗）",
                        "error": f"本機 Ollama 整理失敗（{exc}）。本次已停止，未使用付費服務。",
                    },
                )
        except (urllib.error.URLError, OSError, ValueError) as exc:
            print(f"[worker] relay poll error: {exc}", file=sys.stderr, flush=True)
            time.sleep(max(2.0, args.poll_sec))


if __name__ == "__main__":
    raise SystemExit(main())
