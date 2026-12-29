"""Serve the bundled card and maintain its Lovelace resource."""

from __future__ import annotations

import asyncio
import hashlib
import logging
from pathlib import Path
from urllib.parse import urlsplit

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)
_CARD_PATH = Path(__file__).parent / "www" / "kahanets-card.js"
_CARD_URL = "/kahanets/kahanets-card.js"
_LEGACY_URLS = {"/local/kahanets-card.js", "/local/kahanets/kahanets-card.js"}
_SETUP_KEY = "kahanets_card_setup"


def _owned_resource(item: dict) -> bool:
    """Match only the integration's exact documented local module URLs."""
    try:
        url = urlsplit(item.get("url", ""))
    except (TypeError, ValueError):
        return False
    return (
        item.get("type") == "module"
        and not url.scheme
        and not url.netloc
        and url.path in _LEGACY_URLS | {_CARD_URL}
    )


def _resource_collection(hass: HomeAssistant):
    """Support the historical dictionary and current LovelaceData layout."""
    # HassKey is not exposed in the oldest supported Core.
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA
    except ImportError:
        LOVELACE_DATA = "lovelace"
    data = hass.data.get(LOVELACE_DATA)
    if isinstance(data, dict):
        return data.get("resources"), data.get("resource_mode", data.get("mode"))
    return getattr(data, "resources", None), getattr(data, "resource_mode", getattr(data, "mode", None))


async def async_setup_card(hass: HomeAssistant) -> None:
    """Register the route once and reconcile storage-mode resources."""
    if getattr(hass, "http", None) is None:
        return
    state = hass.data.setdefault(_SETUP_KEY, {"lock": asyncio.Lock(), "url": None})
    async with state["lock"]:
        if state["url"] is None:
            digest = await hass.async_add_executor_job(
                lambda: hashlib.sha256(_CARD_PATH.read_bytes()).hexdigest()
            )
            await hass.http.async_register_static_paths(
                [StaticPathConfig(_CARD_URL, str(_CARD_PATH), False)]
            )
            state["url"] = f"{_CARD_URL}?v={digest}"
        url = state["url"]
        resources, mode = _resource_collection(hass)
        if resources is None:
            return
        if mode != "storage":
            if not any(
                item.get("type") == "module" and
                item.get("url", "").split("?", 1)[0] == _CARD_URL
                for item in resources.async_items()
            ):
                _LOGGER.info(
                    "Lovelace resources are YAML-managed; use %s as a module "
                    "and remove the old Kahanets resource from your YAML", _CARD_URL
                )
            return

        # HA 2024.12 lazily loads this collection; use its public async info API.
        await resources.async_get_info()
        owned = [item for item in resources.async_items() if _owned_resource(item)]
        if not owned:
            await resources.async_create_item({"url": url, "res_type": "module"})
            return
        # Prefer our canonical resource, otherwise migrate the old documented URL
        # in place, retaining the resource ID and the existing dashboards.
        selected = next(
            (item for item in owned if urlsplit(item["url"]).path == _CARD_URL),
            owned[0],
        )
        if selected["url"] != url:
            await resources.async_update_item(
                selected["id"], {"url": url, "res_type": "module"}
            )
        for item in owned:
            if item["id"] != selected["id"]:
                await resources.async_delete_item(item["id"])
