"""Reliable Python CLI for Colab rulebook import workflows (REST + MCP SSE)."""

import argparse
import base64
import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

API_BASE = "https://colaboratory.googleapis.com"


def get_token(auth_config: str) -> str:
    env = {**os.environ, "CLOUDSDK_CONFIG": auth_config}
    for exe in ("gcloud.cmd", "gcloud"):
        try:
            out = subprocess.check_output(
                [exe, "auth", "application-default", "print-access-token", "--quiet"],
                env=env,
                text=True,
                timeout=30,
            ).strip()
            if out:
                return out
        except FileNotFoundError:
            continue
    raise RuntimeError("Unable to obtain Colab OAuth token via gcloud")


def rest_json(url: str, token: str, project: str, method: str = "GET", payload=None, timeout: int = 45):
    headers = {
        "Authorization": f"Bearer {token}",
        "x-goog-user-project": project,
    }
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw.strip() else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {e.code} from {url}: {body[:1000]}") from None


def mcp_call(token: str, project: str, name: str, arguments: dict, timeout: int = 620):
    headers = {
        "Authorization": f"Bearer {token}",
        "x-goog-user-project": project,
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }
    body = json.dumps({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {"name": name, "arguments": arguments},
    }).encode("utf-8")
    req = urllib.request.Request(f"{API_BASE}/mcp", data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            ctype = resp.headers.get("Content-Type", "")
            if "text/event-stream" in ctype:
                last_msg = None
                for raw_line in resp:
                    line = raw_line.decode("utf-8", errors="replace").strip()
                    if line.startswith("data:"):
                        data_str = line[5:].strip()
                        if not data_str:
                            continue
                        msg = json.loads(data_str)
                        last_msg = msg
                        if "result" in msg or "error" in msg:
                            break
                if last_msg is None:
                    raise RuntimeError(f"Empty SSE response from MCP {name}")
                message = last_msg
            else:
                message = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"MCP HTTP {e.code} ({name}): {err_body[:1000]}") from None
    if "error" in message:
        raise RuntimeError(f"MCP error ({name}): {json.dumps(message['error'], ensure_ascii=False)}")
    result = message.get("result", {})
    if result.get("isError"):
        raise RuntimeError(f"MCP tool error ({name}): {json.dumps(result.get('content'), ensure_ascii=False)}")
    return result


