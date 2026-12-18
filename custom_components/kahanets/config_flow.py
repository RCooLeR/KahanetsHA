"""Config flow and Options flow for Kahanets Home Assistant integration."""

from __future__ import annotations

from typing import Any

from aiohttp import ClientError
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import UpdateFailed

from .const import (
    CONF_API_BASE,
    CONF_POLL_SECONDS,
    CONF_WATCH_CONFIG,
    DEFAULT_API_BASE,
    DEFAULT_POLL_SECONDS,
    DOMAIN,
    MAX_QUEUES,
    MIN_POLL_SECONDS,
)
from .coordinator import async_fetch_index
from .schedule import QueueRef, build_regions, clean_label, decode_watch_config, encode_watch_config


def _watch_config_schema(defaults: dict[str, Any]) -> vol.Schema:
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


class _WizardMixin:
    """Shared Region -> Provider -> Queue wizard steps for ConfigFlow and OptionsFlow."""

    _api_base: str
    _poll_seconds: int
    _queues: list[QueueRef]
    _index: dict[str, Any] | None
    _regions: list[dict[str, Any]]
    _selected_region: dict[str, Any] | None
    _selected_provider: dict[str, Any] | None

    def _init_wizard_state(
        self,
        queues: list[QueueRef],
        api_base: str = DEFAULT_API_BASE,
        poll_seconds: int = DEFAULT_POLL_SECONDS,
    ) -> None:
        self._queues = list(queues)
        self._api_base = api_base.strip() or DEFAULT_API_BASE
        self._poll_seconds = int(poll_seconds)
        self._index = None
        self._regions = []
        self._selected_region = None
        self._selected_provider = None

    async def _ensure_regions(self) -> list[dict[str, Any]]:
        if self._regions:
            return self._regions
        session = async_get_clientsession(self.hass)  # type: ignore[attr-defined]
        lang = getattr(getattr(self.hass, "config", None), "language", "uk") or "uk"  # type: ignore[attr-defined]
        parsed, _, _ = await async_fetch_index(session, self._api_base)
        self._index = parsed
        self._regions = build_regions(parsed, lang)
        return self._regions

    async def async_step_region(self, user_input: dict[str, Any] | None = None):
        if hasattr(self, "_load_current"):
            self._load_current()  # type: ignore[attr-defined]
        if len(self._queues) >= MAX_QUEUES:
            return await self._finish_or_menu()  # type: ignore[attr-defined]
        try:
            regions = await self._ensure_regions()
        except (ClientError, TimeoutError, ValueError, UpdateFailed):
            return await self.async_step_watch_config()  # type: ignore[attr-defined]
        if not regions:
            return await self.async_step_watch_config()  # type: ignore[attr-defined]

        if user_input is not None:
            reg_id = user_input["region"]
            reg = next((r for r in regions if r["id"] == reg_id), None)
            if reg:
                self._selected_region = reg
                if len(reg["providers"]) == 1:
                    self._selected_provider = reg["providers"][0]
                    return await self.async_step_queue()
                return await self.async_step_provider()

        choices = {r["id"]: r["name"] for r in regions}
        return self.async_show_form(  # type: ignore[attr-defined]
            step_id="region",
            data_schema=vol.Schema({vol.Required("region"): vol.In(choices)}),
            description_placeholders={"count": str(len(self._queues)), "max": str(MAX_QUEUES)},
        )

    async def async_step_provider(self, user_input: dict[str, Any] | None = None):
        if not self._selected_region:
            return await self.async_step_region()
        providers = self._selected_region["providers"]
        if user_input is not None:
            pid = user_input["provider"]
            prov = next((p for p in providers if p["id"] == pid), None)
            if prov:
                self._selected_provider = prov
                return await self.async_step_queue()

        choices = {p["id"]: f"{p['name']} ({len(p['queues'])})" for p in providers}
        return self.async_show_form(  # type: ignore[attr-defined]
            step_id="provider",
            data_schema=vol.Schema({vol.Required("provider"): vol.In(choices)}),
            description_placeholders={"region": self._selected_region["name"]},
        )

    async def async_step_queue(self, user_input: dict[str, Any] | None = None):
        if not self._selected_provider:
            return await self.async_step_region()
        prov = self._selected_provider
        existing = {q.key for q in self._queues}
        available = [q for q in prov["queues"] if f"{prov['id']}/{q['id']}" not in existing]
        if not available:
            return await self.async_step_region()

        errors: dict[str, str] = {}
        if user_input is not None:
            qid = user_input["queue"]
            label = clean_label(user_input.get("label", ""))
            ref = QueueRef(supplier=prov["id"], queue=qid, label=label)
            self._queues.append(ref)
            if user_input.get("add_more") and len(self._queues) < MAX_QUEUES:
                self._selected_region = None
                self._selected_provider = None
                return await self.async_step_region()
            return await self._finish_or_menu()  # type: ignore[attr-defined]

        choices = {q["id"]: q["name"] for q in available}
        schema_dict: dict[Any, Any] = {
            vol.Required("queue"): vol.In(choices),
            vol.Optional("label", default=""): str,
        }
        if len(self._queues) + 1 < MAX_QUEUES:
            schema_dict[vol.Optional("add_more", default=False)] = bool
        return self.async_show_form(  # type: ignore[attr-defined]
            step_id="queue",
            data_schema=vol.Schema(schema_dict),
            errors=errors,
            description_placeholders={
                "provider": prov["name"],
                "count": str(len(self._queues)),
                "max": str(MAX_QUEUES),
            },
        )


