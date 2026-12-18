"""Pure-Python Kahanets schedule parser and Kyiv wall-time timeline evaluator."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
import re
from typing import Any
from zoneinfo import ZoneInfo

from .const import MAX_QUEUES

KYIV = ZoneInfo("Europe/Kyiv")
SUPPLIER_RE = re.compile(r"^[a-z][a-z0-9-]{0,79}$")
QUEUE_RE = re.compile(r"^[0-9A-Za-z]+(\.[0-9A-Za-z]+)*$")


@dataclass(frozen=True)
class QueueRef:
    supplier: str
    queue: str
    label: str = ""

    @property
    def key(self) -> str:
        return f"{self.supplier}/{self.queue}"

    @property
    def slug(self) -> str:
        return re.sub(r"[^a-z0-9]+", "_", f"{self.supplier}_{self.queue}".lower()).strip("_")

    @property
    def display_name(self) -> str:
        return f"{self.label} · {self.queue}" if self.label else f"{self.supplier} · {self.queue}"


@dataclass(frozen=True)
class Outage:
    start_str: str
    end_str: str
    start_min: int
    end_min: int
    possible: bool


@dataclass(frozen=True)
class DaySchedule:
    date: str
    state: str  # planned | none | unknown
    outages: tuple[Outage, ...]


@dataclass(frozen=True)
class QueueEvaluation:
    ref: QueueRef
    power_on: bool | None  # None when unknown or emergency (unknown never renders as ON/OFF)
    possible_outage: bool
    emergency: bool
    stale: bool
    next_change: datetime | None
    next_change_turning_off: bool
    outage_hours_today: float | None
    day_status: str
    today_intervals: list[dict[str, Any]]
    tomorrow_intervals: list[dict[str, Any]]
    updated_at: str | None


def parse_minute(clock: str) -> int | None:
    if clock == "24:00":
        return 1440
    m = re.match(r"^([01]\d|2[0-3]):([0-5]\d)$", clock)
    if not m:
        return None
    return int(m.group(1)) * 60 + int(m.group(2))


def clean_label(raw: str) -> str:
    return re.sub(r"[,=\r\n]+", " ", raw).strip()[:16]


def decode_watch_config(raw: str) -> list[QueueRef]:
    result: list[QueueRef] = []
    seen: set[str] = set()
    for part in raw.split(","):
        token = part.strip()
        if not token:
            continue
        if "=" in token:
            id_part, label_part = token.split("=", 1)
            label = clean_label(label_part)
        else:
            id_part, label = token, ""
        id_part = id_part.strip()
        if "/" in id_part:
            supplier, queue = id_part.split("/", 1)
            supplier = supplier.strip().lower()
            queue = queue.strip()
        else:
            supplier = "poe"
            queue = id_part
        if (
            not SUPPLIER_RE.match(supplier)
            or not QUEUE_RE.match(queue)
            or len(queue) > 80
            or queue == "emergency"
        ):
            continue
        ref = QueueRef(supplier=supplier, queue=queue, label=label)
        if ref.key in seen:
            continue
        seen.add(ref.key)
        result.append(ref)
        if len(result) >= MAX_QUEUES:
            break
    return result


def encode_watch_config(refs: list[QueueRef]) -> str:
    parts: list[str] = []
    for ref in refs[:MAX_QUEUES]:
        lbl = clean_label(ref.label)
        parts.append(f"{ref.key}={lbl}" if lbl else ref.key)
    return ",".join(parts)


def parse_document(raw: dict[str, Any]) -> dict[str, Any]:
    if raw.get("schema") != "kahanets.queue/1":
        raise ValueError("Unsupported Kahanets schema")
    supplier = str(raw.get("supplier", ""))
    queue = str(raw.get("queue", ""))
    if not SUPPLIER_RE.match(supplier) or not QUEUE_RE.match(queue):
        raise ValueError("Invalid supplier/queue identifier")
    days: list[DaySchedule] = []
    for d in raw.get("days", []):
        state = str(d.get("state", ""))
        if state not in ("planned", "none", "unknown"):
            raise ValueError(f"Invalid day state: {state}")
        outages: list[Outage] = []
        prev_end = 0
        for o in d.get("outages", []):
            s = parse_minute(str(o.get("from", "")))
            e = parse_minute(str(o.get("to", "")))
            if s is None or e is None or s < prev_end or e <= s or e > 1440:
                raise ValueError(f"Invalid outage interval: {o}")
            prev_end = e
            outages.append(
                Outage(
                    start_str=str(o["from"]),
                    end_str=str(o["to"]),
                    start_min=s,
                    end_min=e,
                    possible=o.get("kind") == "possible",
                )
            )
        days.append(DaySchedule(date=str(d["date"]), state=state, outages=tuple(outages)))
    return {
        "supplier": supplier,
        "queue": queue,
        "version": int(raw.get("version", 0)),
        "status": str(raw.get("status", "ok")),
        "lastSuccessAt": raw.get("lastSuccessAt"),
        "emergency": bool((raw.get("emergency") or {}).get("active", False)),
        "days": days,
    }


def _kyiv_instant(date_iso: str, minute: int) -> datetime:
    y, m, d = (int(x) for x in date_iso.split("-"))
    base = datetime(y, m, d, 0, 0, tzinfo=KYIV)
    if minute == 1440:
        nxt = (base.date() + timedelta(days=1))
        return datetime(nxt.year, nxt.month, nxt.day, 0, 0, tzinfo=KYIV)
    return datetime(y, m, d, minute // 60, minute % 60, tzinfo=KYIV)


def _serialize_outages(day: DaySchedule | None) -> list[dict[str, Any]]:
    if not day or day.state == "unknown":
        return []
    return [
        {
            "from": o.start_str,
            "to": o.end_str,
            "start": o.start_min,
            "end": o.end_min,
            "possible": o.possible,
        }
        for o in day.outages
    ]


def evaluate_queue(ref: QueueRef, doc: dict[str, Any] | None, now: datetime) -> QueueEvaluation:
    now_kyiv = now.astimezone(KYIV)
    today_iso = now_kyiv.date().isoformat()
    tomorrow_iso = (now_kyiv.date() + timedelta(days=1)).isoformat()
    minute_now = now_kyiv.hour * 60 + now_kyiv.minute

    if not doc:
        return QueueEvaluation(
            ref=ref,
            power_on=None,
            possible_outage=False,
            emergency=False,
            stale=False,
            next_change=None,
            next_change_turning_off=False,
            outage_hours_today=None,
            day_status="unknown",
            today_intervals=[],
            tomorrow_intervals=[],
            updated_at=None,
        )

    emergency = bool(doc["emergency"])
    last_ok_raw = doc.get("lastSuccessAt")
    stale = doc.get("status") == "stale"
    if not stale and isinstance(last_ok_raw, str):
        try:
            last_ok = datetime.fromisoformat(last_ok_raw.replace("Z", "+00:00"))
            if (now.astimezone(KYIV) - last_ok.astimezone(KYIV)) >= timedelta(minutes=20):
                stale = True
        except ValueError:
            pass

    days: list[DaySchedule] = doc["days"]
    today = next((d for d in days if d.date == today_iso), None)
    tomorrow = next((d for d in days if d.date == tomorrow_iso), None)

    if emergency:
        return QueueEvaluation(
            ref=ref,
            power_on=None,
            possible_outage=False,
            emergency=True,
            stale=False,
            next_change=None,
            next_change_turning_off=False,
            outage_hours_today=None,
            day_status="emergency",
            today_intervals=_serialize_outages(today),
            tomorrow_intervals=_serialize_outages(tomorrow),
            updated_at=last_ok_raw,
        )

    if not today or today.state == "unknown":
        return QueueEvaluation(
            ref=ref,
            power_on=None,
            possible_outage=False,
            emergency=False,
            stale=stale,
            next_change=None,
            next_change_turning_off=False,
            outage_hours_today=None,
            day_status="unknown",
            today_intervals=[],
            tomorrow_intervals=_serialize_outages(tomorrow),
            updated_at=last_ok_raw,
        )

    outage_minutes = sum(o.end_min - o.start_min for o in today.outages if not o.possible)
    outage_hours = round(outage_minutes / 60.0, 2)

    current_outage = next((o for o in today.outages if o.start_min <= minute_now < o.end_min), None)
    next_change: datetime | None = None
    turning_off = False

    if current_outage:
        power_on = False
        possible_outage = current_outage.possible
        if current_outage.end_min < 1440:
            next_change = _kyiv_instant(today_iso, current_outage.end_min)
        elif tomorrow and tomorrow.state != "unknown":
            carry = next((o for o in tomorrow.outages if o.start_min == 0), None)
            next_change = (
                _kyiv_instant(tomorrow_iso, carry.end_min)
                if carry
                else _kyiv_instant(today_iso, 1440)
            )
    else:
        power_on = True
        possible_outage = False
        upcoming = next((o for o in today.outages if o.start_min > minute_now), None)
        if upcoming:
            next_change = _kyiv_instant(today_iso, upcoming.start_min)
            turning_off = True
        elif tomorrow and tomorrow.state == "planned" and tomorrow.outages:
            next_change = _kyiv_instant(tomorrow_iso, tomorrow.outages[0].start_min)
            turning_off = True

    return QueueEvaluation(
        ref=ref,
        power_on=power_on,
        possible_outage=possible_outage,
        emergency=False,
        stale=stale,
        next_change=next_change,
        next_change_turning_off=turning_off,
        outage_hours_today=outage_hours,
        day_status=today.state,
        today_intervals=_serialize_outages(today),
        tomorrow_intervals=_serialize_outages(tomorrow),
        updated_at=last_ok_raw,
    )
