"""Exercise the actual HA resource collection and HTTP router in a disposable Core."""

from __future__ import annotations

import asyncio
import hashlib
from pathlib import Path
import sys
import tempfile

from aiohttp import ClientSession
from homeassistant.components.http import HomeAssistantHTTP
from homeassistant.components.http.cors import setup_cors
from homeassistant.components.lovelace.dashboard import LovelaceStorage
from homeassistant.components.lovelace.resources import (
    ResourceStorageCollection, ResourceYAMLCollection,
)
from homeassistant.const import __version__
from homeassistant.core import HomeAssistant

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from custom_components.kahanets import async_setup
from custom_components.kahanets.card import async_setup_card

URL = "/kahanets/kahanets-card.js"
BUNDLE = (ROOT / "custom_components/kahanets/www/kahanets-card.js").read_bytes()
EXPECTED = URL + "?v=" + hashlib.sha256(BUNDLE).hexdigest()
DASHBOARD = {"views": [{"cards": [{"type": "custom:kahanets-card",
    "entities": ["sensor.kahanets_test_outage_hours_today"]}]}]}


def set_resources(hass, dashboard, resources, mode):
    try:
        from homeassistant.components.lovelace import LOVELACE_DATA, LovelaceData
    except ImportError:
        hass.data["lovelace"] = {"mode": mode, "resources": resources,
                                "dashboards": {None: dashboard}}
    else:
        hass.data[LOVELACE_DATA] = LovelaceData(
            resource_mode=mode, dashboards={None: dashboard},
            resources=resources, yaml_dashboards={},
        )


async def scenario(directory, *, legacy=False, restart=False, yaml=False, expected_id=None):
    hass = HomeAssistant(directory)
    hass.http = HomeAssistantHTTP(
        hass, ssl_certificate=None, ssl_peer_certificate=None, ssl_key=None,
        server_host=["127.0.0.1"], server_port=0, trusted_proxies=[],
        ssl_profile="modern",
    )
    setup_cors(hass.http.app, [])
    dashboard = LovelaceStorage(hass, None)
    if not restart:
        await dashboard.async_save(DASHBOARD)
    if yaml:
        resources = ResourceYAMLCollection([{"url": "/local/kahanets-card.js", "type": "module"}])
        set_resources(hass, dashboard, resources, "yaml")
    else:
        resources = ResourceStorageCollection(hass, dashboard)
        set_resources(hass, dashboard, resources, "storage")
        await resources.async_get_info()
    legacy_id = None
    if legacy and not restart and not yaml:
        legacy_id = (await resources.async_create_item(
            {"url": "/local/kahanets-card.js?v=old", "res_type": "module"}
        ))["id"]
        await resources.async_create_item(
            {"url": "/local/kahanets/kahanets-card.js", "res_type": "module"}
        )
        await resources.async_create_item(
            {"url": "/local/unrelated.js", "res_type": "module"}
        )
    # Test the real HA router after the server has started, not only a mock.
    if hasattr(hass.http, "async_bind"):
        await hass.http.async_bind()
    await hass.http.start()
    server = getattr(hass.http, "_server", None) or hass.http.site._server
    base_url = f"http://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    async with ClientSession() as client:
        assert await async_setup(hass, {})
        await asyncio.gather(*(async_setup_card(hass) for _ in range(3)))
        async with client.get(base_url + EXPECTED) as response:
            assert response.status == 200, response.status
            assert "javascript" in response.headers.get("Content-Type", "")
            assert await response.read() == BUNDLE
        async with client.get(base_url + "/kahanets/manifest.json") as response:
            assert response.status == 404
        items = resources.async_items()
        if yaml:
            assert items == [{"url": "/local/kahanets-card.js", "type": "module"}]
        else:
            owned = [item for item in items if "kahanets-card.js" in item["url"]]
            assert len(owned) == 1 and owned[0]["url"] == EXPECTED, items
            assert owned[0]["type"] == "module"
            if legacy_id or expected_id:
                assert owned[0]["id"] == (legacy_id or expected_id)
            if legacy:
                assert any(item["url"] == "/local/unrelated.js" for item in items)
        assert await dashboard.async_load(False) == DASHBOARD
    await hass.http.stop()
    # Core's shutdown event flushes its delayed resource storage writes.
    await hass.async_stop(force=True)
    return None if yaml else owned[0]["id"]


def main():
    for name, legacy, yaml in [("fresh", False, False), ("upgrade", True, False), ("yaml", False, True)]:
        with tempfile.TemporaryDirectory(prefix="kahanets-test-") as directory:
            resource_id = asyncio.run(scenario(directory, legacy=legacy, yaml=yaml))
            if not yaml:
                asyncio.run(scenario(directory, legacy=legacy, restart=True, expected_id=resource_id))
            print(f"Core {__version__}: {name} passed")


if __name__ == "__main__":
    main()
