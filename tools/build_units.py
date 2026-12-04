"""새 단원 4개 근거 파일과 문제 파일을 만들고 백엔드 검증기로 확인한다."""
import json, sys
from pathlib import Path

TEAM = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
BACKEND = TEAM / "backend"
sys.path.insert(0, str(BACKEND))
sys.path.insert(0, str(Path(__file__).parent))
from units_content import ROUNDS, SOURCES  # noqa: E402

data = BACKEND / "data"
for unit, text in SOURCES.items():
    (data / f"source.{unit}.txt").write_bytes(text.encode("utf-8"))

from app.catalog import RoundCatalog  # noqa: E402
from app.sources import read_sources  # noqa: E402

problems = []
extras = {}
for (unit, level), rows in ROUNDS.items():
    facts = read_sources(unit)
    extras[unit] = list(facts.values())
    out = []
    for num, diff, lt, li, sents, fix, exp, cards in rows:
        ids = {i for _, s in sents for i in s}
        out.append({
            "round_id": f"{unit}-{level}-{num}", "unit": unit, "difficulty": diff,
            "sentences": [{"idx": n, "text": t, "source_ids": s} for n, (t, s) in enumerate(sents)],
            "source_refs": [facts[k] for k in facts if k in ids],
            "lie_index": li, "lie_type": lt, "correct_text": fix, "explanation": exp,
            "reason_options": [{"id": "abc"[i], "text": t, "correct": ok} for i, (t, ok) in enumerate(cards)],
        })
        for t, _ in sents:
            if len(t) > 45: problems.append((unit, level, num, "sentence", len(t), t))
        ls = [len(t) for t, _ in cards]
        if ls and (max(ls) > 24 or max(ls) - min(ls) > 5): problems.append((unit, level, num, "cards", ls))
    payload = json.dumps(out, ensure_ascii=False, indent=2) + "\n"
    name = f"rounds.{unit}.{level}.json"
    (data / name).write_bytes(payload.encode("utf-8"))
    (TEAM / "frontend" / "public" / name).write_bytes(payload.encode("utf-8"))

for p in problems: print("PROBLEM", p)
for (unit, level) in ROUNDS:
    try:
        cat = RoundCatalog.load(data / f"rounds.{unit}.{level}.json", unit=unit)
        print("OK", unit, level, {k: len(v) for k, v in cat.lies.items()}, "truths", len(cat.truths))
    except Exception as e:  # noqa: BLE001
        print("FAIL", unit, level, e)

# 교과서 패널 채움 문장: 단원 근거 문장 전부 (전부 참)
ts = "// build_units.py 가 만든 파일. 단원별 교과서 근거 문장 (교과서 패널에 섞어 넣는 채움 문장).\n"
ts += "export const UNIT_FACTS: Record<string, string[]> = " + json.dumps(extras, ensure_ascii=False, indent=2) + "\n"
(TEAM / "frontend" / "src" / "lib" / "unitFacts.ts").write_bytes(ts.encode("utf-8"))
