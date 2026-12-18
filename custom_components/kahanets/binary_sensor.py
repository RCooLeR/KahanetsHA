"""Binary sensors for Kahanets power and emergency status."""

from __future__ import annotations

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
)
from homeassistant.config_entries import ConfigEntry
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
    entities: list[BinarySensorEntity] = []
    for ref in coordinator.queues:
        entities.append(KahanetsPowerBinarySensor(coordinator, ref))
        entities.append(KahanetsEmergencyBinarySensor(coordinator, ref))
    async_add_entities(entities)


class _BaseBinarySensor(CoordinatorEntity[KahanetsCoordinator], BinarySensorEntity):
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


class KahanetsPowerBinarySensor(_BaseBinarySensor):
    _attr_device_class = BinarySensorDeviceClass.POWER

    def __init__(self, coordinator: KahanetsCoordinator, ref: QueueRef) -> None:
        super().__init__(coordinator, ref, "power")
        self._attr_name = f"Kahanets {ref.display_name} Power"

    @property
    def is_on(self) -> bool | None:
        ev = self._eval
        return ev.power_on if ev else None

    @property
    def extra_state_attributes(self) -> dict:
        ev = self._eval
        if not ev:
            return {}
        return {
            "supplier": ev.ref.supplier,
            "queue": ev.ref.queue,
            "label": ev.ref.label,
            "provider_name": ev.provider_name,
            "region_name": ev.region_name,
            "possible_outage": ev.possible_outage,
            "day_status": ev.day_status,
            "stale": ev.stale,
            "updated_at": ev.updated_at,
        }


class KahanetsEmergencyBinarySensor(_BaseBinarySensor):
    _attr_device_class = BinarySensorDeviceClass.PROBLEM

    def __init__(self, coordinator: KahanetsCoordinator, ref: QueueRef) -> None:
        super().__init__(coordinator, ref, "emergency")
        self._attr_name = f"Kahanets {ref.display_name} Emergency"

    @property
    def is_on(self) -> bool | None:
        ev = self._eval
        return ev.emergency if ev else None

    @property
    def extra_state_attributes(self) -> dict:
        ev = self._eval
        if not ev:
            return {}
        return {
            "supplier": ev.ref.supplier,
            "queue": ev.ref.queue,
            "emergency_text": ev.emergency_text,
        }