class KahanetsConfigFlow(_WizardMixin, config_entries.ConfigFlow, domain=DOMAIN):
    """Handle initial setup of Kahanets via Region->Provider->Queue wizard or WatchConfig."""

    VERSION = 1

    def __init__(self) -> None:
        self._init_wizard_state([])

    async def async_step_user(self, user_input: dict[str, Any] | None = None):
        if user_input is not None and CONF_WATCH_CONFIG in user_input:
            return await self.async_step_watch_config(user_input)
        return self.async_show_menu(
            step_id="user",
            menu_options=["region", "watch_config"],
        )

    async def async_step_watch_config(self, user_input: dict[str, Any] | None = None):
        errors: dict[str, str] = {}
        if user_input is not None:
            queues = decode_watch_config(user_input[CONF_WATCH_CONFIG])
            if not queues:
                errors[CONF_WATCH_CONFIG] = "invalid_queues"
            else:
                self._queues = queues
                self._api_base = user_input.get(CONF_API_BASE, DEFAULT_API_BASE).strip() or DEFAULT_API_BASE
                self._poll_seconds = int(user_input.get(CONF_POLL_SECONDS, DEFAULT_POLL_SECONDS))
                return await self._finish_or_menu()
        return self.async_show_form(
            step_id="watch_config",
            data_schema=_watch_config_schema(user_input or {}),
            errors=errors,
        )

    async def _finish_or_menu(self):
        normalized = encode_watch_config(self._queues)
        title = "Kahanets"
        if len(self._queues) == 1:
            title = f"Kahanets ({self._queues[0].display_name})"
        return self.async_create_entry(
            title=title,
            data={
                CONF_WATCH_CONFIG: normalized,
                CONF_API_BASE: self._api_base,
                CONF_POLL_SECONDS: self._poll_seconds,
            },
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: config_entries.ConfigEntry):
        return KahanetsOptionsFlow()


