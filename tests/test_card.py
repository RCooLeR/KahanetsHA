"""Resource reconciliation tests, without a live HA instance."""

from __future__ import annotations

import asyncio
import hashlib
import importlib.util
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / "custom_components" / "kahanets" / "card.py"
URL = "/kahanets/kahanets-card.js"


class Resources:
    """Model the HA async resource collection, including lazy load."""

    def __init__(self, items=()):
        self.items = [dict(x) for x in items]
        self.loaded = False
        self.operations = []

    async def async_get_info(self):
        self.loaded = True
        return {"resources": len(self.items)}

    def async_items(self):
        assert self.loaded
        return list(self.items)

    async def async_create_item(self, data):
        assert self.loaded
        self.operations.append("create")
        self.items.append({"id": "new", "url": data["url"], "type": data["res_type"]})

    async def async_update_item(self, item_id, data):
        self.operations.append("update")
        item = next(i for i in self.items if i["id"] == item_id)
        item.update(url=data["url"], type=data["res_type"])

    async def async_delete_item(self, item_id):
        self.operations.append("delete")
        self.items = [i for i in self.items if i["id"] != item_id]


class CardTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        # Import the module without importing the rest of the integration or HA.
        http = ModuleType("homeassistant.components.http")
        http.StaticPathConfig = lambda url, path, cache: (url, path, cache)
        core = ModuleType("homeassistant.core")
        core.HomeAssistant = object
        self.current = ModuleType("homeassistant.components.lovelace.const")
        self.current.LOVELACE_DATA = "test-lovelace"
        self.modules = {
            "homeassistant": ModuleType("homeassistant"),
            "homeassistant.components": ModuleType("homeassistant.components"),
            "homeassistant.components.http": http,
            "homeassistant.core": core,
            "homeassistant.components.lovelace": ModuleType("homeassistant.components.lovelace"),
            "homeassistant.components.lovelace.const": self.current,
        }
        spec = importlib.util.spec_from_file_location("kahanets_card_test", PATH)
        self.card = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, self.modules):
            spec.loader.exec_module(self.card)
        self.expected = URL + "?v=" + hashlib.sha256(self.card._CARD_PATH.read_bytes()).hexdigest()

    def hass(self, resources, *, current=False, mode="storage", http=True):
        registrations = []

        async def register(configs):
            registrations.extend(configs)

        async def executor(function):
            return function()

        if current:
            data = {"test-lovelace": SimpleNamespace(resources=resources, resource_mode=mode)}
        else:
            data = {"lovelace": {"resources": resources, "mode": mode}}
        return SimpleNamespace(
            data=data, registrations=registrations, async_add_executor_job=executor,
            http=SimpleNamespace(async_register_static_paths=register) if http else None,
        )

    async def setup_card(self, hass, *, current=False):
        with patch.dict(sys.modules, self.modules):
            if not current:
                sys.modules["homeassistant.components.lovelace.const"] = None
            await self.card.async_setup_card(hass)

    async def test_fresh_install_old_and_current_core(self):
        for current in (False, True):
            resources = Resources()
            hass = self.hass(resources, current=current)
            await self.setup_card(hass, current=current)
            await self.setup_card(hass, current=current)
            self.assertEqual(resources.items, [{"id": "new", "url": self.expected, "type": "module"}])
            self.assertEqual(resources.operations, ["create"])
            self.assertEqual(hass.registrations, [(URL, str(self.card._CARD_PATH), False)])

    async def test_upgrade_migrates_documented_url_and_preserves_other_resources(self):
        other = {"id": "other", "url": "https://example.invalid/local/kahanets-card.js", "type": "module"}
        resources = Resources([
            {"id": "existing", "url": "/local/kahanets-card.js?v=old", "type": "module"},
            {"id": "duplicate", "url": "/local/kahanets/kahanets-card.js", "type": "module"},
            other,
        ])
        hass = self.hass(resources, current=True)
        await self.setup_card(hass, current=True)
        await self.setup_card(hass, current=True)
        self.assertEqual(resources.items, [
            {"id": "existing", "url": self.expected, "type": "module"}, other
        ])
        self.assertEqual(resources.operations, ["update", "delete"])

    async def test_canonical_resource_updated_without_duplication(self):
        resources = Resources([
            {"id": "old", "url": "/local/kahanets-card.js", "type": "module"},
            {"id": "canonical", "url": URL + "?v=old", "type": "module"},
        ])
        hass = self.hass(resources, current=True)
        with patch.dict(sys.modules, self.modules):
            await asyncio.gather(*(self.card.async_setup_card(hass) for _ in range(4)))
        self.assertEqual(resources.items, [
            {"id": "canonical", "url": self.expected, "type": "module"}
        ])
        self.assertEqual(resources.operations, ["update", "delete"])
        self.assertEqual(len(hass.registrations), 1)

    async def test_yaml_mode_and_headless_leave_resources_unchanged(self):
        resources = Resources([{"url": "/local/kahanets-card.js", "type": "module"}])
        resources.loaded = True
        hass = self.hass(resources, mode="yaml")
        await self.setup_card(hass)
        self.assertEqual(resources.operations, [])
        self.assertEqual(len(hass.registrations), 1)
        hass = self.hass(resources, http=False)
        await self.setup_card(hass)
        self.assertEqual(hass.registrations, [])
