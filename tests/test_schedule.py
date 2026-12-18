"""Unit tests for Kahanets Home Assistant schedule evaluation against golden collector fixtures."""

from __future__ import annotations

from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import sys
import types
import unittest

# Load pure-Python const/schedule modules without importing homeassistant from __init__.py.
ROOT = Path(__file__).resolve().parents[1]
PKG_DIR = ROOT / "custom_components" / "kahanets"
pkg = types.ModuleType("kahanets_test_pkg")
pkg.__path__ = [str(PKG_DIR)]
sys.modules["kahanets_test_pkg"] = pkg

for mod_name in ("const", "schedule"):
    spec = importlib.util.spec_from_file_location(f"kahanets_test_pkg.{mod_name}", PKG_DIR / f"{mod_name}.py")
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules[f"kahanets_test_pkg.{mod_name}"] = mod
    spec.loader.exec_module(mod)

from kahanets_test_pkg.schedule import (  # noqa: E402
    QueueRef,
    decode_watch_config,
    encode_watch_config,
    evaluate_queue,
    parse_document,
)

CONTRACTS = ROOT.parent / "Kahanets" / "contracts" / "examples"


class KahanetsScheduleTests(unittest.TestCase):
    def test_watch_config_roundtrip_and_limit(self) -> None:
        refs = decode_watch_config("poe/4.2=Дім, dtek-kyiv/1.1=Робота, 3.1, bad/../x, poe/4.2=Dup")
        self.assertEqual(len(refs), 3)
        self.assertEqual(refs[0], QueueRef("poe", "4.2", "Дім"))
        self.assertEqual(refs[1], QueueRef("dtek-kyiv", "1.1", "Робота"))
        self.assertEqual(refs[2], QueueRef("poe", "3.1", ""))
        self.assertEqual(encode_watch_config(refs), "poe/4.2=Дім,dtek-kyiv/1.1=Робота,poe/3.1")
        self.assertEqual(refs[1].slug, "dtek_kyiv_1_1")

    def test_golden_fixtures_parse_and_evaluate(self) -> None:
        for name in ("queue-poe-4.2.json", "queue-poe-2.1-minutes.json", "queue-poe-5.1-dst.json"):
            raw = json.loads((CONTRACTS / name).read_text(encoding="utf-8"))
            doc = parse_document(raw)
            ref = QueueRef(doc["supplier"], doc["queue"], "Дім")
            now = datetime.fromisoformat(doc["lastSuccessAt"].replace("Z", "+00:00"))
            ev = evaluate_queue(ref, doc, now)
            self.assertEqual(ev.emergency, False)
            self.assertIn(ev.day_status, ("planned", "none", "unknown"))

    def test_unknown_day_and_emergency_never_report_on_or_off(self) -> None:
        ref = QueueRef("poe", "4.2", "Дім")
        raw = {
            "schema": "kahanets.queue/1",
            "supplier": "poe",
            "queue": "4.2",
            "version": 5,
            "status": "ok",
            "checkedAt": "2026-12-18T08:00:00Z",
            "lastSuccessAt": "2026-12-18T08:00:00Z",
            "changedAt": "2026-12-18T08:00:00Z",
            "source": "poe",
            "emergency": {"active": False, "since": None, "text": None},
            "days": [{"date": "2026-12-18", "state": "unknown", "outages": []}],
        }
        now = datetime(2026, 12, 18, 8, 5, tzinfo=timezone.utc)
        ev_unknown = evaluate_queue(ref, parse_document(raw), now)
        self.assertIsNone(ev_unknown.power_on)
        self.assertIsNone(ev_unknown.next_change)
        self.assertIsNone(ev_unknown.outage_hours_today)

        raw["days"] = [
            {
                "date": "2026-12-18",
                "state": "planned",
                "outages": [{"from": "14:00", "to": "18:00", "kind": "definite"}],
            }
        ]
        ev_on = evaluate_queue(ref, parse_document(raw), now)  # 10:05 Kyiv
        self.assertTrue(ev_on.power_on)
        self.assertTrue(ev_on.next_change_turning_off)
        self.assertEqual(ev_on.outage_hours_today, 4.0)
        self.assertIsNotNone(ev_on.next_change)
        assert ev_on.next_change is not None
        self.assertEqual(ev_on.next_change.hour, 14)

        raw["emergency"]["active"] = True
        ev_em = evaluate_queue(ref, parse_document(raw), now)
        self.assertTrue(ev_em.emergency)
        self.assertIsNone(ev_em.power_on)
        self.assertIsNone(ev_em.next_change)


if __name__ == "__main__":
    unittest.main()
