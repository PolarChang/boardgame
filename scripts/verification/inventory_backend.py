"""Real API/storage + controlled source selection/inventory, with no model transport."""
import importlib.util
import json
import os
from pathlib import Path
import sys

backend = Path(os.environ.get('KNOWLEDGE_BACKEND_DIR', 'D:/BoardGameRules'))
sys.path.insert(0, str(backend))
fixture_path = backend / 'tests/rule_knowledge/integration_server.py'
spec = importlib.util.spec_from_file_location('inventory_control_fixture', fixture_path)
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)
app = fixture.create_app()

os.environ.update(LOCAL_M3_QA_ENABLED='true', LOCAL_QA_DAILY_LIMIT='4', LOCAL_QA_DAY_CALLS='0',
                  HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1')
from src import local_grounded_answer as qa, local_qa, local_preview_qa, local_evidence_retrieval
from src import database as db

observations = []


class NoModelIndex:
    def prepare(self, blocks):
        pass


local_preview_qa._engines = (NoModelIndex(), NoModelIndex())


def selected_source_control(blocks, question, index, reranker, game_id, **kwargs):
    kwargs['metadata'].update(queries=[question], controlled_source_selection=True)
    selected = {b['id']: b for b in blocks if b['kind'] == '規則' and b['fields'].get('原文')}
    if not selected:
        raise RuntimeError('Control fixture must contain original text')
    return selected


def controlled_inventory(model, payload, **kwargs):
    if kwargs['operation'] != 'qa-source-inventory':
        raise RuntimeError('Unresolved inventory must never invoke claims or audit')
    body = json.loads(payload['contents'][0]['parts'][0]['text'])
    rules = body['rules']
    chosen = next(b['id'] for b in rules if b.get('evidence_role') != 'running_header')
    if 'unresolved' not in kwargs['response_schema']['properties']['units']['properties'][chosen]['properties']['relevance']['enum']:
        raise RuntimeError('Current schema has no unresolved exit')
    observations.append({'operation': kwargs['operation'], 'confirmed_context': body['confirmed_context']})
    if kwargs.get('on_inference'):
        kwargs['on_inference']()  # Exercise the real pipeline's stage accounting, not a real model dispatch.
    units = {b['id']: {'relevance': 'irrelevant', 'uncertainty': ''} for b in rules}
    units[chosen] = {'relevance': 'unresolved', 'uncertainty': '尚無法判定此段是否適用本題的行動時機。'}
    return {'candidates': [{'finishReason': 'STOP', 'content': {'parts': [{'text': json.dumps({'units': units})}]}}]}


local_evidence_retrieval.retrieve_evidence = selected_source_control
qa.generate = local_qa.generate = controlled_inventory

# Explicitly replace only the fixture health endpoint; production routes remain real.
app.router.routes = [route for route in app.router.routes if getattr(route, 'path', None) != '/health']


@app.get('/health')
def health():
    return {'mode': 'isolated-inventory-control', 'model_calls_enabled': False,
            'database': str(db.DB_PATH), 'adapters': ['fixed source selection', 'no embedding/reranker', 'controlled unresolved inventory response']}


@app.get('/inventory-control-evidence')
def evidence():
    conn = db._connect()
    try:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        count = conn.execute('SELECT COUNT(*) FROM local_qa_dispatches').fetchone()[0] if 'local_qa_dispatches' in tables else 0
        return {'controlled_stages': observations, 'actual_model_dispatches': count}
    finally:
        conn.close()


if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='127.0.0.1', port=8038)
