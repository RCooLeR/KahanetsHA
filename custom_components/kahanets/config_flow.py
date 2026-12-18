"""Config flow for Kahanets Home Assistant integration."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback

from .const import (
    CONF_API_BASE,
    CONF_POLL_SECONDS,
    CONF_WATCH_CONFIG,
    DEFAULT_API_BASE,
    DEFAULT_POLL_SECONDS,
    DOMAIN,
    MIN_POLL_SECONDS,
)
from .schedule import decode_watch_config, encode_watch_config


def _schema(defaults: dict[str, Any]) -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(
                CONF_WATCH_CONFIG,
                default=defaults.get(CONF_WATCH_CONFIG, "poe/4.2=Дім"),
            ): str,
            vol.Optional(
                CONF_API_BASE,
                default=defaults.get(CONF_API_BASE, DEFAULT_API_BASE),
            ): str,
            vol.Optional(
                CONF_POLL_SECONDS,
                default=defaults.get(CONF_POLL_SECONDS, DEFAULT_POLL_SECONDS),
            ): vol.All(vol.Coerce(int), vol.Range(min=MIN_POLL_SECONDS, max=1800)),
        }
    )


class KahanetsConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Handle initial setup of Kahanets."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None):
        errors: dict[str, str] = {}
        if user_input is not None:
            queues = decode_watch_config(user_input[CONF_WATCH_CONFIG])
            if not queues:
                errors[CONF_WATCH_CONFIG] = "invalid_queues"
            else:
                normalized = encode_watch_config(queues)
                data = {
                    CONF_WATCH_CONFIG: normalized,
                    CONF_API_BASE: user_input.get(CONF_API_BASE, DEFAULT_API_BASE).strip(),
                    CONF_POLL_SECONDS: int(user_input.get(CONF_POLL_SECONDS, DEFAULT_POLL_SECONDS)),
                }
                return self.async_create_entry(title="Kahanets", data=data)
        return self.async_show_form(
            step_id="user",
            data_schema=_schema(user_input or {}),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: config_entries.ConfigEntry):
        return KahanetsOptionsFlow(config_entry)


class KahanetsOptionsFlow(config_entries.OptionsFlow):
    """Handle runtime queue/interval updates."""

    def __init__(self, entry: config_entries.ConfigEntry) -> None:
        self._entry = entry

    async def async_step_init(self, user_input: dict[str, Any] | None = None):
        errors: dict[str, str] = {}
        current = {**self._entry.data, **self._entry.options}
        if user_input is not None:
            queues = decode_watch_config(user_input[CONF_WATCH_CONFIG])
            if not queues:
                errors[CONF_WATCH_CONFIG] = "invalid_queues"
            else:
                return self.async_create_entry(
                    title="",
                    data={
                        CONF_WATCH_CONFIG: encode_watch_config(queues),
                        CONF_API_BASE: user_input.get(CONF_API_BASE, DEFAULT_API_BASE).strip(),
                        CONF_POLL_SECONDS: int(user_input.get(CONF_POLL_SECONDS, DEFAULT_POLL_SECONDS)),
                    },
                )
        return self.async_show_form(
            step_id="init",
            data_schema=_schema(user_input or current),
            errors=errors,
        )
