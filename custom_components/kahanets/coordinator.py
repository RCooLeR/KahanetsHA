"""DataUpdateCoordinator for Kahanets with ETag caching and local minute transitions."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import logging
from typing import Any

from aiohttp import ClientError
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_point_in_time
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import CLIENT_HEADER, CLIENT_VALUE, DOMAIN
from .schedule import QueueEvaluation, QueueRef, evaluate_queue, parse_document

_LOGGER = logging.getLogger(__name__)


class KahanetsCoordinator(DataUpdateCoordinator[dict[str, QueueEvaluation]]):
    """Polls Kahanets collector endpoints and evaluates schedules at exact Kyiv switch minutes."""

    def __init__(
        self,
        hass: HomeAssistant,
        api_base: str,
        queues: list[QueueRef],
        poll_seconds: int,
    ) -> None:
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=timedelta(seconds=poll_seconds),
        )
        self.api_base = api_base.rstrip("/")
        self.queues = queues
        self._docs: dict[str, dict[str, Any]] = {}
        self._etags: dict[str, str] = {}
        self._cancel_tick: CALLBACK_TYPE | None = None

    async def _async_update_data(self) -> dict[str, QueueEvaluation]:
        session = async_get_clientsession(self.hass)
        any_ok = False
        last_err: Exception | None = None
        for ref in self.queues:
            url = f"{self.api_base}/{ref.supplier}/{ref.queue}.json"
            headers = {CLIENT_HEADER: CLIENT_VALUE, "Accept": "application/json"}
            if etag := self._etags.get(ref.key):
                headers["If-None-Match"] = etag
            try:
                async with session.get(url, headers=headers, timeout=10) as resp:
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
            ref.key: evaluate_queue(ref, self._docs.get(ref.key), now)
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
        if not future_changes:
            return
        earliest = min(future_changes) + timedelta(seconds=1)

        @callback
        def _on_transition(_now: datetime) -> None:
            self.async_set_updated_data(self._evaluate_and_arm())

        self._cancel_tick = async_track_point_in_time(self.hass, _on_transition, earliest)

    def async_shutdown_timers(self) -> None:
        if self._cancel_tick:
            self._cancel_tick()
            self._cancel_tick = None
