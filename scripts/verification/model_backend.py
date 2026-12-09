"""Opt-in real local inference on an isolated, source-pinned development case."""
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import threading

backend = Path(os.environ.get('KNOWLEDGE_BACKEND_DIR', 'D:/BoardGameRules'))
sys.path.insert(0, str(backend))
root = Path(tempfile.mkdtemp(prefix='knowledge-model-e2e-'))
audit_lock = threading.Lock()


def capture_real_returns(frame, event, value):
    # Observe real calls without replacing transport, retrieval or generation.
    name = frame.f_code.co_name
    if event == 'return' and name in ('generate', 'retrieve_evidence', 'answer_from_evidence') and frame.f_code.co_filename.replace('\\', '/').endswith(('/local_qa.py', '/local_evidence_retrieval.py', '/local_grounded_answer.py')):
        artifact = {'function': name, 'result': value}
        if name == 'generate':
            artifact.update(operation=frame.f_locals.get('operation'), model=frame.f_locals.get('model'), payload=frame.f_locals.get('payload'))
        with audit_lock:
            with (root / 'real-calls.jsonl').open('a', encoding='utf-8') as stream:
                stream.write(json.dumps(artifact, ensure_ascii=False, default=str) + '\n')


threading.setprofile(capture_real_returns)
# No production environment, credentials, database, or worker is loaded.
os.environ.update(KNOWLEDGE_LOCAL_ROOT=str(root), KNOWLEDGE_DISABLE_LOCAL_ENV='true',
    KNOWLEDGE_ADMIN_KEY='integration-only', EDITORIAL_QA_PROVIDER='local',
    LOCAL_QA_MODEL='qwen3:8b', LOCAL_M3_QA_ENABLED='true', LOCAL_QA_REASONING_ENABLED='false',
    LOCAL_QA_DAILY_LIMIT='4', LOCAL_QA_DAY_CALLS='4', LOCAL_QA_DAY_TOKENS='100000',
    LOCAL_QA_DAY_SECONDS='720', ENABLE_COMMUNITY='false', HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1')
for key in ('DATABASE_URL', 'DB_HOST', 'DB_PASSWORD', 'RULEBOOK_STORAGE_BUCKET',
            'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OPENAI_API_KEY'):
    os.environ.pop(key, None)

import fitz
from fastapi import FastAPI
from fastapi.responses import Response
from src import database as db, editorial_api as editorial, editorial_visuals as visuals, import_jobs
from src.models import Game
from src.local_runtime import open_local
with open_local('http://127.0.0.1:11434/api/tags', timeout=5) as response:
    model_identity = next(m for m in json.load(response)['models'] if m['name'] == 'qwen3:8b')

db.DB_PATH = root / 'rules.db'
visuals.DATA_DIR = root
db.init_db()
editorial.init_editorial_db()
game = 'hegemony-model-e2e'
db.create_game(Game(id=game, name='Hegemony 原文問答驗證'))
pdf_path = backend / 'data/Hegemony_-_English_Rulebook_v1.2_-_Highlighted_Changes.pdf'
pdf_bytes = pdf_path.read_bytes()
digest = hashlib.sha256(pdf_bytes).hexdigest()
assert digest == '0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9'
quote = 'At the start of the Production Phase, discard the Strike token from all Companies with Level 3 Wages.'
with fitz.open(stream=pdf_bytes, filetype='pdf') as original:
    page_count = len(original)
    page_text = ' '.join(original[15].get_text().split())
    assert quote in page_text
    image = original[15].get_pixmap(matrix=fitz.Matrix(1, 1)).tobytes('png')
    excerpt = fitz.open()
    excerpt.insert_pdf(original, from_page=15, to_page=15)
    excerpt_bytes = excerpt.tobytes()
    excerpt.close()

# Public corpus intentionally contains only this exact, human-confirmed rule.
# Private corpus uses native extraction of the complete original page, no fabricated rules.
document = {'blocks': [
    {'kind': '文件', 'id': 'META', 'fields': {'遊戲': 'Hegemony 原文問答驗證', '版本': '英文 v1.2 開發案例'}},
    {'kind': '來源', 'id': 'S1', 'fields': {'名稱': 'Hegemony 英文基本規則', '版本': 'v1.2', 'PDF頁數': str(page_count),
        '網址': 'https://hegemonicproject.com/wp-content/uploads/2023/04/Hegemony-English-Rulebook-v1.2.pdf'}},
    {'kind': '術語', 'id': 'T1', 'fields': {'中文': '罷工標記', '原文': 'Strike token'}},
    {'kind': '涵蓋', 'id': 'C1', 'fields': {'章節': '開發案例', '來源': 'S1', 'PDF頁碼': '16', '規則': 'R1', '狀態': '已整理'}},
    {'kind': '涵蓋', 'id': 'C2', 'fields': {'章節': '測試範圍外', '來源': 'S1', 'PDF頁碼': f'1-15,17-{page_count}',
        '狀態': '不適用', '說明': '本隔離開發案例只提供第16頁指定原句，不表示全書已整理。'}},
    {'kind': '規則', 'id': 'R1', 'fields': {'大項': '進行遊戲', '標題': '生產開始時工資第3級的罷工標記',
        '內容': '生產階段開始時棄掉所有工資第3級公司的罷工標記。', '角色': '全部', '人數': '全部', '擴充': '全部',
        '條件': '生產階段開始時', '例外': '無', '來源': 'S1', 'PDF頁碼': '16', '原文': quote, '狀態': '已確認'}},
]}
saved = editorial.save(game, editorial.Draft(document=document), 'integration-only')
for chapter in editorial.review_chapters(document):
    editorial.review_chapter(game, editorial.ChapterReview(version=saved['version'], chapter=chapter['id'], approved=True), 'integration-only')
editorial.publish(game, editorial.Publish(version=saved['version'], confirmed=True), 'integration-only')
imported = import_jobs.enqueue(game, 'Hegemony-v1.2-original-page-16.pdf', excerpt_bytes)
snapshot = import_jobs.build_draft(game, imported['id'])

app = FastAPI()
app.include_router(editorial.router)
from src.collection_session_api import router as collection_sessions
app.include_router(collection_sessions)
from src.game_catalog_api import router as catalog
app.include_router(catalog, prefix='/api/knowledge')


@app.get('/health')
def health():
    return {'mode': 'isolated-model-e2e', 'model_calls_enabled': True, 'database': str(db.DB_PATH),
            'source_sha256': digest, 'call_cap': 4, 'model': model_identity,
            'raw_calls': str(root / 'real-calls.jsonl')}


@app.get('/integration-fixture')
def fixture():
    return {'game_id': game, 'import_id': imported['id'], 'version': saved['version'],
            'private_version': snapshot['version'], 'document': document, 'quote': quote,
            'source_sha256': digest, 'excerpt_sha256': hashlib.sha256(excerpt_bytes).hexdigest(),
            'private_page_mapping': {'1': 'original PDF page 16'}}


@app.get('/original-page-16')
def source_image():
    return Response(image, media_type='image/png')


@app.get('/model-evidence')
def evidence():
    conn = db._connect()
    try:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        dispatches = [dict(r) for r in conn.execute('SELECT * FROM local_qa_dispatches')] if 'local_qa_dispatches' in tables else []
        return {'dispatches': dispatches, 'database': str(db.DB_PATH)}
    finally:
        conn.close()


if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='127.0.0.1', port=8028)
