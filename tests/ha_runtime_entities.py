"""Exercise real HA-generated IDs, registry renames, and unavailable states."""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
import json
import logging
import inspect
from pathlib import Path
import sys
import tempfile

from homeassistant.core import HomeAssistant
from homeassistant.config_entries import ConfigEntries, ConfigEntry
from homeassistant.helpers import entity_registry as er, device_registry as dr
from homeassistant.helpers.entity_platform import EntityPlatform

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from custom_components.kahanets.coordinator import KahanetsCoordinator
from custom_components.kahanets.schedule import QueueRef, evaluate_queue, parse_document, parse_index
from custom_components.kahanets.sensor import KahanetsOutageHoursSensor

async def main():
    with tempfile.TemporaryDirectory() as directory:
        hass = HomeAssistant(directory)
        hass.config_entries = ConfigEntries(hass, {})
        await hass.config_entries.async_initialize()
        if hasattr(dr, "async_setup"):
            dr.async_setup(hass)
        await dr.async_load(hass)
        await er.async_load(hass)
        refs = [QueueRef('poe', '4.2', '\u0414\u0456\u043c'), QueueRef('poe', '2.1', '\u0420\u043e\u0431\u043e\u0442\u0430')]
        fixtures = ROOT / 'tests' / 'fixtures'
        idx = parse_index(json.loads((fixtures / 'index.json').read_text(encoding='utf-8')))
        docs = [parse_document(json.loads((fixtures / f).read_text(encoding='utf-8'))) for f in ['queue-poe-4.2.json', 'queue-poe-2.1-minutes.json']]
        coordinator = KahanetsCoordinator(hass, 'http://127.0.0.1:1', refs, 3600)
        coordinator.async_set_updated_data({ref.key: evaluate_queue(ref, doc, datetime.fromisoformat(doc['lastSuccessAt'].replace('Z', '+00:00')), idx) for ref, doc in zip(refs, docs)})
        platform = EntityPlatform(hass=hass, logger=logging.getLogger(__name__), domain='sensor', platform_name='kahanets', platform=None, scan_interval=timedelta(hours=1), entity_namespace=None)
        entry = ConfigEntry(version=1, minor_version=1, domain="kahanets", title="Test", data={}, options={}, source="user", unique_id="fixture", discovery_keys={}, **({"subentries_data": None} if "subentries_data" in inspect.signature(ConfigEntry).parameters else {}))
        # Insert the fixture entry without running external collector setup.
        hass.config_entries._entries[entry.entry_id] = entry
        platform.config_entry = entry
        sensors = [KahanetsOutageHoursSensor(coordinator, ref) for ref in refs]
        # Reserve both HA generations of the default object ID: Core must suffix it.
        for occupied in ("sensor.kahanets_robota_2_1_outage_hours_today", "sensor.kahanets_robota_2_1_kahanets_robota_2_1_outage_hours_today"):
            hass.states.async_set(occupied, "0")
        await platform.async_add_entities(sensors)
        await hass.async_block_till_done()
        assigned = [e.entity_id for e in sensors]
        assert all(assigned) and assigned[1].endswith("_2"), assigned
        registry = er.async_get(hass)
        renamed = 'sensor.domashnia_cherha'
        registry.async_update_entity(assigned[0], new_entity_id=renamed)
        await hass.async_block_till_done()
        assert sensors[0].entity_id == renamed, sensors[0].entity_id
        states = {e.entity_id: hass.states.get(e.entity_id).as_dict() for e in sensors}
        for ref, state in zip(refs, states.values()):
            assert state['attributes']['kahanets_role'] == 'outage_hours_today'
            assert state['attributes']['supplier'] == ref.supplier and state['attributes']['queue'] == ref.queue
            assert 'today_intervals' in state['attributes']
        coordinator.last_update_success = False
        coordinator.async_update_listeners()
        await hass.async_block_till_done()
        unavailable = {e.entity_id: hass.states.get(e.entity_id).as_dict() for e in sensors}
        for ref, state in zip(refs, unavailable.values()):
            assert state['state'] == 'unavailable', state['state']
            assert state['attributes']['kahanets_role'] == 'outage_hours_today'
            assert state['attributes']['queue'] == ref.queue
            assert 'today_intervals' not in state['attributes']
        coordinator.async_set_updated_data({})
        await hass.async_block_till_done()
        for ref, entity in zip(refs, sensors):
            state = hass.states.get(entity.entity_id)
            assert state.state == "unknown"
            assert state.attributes["queue"] == ref.queue
            assert state.attributes["kahanets_role"] == "outage_hours_today"
        print(json.dumps({'assigned': assigned, 'available': states, 'unavailable': unavailable}, default=str, ensure_ascii=True))
        await platform.async_reset()
        await hass.async_stop(force=True)

if __name__ == '__main__':
    asyncio.run(main())
