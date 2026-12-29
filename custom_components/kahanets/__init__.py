"""Kahanets custom integration for Home Assistant."""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .card import async_setup_card
from .const import (
    CONF_API_BASE,
    CONF_POLL_SECONDS,
    CONF_WATCH_CONFIG,
    DEFAULT_API_BASE,
    DEFAULT_POLL_SECONDS,
    DOMAIN,
    PLATFORMS,
)
from .coordinator import KahanetsCoordinator
from .schedule import decode_watch_config

_LOGGER = logging.getLogger(__name__)


async def _async_setup_optional_card(hass: HomeAssistant) -> None:
    try:
        await async_setup_card(hass)
    except Exception:
        # The optional frontend must not make schedule entities unavailable.
        _LOGGER.exception("Unable to register Kahanets dashboard card")


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    await _async_setup_optional_card(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    await _async_setup_optional_card(hass)
    cfg = {**entry.data, **entry.options}
    queues = decode_watch_config(cfg.get(CONF_WATCH_CONFIG, ""))
    coordinator = KahanetsCoordinator(
        hass=hass,
        api_base=cfg.get(CONF_API_BASE, DEFAULT_API_BASE),
        queues=queues,
        poll_seconds=int(cfg.get(CONF_POLL_SECONDS, DEFAULT_POLL_SECONDS)),
        config_entry=entry,
    )
    await coordinator.async_config_entry_first_refresh()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_reload_entry))
    return True


async def _async_reload_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        coordinator: KahanetsCoordinator = hass.data[DOMAIN].pop(entry.entry_id)
        coordinator.async_shutdown_timers()
    return unloaded