class KahanetsOptionsFlow(_WizardMixin, config_entries.OptionsFlow):
    """Handle runtime queue wizard, removal, and WatchConfig updates (HA 2025+ compatible)."""

    def _load_current(self) -> None:
        if getattr(self, "_loaded", False):
            return
        current = {**self.config_entry.data, **self.config_entry.options}
        self._init_wizard_state(
            queues=decode_watch_config(current.get(CONF_WATCH_CONFIG, "")),
            api_base=current.get(CONF_API_BASE, DEFAULT_API_BASE),
            poll_seconds=int(current.get(CONF_POLL_SECONDS, DEFAULT_POLL_SECONDS)),
        )
        self._loaded = True

    async def async_step_init(self, user_input: dict[str, Any] | None = None):
        self._load_current()
        if user_input is not None and CONF_WATCH_CONFIG in user_input:
            return await self.async_step_watch_config(user_input)
        options = ["watch_config"]
        if len(self._queues) < MAX_QUEUES:
            options.insert(0, "region")
        if len(self._queues) >= 1:
            options.append("edit_queue")
        if len(self._queues) > 1:
            options.append("remove_queue")
        return self.async_show_menu(step_id="init", menu_options=options)

    async def async_step_edit_queue(self, user_input: dict[str, Any] | None = None):
        self._load_current()
        if not self._queues:
            return await self._finish_or_menu()
        if user_input is not None:
            target = user_input["queue_key"]
            new_label = clean_label(user_input.get("label", ""))
            make_primary = bool(user_input.get("make_primary", False))
            updated: list[QueueRef] = []
            promoted: QueueRef | None = None
            for q in self._queues:
                if q.key == target:
                    item = QueueRef(supplier=q.supplier, queue=q.queue, label=new_label)
                    if make_primary:
                        promoted = item
                    else:
                        updated.append(item)
                else:
                    updated.append(q)
            if promoted is not None:
                updated.insert(0, promoted)
            self._queues = updated
            return await self._finish_or_menu()
        choices = {q.key: f"{q.display_name} ({q.key})" for q in self._queues}
        return self.async_show_form(
            step_id="edit_queue",
            data_schema=vol.Schema(
                {
                    vol.Required("queue_key"): vol.In(choices),
                    vol.Optional("label", default=""): str,
                    vol.Optional("make_primary", default=False): bool,
                }
            ),
        )

    async def async_step_remove_queue(self, user_input: dict[str, Any] | None = None):
        self._load_current()
        if len(self._queues) <= 1:
            return await self._finish_or_menu()
        if user_input is not None:
            target = user_input["queue_key"]
            self._queues = [q for q in self._queues if q.key != target]
            return await self._finish_or_menu()
        choices = {q.key: f"{q.display_name} ({q.key})" for q in self._queues}
        return self.async_show_form(
            step_id="remove_queue",
            data_schema=vol.Schema({vol.Required("queue_key"): vol.In(choices)}),
        )

    async def async_step_watch_config(self, user_input: dict[str, Any] | None = None):
        self._load_current()
        errors: dict[str, str] = {}
        defaults = {
            CONF_WATCH_CONFIG: encode_watch_config(self._queues),
            CONF_API_BASE: self._api_base,
            CONF_POLL_SECONDS: self._poll_seconds,
        }
        if user_input is not None:
            queues = decode_watch_config(user_input[CONF_WATCH_CONFIG])
            if not queues:
                errors[CONF_WATCH_CONFIG] = "invalid_queues"
            else:
                self._queues = queues
                self._api_base = user_input.get(CONF_API_BASE, DEFAULT_API_BASE).strip() or DEFAULT_API_BASE
                self._poll_seconds = int(user_input.get(CONF_POLL_SECONDS, DEFAULT_POLL_SECONDS))
                return await self._finish_or_menu()
        return self.async_show_form(
            step_id="watch_config",
            data_schema=_watch_config_schema(user_input or defaults),
            errors=errors,
        )

    async def _finish_or_menu(self):
        return self.async_create_entry(
            title="",
            data={
                CONF_WATCH_CONFIG: encode_watch_config(self._queues),
                CONF_API_BASE: self._api_base,
                CONF_POLL_SECONDS: self._poll_seconds,
            },
        )
