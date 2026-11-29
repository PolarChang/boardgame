"""Replay saved model JSON against current contracts, with network forbidden."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--backend', required=True)
    parser.add_argument('--input', required=True, help='Saved real-calls.jsonl, never a live endpoint')
    parser.add_argument('--output', required=True, help='New report file under this repository tmp/')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    source = Path(args.input).resolve()
    target = Path(args.output).resolve()
    if not target.is_relative_to(root / 'tmp') or target == source or target.exists():
        parser.error('Output must be a new file under repository tmp/; existing evidence is never overwritten.')
    rows = [json.loads(line) for line in source.read_text(encoding='utf-8').splitlines() if line.strip()]
    backend = Path(args.backend).resolve()
    os.environ['KNOWLEDGE_DISABLE_LOCAL_ENV'] = 'true'
    os.environ['KNOWLEDGE_LOCAL_ROOT'] = str(target.parent / 'unused-isolated-root')
    network_attempts = []

    def forbid_network(event, details):
        if event in ('socket.connect', 'socket.bind'):
            network_attempts.append(event)
            raise RuntimeError('Network is forbidden during saved-answer replay')

    sys.addaudithook(forbid_network)
    sys.path.insert(0, str(backend))
    from src import local_grounded_answer as qa
    from src.editorial_answer_contract import render_answer, source_evidence
    from src.local_qa import grounded, evidence_consistent

    def body(row):
        return json.loads(row['payload']['contents'][0]['parts'][0]['text'])

    def decoded(row):
        return qa.decode(row['result'])

    def single(operation):
        found = [r for r in rows if r.get('operation') == operation and r.get('result') is not None]
        if len(found) != 1:
            raise ValueError(f'Expected one successful saved {operation}; split separate runs before replay.')
        return found[0]

    public = single('editorial-qa')
    public_result = decoded(public)
    public_selected = {b['id']: b for b in body(public)['rules']}
    rendered = render_answer(public_result)
    evidence = source_evidence(public_result['citations'], public_selected)
    public_checks = {
        'not_a_refusal': public_result['cannot_determine'] is False,
        'explanation_preserved': bool(public_result['rule_explanation'].strip()) and public_result['rule_explanation'].strip() in rendered,
        'exact_original_evidence': grounded({'citations': public_result['citations'], 'evidence': evidence}, public_selected),
        'known_consistency_veto': evidence_consistent(rendered, list(public_selected.values())),
    }

    operations = ['qa-source-inventory', 'qa-claims', 'qa-support-audit']
    saved = [single(operation) for operation in operations]
    initial = body(saved[0])
    selected = {b['id']: b for b in initial['rules']}
    for row in saved:
        if (body(row)['rules'] != initial['rules'] or row['model'] != saved[0]['model']
                or body(row)['question'] != initial['question']
                or body(row).get('confirmed_context', {}) != initial.get('confirmed_context', {})):
            raise ValueError('Saved private stages do not share identical evidence, question, context and model')
    pending = iter(saved)
    replayed_operations = []
    original_generate = qa.generate

    def replay_generate(model, payload, **kwargs):
        row = next(pending)
        if kwargs['operation'] != row['operation'] or model != row['model']:
            raise ValueError('Current pipeline changed its saved stage order or model')
        current = json.loads(payload['contents'][0]['parts'][0]['text'])
        if current['rules'] != initial['rules'] or current['question'] != initial['question']:
            raise ValueError('Current pipeline changed saved evidence or question')
        replayed_operations.append(kwargs['operation'])
        return row['result']

    qa.generate = replay_generate
    try:
        private_result = qa.answer_from_evidence(initial['question'], selected, 'offline-replay',
            model=saved[0]['model'], inventory_first=True, support_audit=True,
            confirmed_context=initial.get('confirmed_context'), thinking=False)
    finally:
        qa.generate = original_generate
    try:
        next(pending)
        raise ValueError('Not all saved stages were replayed')
    except StopIteration:
        pass
    saved_final = [r['result'] for r in rows if r['function'] == 'answer_from_evidence']
    if len(saved_final) != 1:
        raise ValueError('Expected exactly one saved private final result')

    def rejects(action):
        try:
            action()
        except ValueError:
            return True
        return False

    faults = {
        'unknown_id': rejects(lambda: source_evidence(['NOT-IN-SNAPSHOT'], public_selected)),
        'translation_only': rejects(lambda: source_evidence(['R'], {'R': {'fields': {'內容': '翻譯，非原文'}}})),
        'missing_explanation': rejects(lambda: render_answer({**public_result, 'rule_explanation': ''})),
    }
    files = ['local_grounded_answer.py', 'editorial_answer_contract.py', 'local_qa.py']
    report = {
        'scope': 'Offline structural replay of saved real model responses; NOT a new generation, browser E2E, or semantic acceptance.',
        'input_sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'backend_sha256': {name: hashlib.sha256((backend / 'src' / name).read_bytes()).hexdigest() for name in files},
        'replay_tool_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        'public': {'checks': public_checks, 'answer': rendered, 'evidence': evidence},
        'private': {'operations': replayed_operations, 'matches_saved_final': private_result == saved_final[0], 'result': private_result},
        'controlled_faults_rejected': faults,
        'model_dispatches': 0, 'network_attempts': network_attempts,
        'semantic_acceptance': 'NOT_RUN; existing human findings are not overridden by structural PASS.',
    }
    passed = all(public_checks.values()) and all(faults.values()) and report['private']['matches_saved_final'] and not network_attempts
    report['structural_replay_passed'] = passed
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open('x', encoding='utf-8') as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write('\n')
    print(f"{'PASS' if passed else 'FAIL'}: saved-answer structural replay; 0 model dispatches. Report: {target}")
    return 0 if passed else 1


if __name__ == '__main__':
    raise SystemExit(main())
