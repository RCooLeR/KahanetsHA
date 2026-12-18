"""DataUpdateCoordinator for Kahanets with ETag caching and local minute transitions."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import logging
from typing import Any

from aiohttp import ClientError, ClientSession, ClientTimeout
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_point_in_time
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import CLIENT_HEADER, CLIENT_VALUE, DOMAIN, USER_AGENT
from .schedule import (
    QueueEvaluation,
    QueueRef,
    evaluate_queue,
    next_kyiv_midnight,
    parse_document,
    parse_index,
)

_LOGGER = logging.getLogger(__name__)
_HTTP_TIMEOUT = ClientTimeout(total=10)


def _request_headers(etag: str | None = None) -> dict[str, str]:
    headers = {
        "User-Agent": USER_AGENT,
        CLIENT_HEADER: CLIENT_VALUE,
        "Accept": "application/json",
    }
    if etag:
        headers["If-None-Match"] = etag
    return headers


async def async_fetch_index(
    session: ClientSession, api_base: str, etag: str | None = None
) -> tuple[dict[str, Any] | None, str | None, bool]:
    """Fetch kahanets.index/1 with conditional ETag. Returns (index, etag, not_modified)."""
    url = f"{api_base.rstrip('/')}/index.json"
    async with session.get(url, headers=_request_headers(etag), timeout=_HTTP_TIMEOUT) as resp:
        if resp.status == 304:
            return None, etag, True
        if resp.status != 200:
            raise UpdateFailed(f"index.json: HTTP {resp.status}")
        payload = await resp.json()
        parsed = parse_index(payload)
        return parsed, resp.headers.get("ETag") or etag, False


class KahanetsCoordinator(DataUpdateCoordinator[dict[str, QueueEvaluation]]):
    """Polls Kahanets collector endpoints and evaluates schedules at exact Kyiv switch minutes."""

    def __init__(
        self,
        hass: HomeAssistant,
        api_base: str,
        queues: list[QueueRef],
        poll_seconds: int,
        config_entry: ConfigEntry | None = None,
    ) -> None:
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=timedelta(seconds=poll_seconds),
            config_entry=config_entry,
        )
        self.api_base = api_base.rstrip("/")
        self.queues = queues
        self._index: dict[str, Any] | None = None
        self._index_etag: str | None = None
        self._index_fetched_at: datetime | None = None
        self._docs: dict[str, dict[str, Any]] = {}
        self._etags: dict[str, str] = {}
        self._cancel_tick: CALLBACK_TYPE | None = None

    async def _async_update_data(self) -> dict[str, QueueEvaluation]:
        session = async_get_clientsession(self.hass)
        now = datetime.now(timezone.utc)

        if self._index is None or self._index_fetched_at is None or (now - self._index_fetched_at) >= timedelta(minutes=30):
            try:
                parsed, new_etag, not_mod = await async_fetch_index(session, self.api_base, self._index_etag)
                self._index_fetched_at = now
                if not not_mod and parsed is not None:
                    self._index = parsed
                    self._index_etag = new_etag
            except (ClientError, TimeoutError, ValueError, UpdateFailed) as err:
                _LOGGER.debug("Kahanets index refresh skipped: %s", err)

        any_ok = False
        last_err: Exception | None = None
        for ref in self.queues:
            url = f"{self.api_base}/{ref.supplier}/{ref.queue}.json"
            try:
                async with session.get(
                    url,
                    headers=_request_headers(self._etags.get(ref.key)),
                    timeout=_HTTP_TIMEOUT,
                ) as resp:
                    if resp.status == 304:
                        any_ok = True
                        continue
                    if resp.status != 200:
                        last_err = UpdateFailed(f"{ref.key}: HTTP {resp.status}")
                        continue
                    payload = await resp.json()
                    doc = parse_document(payload)
                    self._docs[ref.key] = doc
                    if new_etag := resp.headers.get("ETag"):
                        self._etags[ref.key] = new_etag
                    any_ok = True
            except (ClientError, TimeoutError, ValueError) as err:
                last_err = err
        if not any_ok and not self._docs and last_err is not None:
            raise UpdateFailed(f"Kahanets refresh failed: {last_err}") from last_err
        return self._evaluate_and_arm()

    def _evaluate_and_arm(self) -> dict[str, QueueEvaluation]:
        now = datetime.now(timezone.utc)
        evaluated = {
            ref.key: evaluate_queue(ref, self._docs.get(ref.key), now, self._index)
            for ref in self.queues
        }
        self._schedule_next_transition(evaluated, now)
        return evaluated

    def _schedule_next_transition(
        self, evaluated: dict[str, QueueEvaluation], now: datetime
    ) -> None:
        if self._cancel_tick:
            self._cancel_tick()
            self._cancel_tick = None
        future_changes = [
            ev.next_change
            for ev in evaluated.values()
            if ev.next_change is not None and ev.next_change > now
        ]
        # Always wake at Kyiv midnight so today/tomorrow schedules roll over immediately.
        future_changes.append(next_kyiv_midnight(now))
        earliest = min(future_changes) + timedelta(seconds=1)

        @callback
        def _on_transition(_now: datetime) -> None:
            self.async_set_updated_data(self._evaluate_and_arm())

        self._cancel_tick = async_track_point_in_time(self.hass, _on_transition, earliest)

    def async_shutdown_timers(self) -> None:
        if self._cancel_tick:
            self._cancel_tick()
            self._cancel_tick = None
