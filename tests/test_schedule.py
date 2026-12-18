"""Unit tests for Kahanets Home Assistant integration and golden collector fixtures."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import sys
import types
import unittest

# Load pure-Python const/schedule modules without requiring a full Home Assistant install.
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
    build_regions,
    decode_watch_config,
    encode_watch_config,
    evaluate_queue,
    next_kyiv_midnight,
    parse_document,
    parse_index,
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

    def test_golden_index_and_region_grouping(self) -> None:
        raw_index = json.loads((CONTRACTS / "index.json").read_text(encoding="utf-8"))
        idx = parse_index(raw_index)
        self.assertGreaterEqual(len(idx["suppliers"]), 1)
        regions_uk = build_regions(idx, "uk")
        regions_en = build_regions(idx, "en")
        self.assertGreaterEqual(len(regions_uk), 1)
        self.assertGreaterEqual(len(regions_en), 1)
        self.assertIn("poe", idx["by_id"])

    def test_golden_fixtures_parse_and_evaluate(self) -> None:
        idx = parse_index(json.loads((CONTRACTS / "index.json").read_text(encoding="utf-8")))
        for name in ("queue-poe-4.2.json", "queue-poe-2.1-minutes.json", "queue-poe-5.1-dst.json"):
            raw = json.loads((CONTRACTS / name).read_text(encoding="utf-8"))
            doc = parse_document(raw)
            ref = QueueRef(doc["supplier"], doc["queue"], "Дім")
            now = datetime.fromisoformat(doc["lastSuccessAt"].replace("Z", "+00:00"))
            ev = evaluate_queue(ref, doc, now, idx)
            self.assertEqual(ev.emergency, False)
            self.assertIn(ev.day_status, ("planned", "none", "unknown"))
            self.assertTrue(ev.provider_name)

    def test_unknown_tomorrow_carryover_and_emergency(self) -> None:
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
            "source": "be-svitlo.oe.if.ua",
            "emergency": {"active": False, "since": None, "text": None},
            "days": [
                {"date": "2026-12-18", "state": "unknown", "outages": []},
                {
                    "date": "2026-12-19",
                    "state": "planned",
                    "outages": [{"from": "00:00", "to": "02:30", "kind": "definite"}],
                },
            ],
        }
        now = datetime(2026, 12, 18, 8, 5, tzinfo=timezone.utc)
        ev_unknown = evaluate_queue(ref, parse_document(raw), now)
        self.assertIsNone(ev_unknown.power_on)
        self.assertIsNone(ev_unknown.next_change)
        self.assertIsNone(ev_unknown.outage_hours_today)
        self.assertEqual(ev_unknown.tomorrow_day_status, "planned")
        self.assertEqual(ev_unknown.tomorrow_outage_hours, 2.5)
        self.assertEqual(len(ev_unknown.tomorrow_intervals), 1)

        # Outage ending at 24:00 carries over into tomorrow's 00:00-02:30 outage.
        raw["days"][0] = {
            "date": "2026-12-18",
            "state": "planned",
            "outages": [{"from": "22:00", "to": "24:00", "kind": "definite"}],
        }
        now_late = datetime(2026, 12, 18, 21, 0, tzinfo=timezone.utc)  # 23:00 Kyiv
        ev_carry = evaluate_queue(ref, parse_document(raw), now_late)
        self.assertFalse(ev_carry.power_on)
        self.assertIsNotNone(ev_carry.next_change)
        assert ev_carry.next_change is not None
        self.assertEqual((ev_carry.next_change.hour, ev_carry.next_change.minute), (2, 30))

        # Kyiv midnight helper always returns strictly future midnight instant.
        midnight = next_kyiv_midnight(now_late)
        self.assertGreater(midnight, now_late)
        self.assertEqual((midnight.hour, midnight.minute), (0, 0))

        # Emergency forces unknown power_on and preserves emergency text.
        raw["emergency"] = {"active": True, "since": "2026-12-18T08:00:00Z", "text": "ГАВ"}
        ev_em = evaluate_queue(ref, parse_document(raw), now)
        self.assertTrue(ev_em.emergency)
        self.assertEqual(ev_em.emergency_text, "ГАВ")
        self.assertIsNone(ev_em.power_on)
        self.assertIsNone(ev_em.next_change)

    def test_translations_and_manifest_valid_json(self) -> None:
        manifest = json.loads((PKG_DIR / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["domain"], "kahanets")
        self.assertTrue(manifest["config_flow"])
        for rel in ("strings.json", "translations/en.json", "translations/uk.json"):
            data = json.loads((PKG_DIR / rel).read_text(encoding="utf-8"))
            self.assertIn("config", data)
            self.assertIn("options", data)
            self.assertIn("region", data["config"]["step"])
            self.assertIn("watch_config", data["config"]["step"])


if __name__ == "__main__":
    unittest.main()
