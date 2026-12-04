"""python scripts/radar-edit.py LOCAL_MODEL authorized-timestamped.txt > edited.txt"""
import argparse
import http.client
import json
import pathlib
import sys

parser = argparse.ArgumentParser(description="只整理有權使用的公開素材；勿輸入私人筆記或 LINE 原文。")
parser.add_argument("model")
parser.add_argument("file", type=pathlib.Path)
args = parser.parse_args()

def request(path, data):
    connection = http.client.HTTPConnection("127.0.0.1", 11434, timeout=120)
    try:
        connection.request("POST", path, json.dumps(data), {"Content-Type": "application/json"})
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError("請確認 Ollama 已啟動且模型已安裝。")
        return json.load(response)
    finally:
        connection.close()

try:
    info = request("/api/show", {"model": args.model})
    if info.get("remote_model") or info.get("remote_host") or "cloud" in args.model.lower():
        raise ValueError("只接受已安裝的本機模型。")
    prompt = "只用繁體中文，保留來源時間戳，每行 mm:ss 短摘要。不要補寫原文未提事項。\n" + args.file.read_text(encoding="utf-8-sig")
    print(request("/api/generate", {"model": args.model, "prompt": prompt, "stream": False})["response"])
except (OSError, ValueError, KeyError, http.client.HTTPException) as exc:
    sys.exit("本機整理失敗；可繼續手動編輯。沒有雲端備援。 " + str(exc))