def get_connection(token: str, project: str, runtime: str) -> dict:
    info = rest_json(f"{API_BASE}/v1beta/{runtime}", token, project, timeout=20)
    conn = info.get("connectionInfo", {})
    if not conn.get("url", "").startswith("https://") or not conn.get("token"):
        raise RuntimeError(f"No trusted runtime proxy connection for {runtime}")
    return conn


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["list-runtimes", "create-runtime", "prepare", "execute", "run-bg", "download", "close"])
    parser.add_argument("--project", default="boardgame-rules-507516")
    parser.add_argument("--auth-config", default="D:/Boardgame/tmp/colab-gcloud-auth")
    parser.add_argument("--runtime")
    parser.add_argument("--session-id")
    parser.add_argument("--bundle-path", type=Path)
    parser.add_argument("--bundle-sha256")
    parser.add_argument("--remote-bundle-path")
    parser.add_argument("--code-path", type=Path)
    parser.add_argument("--execution-id")
    parser.add_argument("--remote-results-path")
    parser.add_argument("--pages", nargs="+", type=int)
    parser.add_argument("--out-dir", type=Path, default=Path("D:/Boardgame/tmp"))
    parser.add_argument("--file-prefix", default="colab-page")
    parser.add_argument("--timeout", type=int, default=620)
    parser.add_argument("--poll-interval", type=int, default=20)
    parser.add_argument("--max-wait", type=int, default=1800)
    args = parser.parse_args()

    token = get_token(args.auth_config)

    if args.action == "list-runtimes":
        data = rest_json(f"{API_BASE}/v1beta/runtimes", token, args.project)
        print(json.dumps(data, indent=2, ensure_ascii=False), flush=True)
        return

    if args.action == "create-runtime":
        existing = rest_json(f"{API_BASE}/v1beta/runtimes", token, args.project).get("runtimes", [])
        for rt in existing:
            spec = rt.get("runtimeSpec", {})
            if spec.get("accelerator") == "T4" and rt.get("connectionInfo", {}).get("url"):
                print(json.dumps({"reused": True, "runtime": rt["name"]}, ensure_ascii=False), flush=True)
                return
        op = rest_json(
            f"{API_BASE}/v1beta/runtimes",
            token,
            args.project,
            method="POST",
            payload={"runtimeSpec": {"variant": "VARIANT_GPU", "accelerator": "T4", "shape": "SHAPE_STANDARD"}},
            timeout=60,
        )
        rt_name = op.get("metadata", {}).get("runtime")
        print(f"Provisioning {rt_name}...", flush=True)
        for _ in range(30):
            time.sleep(3)
            rts = rest_json(f"{API_BASE}/v1beta/runtimes", token, args.project).get("runtimes", [])
            for rt in rts:
                if (rt_name is None or rt["name"] == rt_name) and rt.get("connectionInfo", {}).get("url"):
                    print(json.dumps({"reused": False, "runtime": rt["name"]}, ensure_ascii=False), flush=True)
                    return
        raise RuntimeError("Timed out waiting for Colab T4 runtime to become ready")

    if not args.runtime:
        parser.error("--runtime is required")

    if args.action == "prepare":
        if not args.session_id or not args.bundle_path or not args.bundle_sha256 or not args.remote_bundle_path:
            parser.error("prepare requires --session-id, --bundle-path, --bundle-sha256, --remote-bundle-path")
        raw = args.bundle_path.read_bytes()
        actual = hashlib.sha256(raw).hexdigest()
        if actual != args.bundle_sha256.lower():
            raise RuntimeError(f"Bundle SHA-256 mismatch: expected {args.bundle_sha256}, got {actual}")
        conn = get_connection(token, args.project, args.runtime)
        url = conn["url"].rstrip("/") + "/api/contents/" + args.remote_bundle_path.lstrip("/")
        payload = json.dumps({
            "type": "file",
            "format": "base64",
            "content": base64.b64encode(raw).decode("ascii"),
        }).encode("utf-8")
        print(f"Uploading {len(raw)} bytes to {args.remote_bundle_path}...", flush=True)
        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "X-Colab-Runtime-Proxy-Token": conn["token"],
                "Content-Type": "application/json",
            },
            method="PUT",
        )
        with urllib.request.urlopen(req, timeout=180) as resp:
            print(f"Upload HTTP {resp.status}", flush=True)
        print(f"Creating session {args.session_id}...", flush=True)
        res = mcp_call(token, args.project, "create_session", {"parent": args.runtime, "sessionId": args.session_id}, timeout=60)
        print(json.dumps(res, ensure_ascii=False), flush=True)
        return

    if args.action == "execute":
        if not args.session_id or not args.code_path or not args.execution_id:
            parser.error("execute requires --session-id, --code-path, --execution-id")
        code = args.code_path.read_text(encoding="utf-8")
        res = mcp_call(
            token,
            args.project,
            "execute_code",
            {
                "session": f"{args.runtime}/sessions/{args.session_id}",
                "executionId": args.execution_id,
                "code": code,
            },
            timeout=args.timeout,
        )
        print(json.dumps(res, ensure_ascii=False), flush=True)
        return

    if args.action == "run-bg":
        if not args.session_id or not args.code_path or not args.execution_id or not args.remote_results_path or not args.pages:
            parser.error("run-bg requires --session-id, --code-path, --execution-id, --remote-results-path, and --pages")
        script_text = args.code_path.read_text(encoding="utf-8")
        encoded = base64.b64encode(script_text.encode("utf-8")).decode("ascii")
        launcher = (
            "import base64, subprocess, sys\n"
            "from pathlib import Path\n"
            f"p = Path('/tmp/bg_{args.execution_id}.py')\n"
            f"p.write_bytes(base64.b64decode({encoded!r}))\n"
            f"log = open('/tmp/bg_{args.execution_id}.log', 'wb')\n"
            "proc = subprocess.Popen([sys.executable, str(p)], stdout=log, stderr=subprocess.STDOUT)\n"
            "print(f'Started PID {proc.pid}', flush=True)\n"
        )
        res = mcp_call(
            token,
            args.project,
            "execute_code",
            {
                "session": f"{args.runtime}/sessions/{args.session_id}",
                "executionId": args.execution_id,
                "code": launcher,
            },
            timeout=60,
        )
        print("Launched background job:", json.dumps(res, ensure_ascii=False), flush=True)
        expected_files = {f"page-{p:04d}.json" for p in args.pages}
        deadline = time.monotonic() + args.max_wait
        last_count = -1
        while time.monotonic() < deadline:
            time.sleep(args.poll_interval)
            conn = get_connection(token, args.project, args.runtime)
            url = conn["url"].rstrip("/") + "/api/contents/" + args.remote_results_path.strip("/")
            try:
                req = urllib.request.Request(url, headers={"X-Colab-Runtime-Proxy-Token": conn["token"]})
                with urllib.request.urlopen(req, timeout=20) as resp:
                    listing = json.loads(resp.read().decode("utf-8"))
                present = {item["name"] for item in listing.get("content", []) if item.get("name") in expected_files}
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    present = set()
                else:
                    raise
            if len(present) != last_count:
                print(f"Progress: {len(present)}/{len(expected_files)} pages saved", flush=True)
                last_count = len(present)
            if present == expected_files:
                print("All target pages completed!", flush=True)
                return
        raise RuntimeError(f"Timed out after {args.max_wait}s with {last_count}/{len(expected_files)} pages")

    if args.action == "download":
        if not args.remote_results_path or not args.pages:
            parser.error("download requires --remote-results-path and --pages")
        args.out_dir.mkdir(parents=True, exist_ok=True)
        conn = get_connection(token, args.project, args.runtime)
        base = conn["url"].rstrip("/") + "/files/" + args.remote_results_path.strip("/")
        for p in args.pages:
            fname = f"page-{p:04d}.json"
            req = urllib.request.Request(
                f"{base}/{fname}",
                headers={"X-Colab-Runtime-Proxy-Token": conn["token"]},
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = resp.read()
            out_file = args.out_dir / f"{args.file_prefix}-{fname}"
            out_file.write_bytes(data)
            print(f"Downloaded {out_file} ({len(data)} bytes)", flush=True)
        return

    if args.action == "close":
        if not args.session_id:
            parser.error("close requires --session-id")
        mcp_call(token, args.project, "delete_session", {"name": f"{args.runtime}/sessions/{args.session_id}"}, timeout=30)
        print(f"Closed {args.runtime}/sessions/{args.session_id}", flush=True)


if __name__ == "__main__":
    main()
