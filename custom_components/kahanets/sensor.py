"""Sensors for Kahanets next switch timestamp and daily outage hours."""

from __future__ import annotations

from datetime import datetime

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorStateClass,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import KahanetsCoordinator
from .schedule import QueueEvaluation, QueueRef


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    coordinator: KahanetsCoordinator = hass.data[DOMAIN][entry.entry_id]
    entities: list[SensorEntity] = []
    for ref in coordinator.queues:
        entities.append(KahanetsNextChangeSensor(coordinator, ref))
        entities.append(KahanetsOutageHoursSensor(coordinator, ref))
    async_add_entities(entities)


class _BaseSensor(CoordinatorEntity[KahanetsCoordinator], SensorEntity):
    _attr_has_entity_name = False

    def __init__(self, coordinator: KahanetsCoordinator, ref: QueueRef, role: str) -> None:
        super().__init__(coordinator)
        self._ref = ref
        self._attr_unique_id = f"kahanets_{ref.slug}_{role}"
        self._attr_suggested_object_id = f"kahanets_{ref.slug}_{role}"

    @property
    def device_info(self) -> DeviceInfo:
        ev = self._eval
        model = ev.provider_name if ev and ev.provider_name else self._ref.supplier
        return DeviceInfo(
            identifiers={(DOMAIN, self._ref.key)},
            name=f"Kahanets · {self._ref.display_name}",
            manufacturer="Kahanets",
            model=model,
            entry_type=DeviceEntryType.SERVICE,
        )

    @property
    def _eval(self) -> QueueEvaluation | None:
        if not self.coordinator.data:
            return None
        return self.coordinator.data.get(self._ref.key)


class KahanetsNextChangeSensor(_BaseSensor):
    _attr_device_class = SensorDeviceClass.TIMESTAMP

    def __init__(self, coordinator: KahanetsCoordinator, ref: QueueRef) -> None:
        super().__init__(coordinator, ref, "next_change")
        self._attr_name = f"Kahanets {ref.display_name} Next Change"

    @property
    def native_value(self) -> datetime | None:
        ev = self._eval
        return ev.next_change if ev else None

    @property
    def extra_state_attributes(self) -> dict:
        ev = self._eval
        if not ev:
            return {}
        return {
            "turning_off": ev.next_change_turning_off,
            "possible": ev.possible_outage,
        }


class KahanetsOutageHoursSensor(_BaseSensor):
    _attr_native_unit_of_measurement = UnitOfTime.HOURS
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator: KahanetsCoordinator, ref: QueueRef) -> None:
        super().__init__(coordinator, ref, "outage_hours_today")
        self._attr_name = f"Kahanets {ref.display_name} Outage Hours Today"

    @property
    def native_value(self) -> float | None:
        ev = self._eval
        return ev.outage_hours_today if ev else None

    @property
    def capability_attributes(self) -> dict:
        # Identify the schedule sensor by data, not its HA-assigned entity ID.
        # Keep identity attributes even before the first successful poll and
        # while the coordinator is unavailable, so the dashboard can select it.
        return {
            **(super().capability_attributes or {}),
            "kahanets_role": "outage_hours_today",
            "supplier": self._ref.supplier,
            "queue": self._ref.queue,
            "label": self._ref.label,
            "display_name": self._ref.display_name,
        }

    @property
    def extra_state_attributes(self) -> dict:
        ev = self._eval
        if not ev:
            return {}
        return {
            "provider_name": ev.provider_name,
            "region_name": ev.region_name,
            "day_status": ev.day_status,
            "tomorrow_day_status": ev.tomorrow_day_status,
            "tomorrow_outage_hours": ev.tomorrow_outage_hours,
            "emergency": ev.emergency,
            "emergency_text": ev.emergency_text,
            "possible_outage": ev.possible_outage,
            "stale": ev.stale,
            "power_on": ev.power_on,
            "next_change": ev.next_change.isoformat() if ev.next_change else None,
            "turning_off": ev.next_change_turning_off,
            "today_intervals": ev.today_intervals,
            "tomorrow_intervals": ev.tomorrow_intervals,
            "version": ev.version,
            "source": ev.source,
            "updated_at": ev.updated_at,
        }
