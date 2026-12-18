interface OutageInterval {
  from: string;
  to: string;
  start: number;
  end: number;
  possible?: boolean;
}

interface HassEntity {
  entity_id: string;
  state: string;
  attributes: {
    display_name?: string;
    label?: string;
    queue?: string;
    supplier?: string;
    day_status?: string;
    emergency?: boolean;
    stale?: boolean;
    power_on?: boolean | null;
    next_change?: string | null;
    turning_off?: boolean;
    today_intervals?: OutageInterval[];
  };
}

interface HassLike {
  states: Record<string, HassEntity>;
}

interface CardConfig {
  title?: string;
  entities: string[]; // sensor.kahanets_<slug>_outage_hours_today
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}

function kyivMinute(now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  let h = 0;
  let m = 0;
  for (const p of parts) {
    if (p.type === 'hour') h = Number(p.value === '24' ? '0' : p.value);
    if (p.type === 'minute') m = Number(p.value);
  }
  return h * 60 + m;
}

function formatCountdown(iso: string | null | undefined, now: Date): string {
  if (!iso) return '—';
  const target = Date.parse(iso);
  if (!Number.isFinite(target) || target <= now.getTime()) return '—';
  const mins = Math.max(1, Math.ceil((target - now.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

class KahanetsCard extends HTMLElement {
  private _config: CardConfig = { entities: [] };
  private _hass: HassLike | null = null;
  private _timer: number | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config: CardConfig): void {
    if (!config || !Array.isArray(config.entities) || config.entities.length === 0) {
      throw new Error('kahanets-card requires a non-empty entities array');
    }
    this._config = {
      title: config.title ?? 'Каганець',
      entities: config.entities.slice(0, 6),
    };
    this.render();
  }

  set hass(value: HassLike) {
    this._hass = value;
    this.render();
  }

  connectedCallback(): void {
    this._timer = window.setInterval(() => this.render(), 30000);
  }

  disconnectedCallback(): void {
    if (this._timer !== null) {
      window.clearInterval(this._timer);
      this._timer = null;
    }
  }

  getCardSize(): number {
    return Math.max(2, this._config.entities.length + 1);
  }

  private render(): void {
    if (!this.shadowRoot) return;
    const now = new Date();
    const minute = kyivMinute(now);
    const pct = ((minute / 1440) * 100).toFixed(3);
    const states = this._hass?.states ?? {};

    const rows = this._config.entities
      .map((entityId) => {
        const entity = states[entityId];
        const a = entity?.attributes ?? {};
        const name = a.display_name || a.label || a.queue || entityId;
        const emergency = Boolean(a.emergency);
        const stale = Boolean(a.stale);
        const unknown = a.day_status === 'unknown' || a.power_on === null || a.power_on === undefined;
        const powerOn = a.power_on === true;
        const color = emergency || stale ? '#ff6b5e' : unknown ? '#a7a9b8' : powerOn ? '#ffb938' : '#5c64aa';
        const statusText = emergency
          ? 'Екстрені вимкнення'
          : stale
            ? 'Дані застаріли'
            : unknown
              ? 'Невідомо'
              : powerOn
                ? 'Світло є'
                : 'Світла немає';
        const countdown = emergency ? '!' : formatCountdown(a.next_change, now);
        const intervals = Array.isArray(a.today_intervals) ? a.today_intervals : [];
        const strip =
          unknown || emergency
            ? '<div class="strip unknown"></div>'
            : `<div class="strip">
                ${intervals
                  .map((o) => {
                    const left = ((o.start / 1440) * 100).toFixed(3);
                    const width = (((o.end - o.start) / 1440) * 100).toFixed(3);
                    return `<div class="seg ${o.possible ? 'possible' : 'off'}" style="left:${left}%;width:${width}%"></div>`;
                  })
                  .join('')}
                <div class="elapsed" style="width:${pct}%"></div>
                <div class="now" style="left:${pct}%"></div>
              </div>`;

        return `<div class="row ${emergency ? 'emergency' : ''}">
          <div class="row-top">
            <div>
              <span class="dot" style="background:${color}"></span>
              <span class="name">${escapeHtml(name)}</span>
              <span class="state" style="color:${color}">${escapeHtml(statusText)}</span>
            </div>
            <div class="countdown" style="color:${color}">${escapeHtml(countdown)}</div>
          </div>
          ${strip}
        </div>`;
      })
      .join('');

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card, .card {
          background: var(--ha-card-background, #1a1d2b);
          color: var(--primary-text-color, #f4eee3);
          border-radius: var(--ha-card-border-radius, 16px);
          border: 1px solid var(--divider-color, #30354b);
          padding: 14px;
          font-family: var(--primary-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
        }
        .header { font-weight: 700; font-size: 16px; margin-bottom: 10px; display: flex; align-items: center; gap: 6px; }
        .rows { display: flex; flex-direction: column; gap: 10px; }
        .row { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 10px; }
        .row.emergency { border-color: #ff6b5e; }
        .row-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; gap: 8px; }
        .dot { display: inline-block; width: 8px; height: 8px; border-radius: 999px; margin-right: 6px; }
        .name { font-weight: 600; font-size: 14px; margin-right: 8px; }
        .state { font-size: 12px; font-weight: 600; }
        .countdown { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .strip { position: relative; height: 14px; border-radius: 4px; overflow: hidden; background: #ffb938; }
        .strip.unknown { background: #2c3144; border: 1px dashed #a7a9b8; }
        .seg { position: absolute; top: 0; bottom: 0; }
        .seg.off { background: #5c64aa; }
        .seg.possible { background: repeating-linear-gradient(-45deg, #8c93d6, #8c93d6 3px, #242839 3px, #242839 6px); }
        .elapsed { position: absolute; top: 0; bottom: 0; left: 0; background: rgba(0,0,0,0.35); }
        .now { position: absolute; top: 0; bottom: 0; width: 2px; background: #ffe4a8; }
        .ticks { display: flex; justify-content: space-between; font-size: 10px; color: #a7a9b8; margin-top: 6px; font-variant-numeric: tabular-nums; }
      </style>
      <div class="card">
        <div class="header">🔥 ${escapeHtml(this._config.title ?? 'Каганець')}</div>
        <div class="rows">${rows}</div>
        <div class="ticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      </div>
    `;
  }
}

if (!customElements.get('kahanets-card')) {
  customElements.define('kahanets-card', KahanetsCard);
}

(window as unknown as { customCards?: unknown[] }).customCards =
  (window as unknown as { customCards?: unknown[] }).customCards || [];
(window as unknown as { customCards: unknown[] }).customCards.push({
  type: 'kahanets-card',
  name: 'Kahanets Power Schedule Card',
  description: '24-hour segmented power outage schedule strips for 1–6 queues.',
});
