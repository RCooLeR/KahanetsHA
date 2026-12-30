// Kahanets Lovelace Card (`custom:kahanets-card`) + Visual Editor (`kahanets-card-editor`).
// Reads only Home Assistant entity states (zero external network calls).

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
    kahanets_role?: string;
    display_name?: string;
    label?: string;
    queue?: string;
    supplier?: string;
    provider_name?: string;
    region_name?: string;
    day_status?: string;
    tomorrow_day_status?: string;
    tomorrow_outage_hours?: number | null;
    emergency?: boolean;
    emergency_text?: string | null;
    possible_outage?: boolean;
    stale?: boolean;
    power_on?: boolean | null;
    next_change?: string | null;
    turning_off?: boolean;
    today_intervals?: OutageInterval[];
    tomorrow_intervals?: OutageInterval[];
    updated_at?: string | null;
  };
}

interface HassLike {
  language?: string;
  themes?: { darkMode?: boolean };
  states: Record<string, HassEntity>;
}

interface CardConfig {
  type?: string;
  title?: string;
  entities?: string[];
  scheme?: string;
  appearance?: 'auto' | 'dark' | 'black' | 'light';
  high_contrast?: boolean;
  language?: 'auto' | 'uk' | 'en';
  show_tomorrow?: boolean;
}

const MAX_QUEUES = 6;
const SENSOR_ID = /^sensor\.[a-z0-9_]+$/;

/** New integrations expose the role even when unavailable. Older v0.2.2
 * sensors expose the complete schedule attribute contract, independently of
 * HA's object ID, locale, registry renames or collision suffixes. A name
 * alone is intentionally not enough to identify a schedule sensor. */
function discoverQueueEntities(hass?: HassLike | null): string[] {
  return Object.entries(hass?.states ?? {}).filter(([id, entity]) => {
    if (!SENSOR_ID.test(id)) return false;
    const a = entity?.attributes;
    if (!a || typeof a.supplier !== 'string' || !a.supplier ||
        typeof a.queue !== 'string' || !a.queue) return false;
    if (a.kahanets_role !== undefined) return a.kahanets_role === 'outage_hours_today';
    return Array.isArray(a.today_intervals) && Array.isArray(a.tomorrow_intervals) &&
      typeof a.day_status === 'string' && typeof a.tomorrow_day_status === 'string' &&
      Object.prototype.hasOwnProperty.call(a, 'power_on');
  }).map(([id]) => id);
}

function configuredEntities(entities: CardConfig['entities']): string[] {
  return Array.isArray(entities)
    ? [...new Set(entities.filter((id): id is string => typeof id === 'string' && id.length > 0))].slice(0, MAX_QUEUES)
    : [];
}

function queueLabel(entityId: string, hass?: HassLike | null): string {
  const a = hass?.states[entityId]?.attributes;
  return [a?.display_name, a?.label, a?.queue].find((v): v is string => typeof v === "string" && v.trim().length > 0) || entityId;
}

interface PowerScheme {
  id: string;
  titleUk: string;
  titleEn: string;
  onHex: number;
  offHex: number;
  possibleHex: number;
  accentHex: number;
}

const POWER_SCHEMES: readonly PowerScheme[] = [
  { id: 'polumia', titleUk: 'Полум’я', titleEn: 'Flame', onHex: 0xffb938, offHex: 0x5c64aa, possibleHex: 0x8c93d6, accentHex: 0xe07a4f },
  { id: 'svitlofor', titleUk: 'Світлофор', titleEn: 'Traffic light', onHex: 0x3ddc84, offHex: 0xff5c5c, possibleHex: 0xff9e9e, accentHex: 0x3ddc84 },
  { id: 'sonyashnyk', titleUk: 'Соняшник', titleEn: 'Sunflower', onHex: 0xffd23f, offHex: 0x3f6fd1, possibleHex: 0x8fb0ec, accentHex: 0x8fb0ec },
  { id: 'hlyna', titleUk: 'Глина', titleEn: 'Clay', onHex: 0xf8bd5e, offHex: 0xa25538, possibleHex: 0xc98a6b, accentHex: 0xe2c08d },
  { id: 'khvoya', titleUk: 'Хвоя', titleEn: 'Pine', onHex: 0xffbf47, offHex: 0x3f7a68, possibleHex: 0x87b9a8, accentHex: 0xd98a5f },
  { id: 'vuhillya', titleUk: 'Вугілля', titleEn: 'Charcoal', onHex: 0xf4ead6, offHex: 0x6b6b74, possibleHex: 0x9a9aa3, accentHex: 0xffb938 },
  { id: 'okabe', titleUk: 'Для дальтонізму (Okabe-Ito)', titleEn: 'Colorblind-safe (Okabe-Ito)', onHex: 0xf0e442, offHex: 0x0677b7, possibleHex: 0x56b4e9, accentHex: 0xe69f00 },
  { id: 'lavanda', titleUk: 'Лаванда', titleEn: 'Lavender', onHex: 0xffd6a5, offHex: 0x7b5cc4, possibleHex: 0xb9a6e8, accentHex: 0xf2a7c3 },
  { id: 'lid', titleUk: 'Лід', titleEn: 'Ice', onHex: 0xdff3ff, offHex: 0x3577bd, possibleHex: 0x7fb3e6, accentHex: 0x7dd3fc },
  { id: 'neon', titleUk: 'Неон', titleEn: 'Neon', onHex: 0xb6ff3b, offHex: 0xa020f0, possibleHex: 0xd39bff, accentHex: 0x00e5ff },
];

function escapeHtml(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}

function hexStr(hex: number): string {
  return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
}

function hexAlpha(hex: number, alpha: number): string {
  return `rgba(${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}, ${alpha.toFixed(3)})`;
}

function relLuminance(hex: number): number {
  const lin = (c: number) => {
    const s = (c & 255) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(hex >> 16) + 0.7152 * lin(hex >> 8) + 0.0722 * lin(hex);
}

function contrastRatio(a: number, b: number): number {
  const l1 = relLuminance(a);
  const l2 = relLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function mixHex(a: number, b: number, f: number): number {
  const inv = 1 - f;
  const r = Math.round(((a >> 16) & 255) * inv + ((b >> 16) & 255) * f);
  const g = Math.round(((a >> 8) & 255) * inv + ((b >> 8) & 255) * f);
  const bl = Math.round((a & 255) * inv + (b & 255) * f);
  return (r << 16) | (g << 8) | bl;
}

function accessibleText(pref: number, bg: number, dark: boolean, hc: boolean): number {
  const target = hc ? 7.0 : 4.8;
  if (contrastRatio(pref, bg) >= target) return pref;
  const end = dark ? 0xffffff : 0x14121a;
  let lo = 0;
  let hi = 1;
  let best = end;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) * 0.5;
    const cand = mixHex(pref, end, mid);
    if (contrastRatio(cand, bg) >= target) {
      best = cand;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

function kyivClock(now = new Date()): { minute: number; clock: string } {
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
  return {
    minute: h * 60 + m,
    clock: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
  };
}

function formatKyivTargetClock(iso: string | null | undefined): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  return kyivClock(new Date(ts)).clock;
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

function formatIntervalsSummary(intervals: OutageInterval[] | undefined, dayStatus: string | undefined, en: boolean): string {
  if (dayStatus === 'unknown') return en ? 'Schedule not published yet' : 'Графік ще не оприлюднено';
  if (!intervals || intervals.length === 0) return en ? 'No outages' : 'Без вимкнень';
  return intervals.map((o) => (o.possible ? `${o.from}–${o.to} (${en ? 'poss.' : 'можл.'})` : `${o.from}–${o.to}`)).join(', ');
}

function brandLampSvg(size: number, onColor: string, accentColor: string, dark: boolean): string {
  const stroke = !dark ? 'stroke="#8a4b00" stroke-opacity="0.45" stroke-width="2.2"' : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <path fill="${onColor}" ${stroke} d="M32 4C39 14 46 21 46 28.5C46 36.2 39.7 41 32 41C24.3 41 18 36.2 18 28.5C18 21 25 14 32 4Z"/>
    <path fill="#FFE4A8" d="M32 19C35.3 24 38 26.6 38 30.2C38 33.6 35.3 36 32 36C28.7 36 26 33.6 26 30.2C26 26.6 28.7 24 32 19Z"/>
    <path fill="${accentColor}" d="M6 44H58C58 53.5 46.4 60 32 60C17.6 60 6 53.5 6 44Z"/>
  </svg>`;
}

function stateLampSvg(powerOn: boolean | null, possible: boolean, emergency: boolean, color: string): string {
  const flame = 'M32 4C39 14 46 21 46 28.5C46 36.2 39.7 41 32 41C24.3 41 18 36.2 18 28.5C18 21 25 14 32 4Z';
  const bowl = 'M6 44H58C58 53.5 46.4 60 32 60C17.6 60 6 53.5 6 44Z';
  if (emergency) {
    return `<svg class="state-ico" width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
      <path fill="none" stroke="${color}" stroke-width="5" d="${flame}"/>
      <path fill="none" stroke="${color}" stroke-width="5" d="${bowl}"/>
      <rect x="29.5" y="15" width="5" height="13" fill="${color}" rx="1"/>
      <circle cx="32" cy="34" r="3" fill="${color}"/>
    </svg>`;
  }
  if (powerOn === true) {
    return `<svg class="state-ico" width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
      <path fill="${color}" d="${flame}"/>
      <path fill="${color}" d="${bowl}"/>
    </svg>`;
  }
  const dash = possible ? 'stroke-dasharray="6 4"' : '';
  return `<svg class="state-ico" width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
    <path fill="none" stroke="${color}" stroke-width="5" ${dash} d="${flame}"/>
    <path fill="none" stroke="${color}" stroke-width="5" d="${bowl}"/>
  </svg>`;
}

class KahanetsCard extends HTMLElement {
  private _config: CardConfig = { entities: [] };
  private _hass: HassLike | null = null;
  private _timer: number | null = null;
  private _expanded = new Set<string>();

  static getConfigElement(): HTMLElement {
    return document.createElement('kahanets-card-editor');
  }

  static getStubConfig(hass?: HassLike): CardConfig {
    const discovered = discoverQueueEntities(hass).slice(0, MAX_QUEUES);
    return {
      title: 'Каганець',
      entities: discovered,
      scheme: 'polumia',
      appearance: 'auto',
      high_contrast: false,
      show_tomorrow: true,
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config: CardConfig): void {
    if (!config || typeof config !== 'object') {
      throw new Error('Invalid kahanets-card configuration');
    }
    this._config = {
      title: config.title ?? 'Каганець',
      entities: configuredEntities(config.entities),
      scheme: config.scheme ?? 'polumia',
      appearance: config.appearance ?? 'auto',
      high_contrast: Boolean(config.high_contrast),
      language: config.language ?? 'auto',
      show_tomorrow: config.show_tomorrow !== false,
    };
    this.render();
  }

  set hass(value: HassLike) {
    this._hass = value;
    this.render();
  }

  connectedCallback(): void {
    this._timer = window.setInterval(() => this.render(), 30_000);
  }

  disconnectedCallback(): void {
    if (this._timer !== null) {
      window.clearInterval(this._timer);
      this._timer = null;
    }
  }

  getCardSize(): number {
    const count = this.resolvedEntities().length || 1;
    return Math.max(2, count * 2);
  }

  private resolvedEntities(): string[] {
    const explicit = configuredEntities(this._config.entities);
    return explicit.length > 0 ? explicit : discoverQueueEntities(this._hass).slice(0, MAX_QUEUES);
  }

  private isEnglish(): boolean {
    if (this._config.language === 'en') return true;
    if (this._config.language === 'uk') return false;
    return (this._hass?.language ?? 'uk').toLowerCase().startsWith('en');
  }

  private renderStrip(intervals: OutageInterval[], status: string, showNow: boolean, pct: string, en: boolean): string {
    if (status === 'emergency') {
      return `<div class="strip emergency" role="img" aria-label="${en ? 'Emergency outages' : 'Екстрені вимкнення'}">${en ? 'Planned schedule may not apply' : 'Плановий графік може не діяти'}</div>`;
    }
    if (status === 'unknown') {
      return `<div class="strip unknown" role="img" aria-label="${en ? 'Schedule unknown' : 'Графік невідомий'}">${en ? 'Not published yet' : 'Графік ще не оприлюднено'}</div>`;
    }
    let ticks = '';
    for (let h = 1; h < 24; h++) {
      ticks += `<div class="hr-tick" style="left:${((h / 24) * 100).toFixed(3)}%"></div>`;
    }
    const segs = intervals
      .map((o) => {
        const left = ((o.start / 1440) * 100).toFixed(3);
        const width = Math.max(0.5, ((o.end - o.start) / 1440) * 100).toFixed(3);
        return `<div class="seg ${o.possible ? 'possible' : 'off'}" style="left:${left}%;width:${width}%"></div>`;
      })
      .join('');
    return `<div class="strip" role="img" aria-label="${escapeHtml(formatIntervalsSummary(intervals, status, en))}">
      ${segs}
      ${showNow ? `<div class="elapsed" style="width:${pct}%"></div>` : ''}
      ${ticks}
      ${showNow ? `<div class="now-halo" style="left:${pct}%"></div><div class="now-pin" style="left:${pct}%"></div>` : ''}
    </div>`;
  }

  private render(): void {
    if (!this.shadowRoot) return;
    const en = this.isEnglish();
    const now = new Date();
    const kyiv = kyivClock(now);
    const pct = ((kyiv.minute / 1440) * 100).toFixed(3);
    const states = this._hass?.states ?? {};
    const entities = this.resolvedEntities();

    const prefersDark =
      this._hass?.themes?.darkMode ??
      (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    const app = this._config.appearance ?? 'auto';
    const dark = app === 'auto' ? Boolean(prefersDark) : app !== 'light';
    const black = app === 'black';
    const hc =
      Boolean(this._config.high_contrast) ||
      (typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-contrast: more)').matches));

    const scheme = POWER_SCHEMES.find((s) => s.id === this._config.scheme) ?? POWER_SCHEMES[0]!;
    const surfaceHex = black ? 0x101012 : dark ? 0x1a1d2b : 0xffffff;
    const raisedHex = black ? 0x1a1a1e : dark ? 0x242839 : 0xf4efe5;
    const lineHex = hc ? (dark ? 0x676f8e : 0x766c5d) : black ? 0x2f3138 : dark ? 0x30354b : 0xd9cebc;
    const inkHex = hc ? (dark ? 0xffffff : 0x0d0c12) : dark ? 0xf4eee3 : 0x1b1a22;
    const mutedHex = hc ? (dark ? 0xd2d4e0 : 0x3b3742) : dark ? 0xa7a9b8 : 0x56525e;
    const alertHex = hc ? (dark ? 0xff8a7d : 0x9e1c0b) : dark ? 0xff776b : 0xb82914;
    const unknownHex = black ? 0x2a2a2e : dark ? 0x3a3e50 : 0xdad5cc;
    const nowHex = dark ? 0xffe4a8 : 0x1b1202;

    const onPreferred = dark ? scheme.onHex : scheme.id === 'polumia' ? 0x8a4b00 : scheme.onHex;
    const onTextHex = accessibleText(onPreferred, surfaceHex, dark, hc);
    const offTextHex = accessibleText(scheme.offHex, surfaceHex, dark, hc);
    const possTextHex = accessibleText(scheme.possibleHex, surfaceHex, dark, hc);
    const pillAlpha = dark ? (hc ? 0.28 : 0.18) : hc ? 0.22 : 0.14;

    const rowsHtml =
      entities.length === 0
        ? `<div class="empty">${en ? 'No Kahanets schedule sensors found. Configure and enable queues in Settings → Devices & Services → Kahanets, or select their outage-hours sensors in the card editor.' : 'Сенсори графіка Каганця не знайдено. Налаштуйте й увімкніть черги в Налаштування → Пристрої та служби → Kahanets або виберіть сенсори годин без світла в редакторі картки.'}</div>`
        : entities
            .map((entityId) => {
              const entity = states[entityId];
              const a = entity?.attributes ?? {};
              const name = queueLabel(entityId, this._hass);
              const unavailable = !entity || entity.state === 'unavailable';
              const emergency = !unavailable && Boolean(a.emergency);
              const stale = !unavailable && Boolean(a.stale);
              const unknown = unavailable || entity?.state === 'unknown' || a.day_status === 'unknown' || a.power_on === null || a.power_on === undefined;
              const powerOn = a.power_on === true;
              const possible = !unavailable && Boolean(a.possible_outage);

              let colorHex = mutedHex;
              let pillBg = hexStr(raisedHex);
              if (emergency || stale) {
                colorHex = alertHex;
                pillBg = hexAlpha(alertHex, pillAlpha);
              } else if (!unknown) {
                if (powerOn) {
                  colorHex = onTextHex;
                  pillBg = hexAlpha(scheme.onHex, pillAlpha);
                } else if (possible) {
                  colorHex = possTextHex;
                  pillBg = hexAlpha(scheme.possibleHex, pillAlpha);
                } else {
                  colorHex = offTextHex;
                  pillBg = hexAlpha(scheme.offHex, pillAlpha);
                }
              }
              const color = hexStr(colorHex);

              const statusText = unavailable
                ? en ? 'Entity unavailable' : 'Сутність недоступна'
                : emergency
                ? en ? 'Emergency outages' : 'Екстрені вимкнення'
                : stale
                  ? en ? 'Stale data' : 'Дані застаріли'
                  : unknown
                    ? en ? 'Unknown' : 'Невідомо'
                    : powerOn
                      ? en ? 'Power on' : 'Світло є'
                      : possible
                        ? en ? 'Possible outage' : 'Можливе вимкнення'
                        : en ? 'No power' : 'Світла немає';

              const countdown = emergency ? '!' : unavailable ? '-' : formatCountdown(a.next_change, now);
              const targetClock = unavailable ? "" : formatKyivTargetClock(a.next_change);
              const arrow = a.turning_off ? '↓' : '↑';
              const countdownLine = emergency
                ? `<div class="countdown" style="color:${color}">!</div>`
                : countdown !== '—'
                  ? `<div class="countdown" style="color:${color}">${arrow} ${escapeHtml(targetClock)}</div>
                     <div class="countdown-sub">${en ? 'in' : 'через'} ${escapeHtml(countdown)}</div>`
                  : `<div class="countdown" style="color:${color}">${powerOn && !unknown ? '✓' : '—'}</div>`;

              const todayIntervals = !unavailable && Array.isArray(a.today_intervals) ? a.today_intervals : [];
              const tomorrowIntervals = !unavailable && Array.isArray(a.tomorrow_intervals) ? a.tomorrow_intervals : [];
              const tomorrowStatus = unavailable ? 'unknown' : a.tomorrow_day_status ?? (tomorrowIntervals.length > 0 ? 'planned' : 'unknown');
              const dayStatus = emergency ? 'emergency' : unknown ? 'unknown' : a.day_status ?? 'planned';
              const isExpanded = this._expanded.has(entityId);
              const hoursBadge =
                entity && entity.state !== 'unknown' && entity.state !== 'unavailable' && !Number.isNaN(Number(entity.state))
                  ? `${entity.state} ${en ? 'h' : 'год'}`
                  : '';

              const detailsHtml = isExpanded
                ? `<div class="details">
                    <div class="detail-line">
                      <span class="detail-lbl">${en ? 'Today' : 'Сьогодні'}:</span>
                      <span>${escapeHtml(formatIntervalsSummary(todayIntervals, dayStatus, en))}</span>
                    </div>
                    ${
                      this._config.show_tomorrow !== false
                        ? `<div class="detail-line">
                            <span class="detail-lbl">${en ? 'Tomorrow' : 'Завтра'}:</span>
                            <span>${escapeHtml(formatIntervalsSummary(tomorrowIntervals, tomorrowStatus, en))}</span>
                          </div>
                          ${
                            tomorrowStatus !== 'unknown'
                              ? `<div class="tomorrow-strip">
                                  ${this.renderStrip(tomorrowIntervals, tomorrowStatus, false, pct, en)}
                                </div>`
                              : ''
                          }`
                        : ''
                    }
                    ${a.provider_name ? `<div class="detail-provider">${escapeHtml(a.provider_name)}</div>` : ''}
                  </div>`
                : '';

              return `<div class="row ${emergency ? 'emergency' : ''}" part="row">
                <button type="button" class="row-toggle" data-entity="${escapeHtml(entityId)}" aria-expanded="${isExpanded}">
                  <div class="row-top">
                    <div class="row-id">
                      ${stateLampSvg(unknown ? null : powerOn, possible, emergency, color)}
                      <div class="row-titles">
                        <div class="name-line">
                          <span class="name">${escapeHtml(name)}</span>
                          ${hoursBadge ? `<span class="hrs-badge">${escapeHtml(hoursBadge)}</span>` : ''}
                        </div>
                        <span class="state-pill" style="color:${color};background:${pillBg};border-color:${hexAlpha(colorHex, 0.45)}">${escapeHtml(statusText)}</span>
                      </div>
                    </div>
                    <div class="countdown-box">${countdownLine}</div>
                  </div>
                  ${this.renderStrip(todayIntervals, dayStatus, true, pct, en)}
                  <div class="row-foot">
                    <span class="summary">${escapeHtml(formatIntervalsSummary(todayIntervals, dayStatus, en))}</span>
                    <span class="chev" aria-hidden="true">${isExpanded ? '▴' : '▾'}</span>
                  </div>
                </button>
                ${detailsHtml}
              </div>`;
            })
            .join('');

    this.shadowRoot.innerHTML = `
      <style>
        @layer base, theme;
        @layer base {
          :host {
            display: block;
            container-type: inline-size;
            color-scheme: ${dark ? 'dark' : 'light'};
            --_surface: ${app === 'auto' ? `var(--ha-card-background, var(--card-background-color, ${hexStr(surfaceHex)}))` : hexStr(surfaceHex)};
            --_raised: ${hexStr(raisedHex)};
            --_line: ${hexStr(lineHex)};
            --_ink: ${hexStr(inkHex)};
            --_muted: ${hexStr(mutedHex)};
            --_on: ${hexStr(scheme.onHex)};
            --_off: ${hexStr(scheme.offHex)};
            --_possible: ${hexStr(scheme.possibleHex)};
            --_alert: ${hexStr(alertHex)};
            --_now: ${hexStr(nowHex)};
            --_unknown: ${hexStr(unknownHex)};
            --_bw: ${hc ? '1.5px' : '1px'};
          }
          * { box-sizing: border-box; }
          ha-card {
            display: block;
            background: var(--_surface);
            color: var(--_ink);
            border-radius: var(--ha-card-border-radius, 16px);
            border: var(--_bw) solid var(--_line);
            padding: 14px;
            font-family: var(--primary-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
          }
          .header {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 10px;
          }
          .title { font-weight: 700; font-size: 16px; margin: 0; flex: 1; }
          .clock {
            font-size: 11.5px;
            font-weight: 700;
            font-variant-numeric: tabular-nums;
            color: var(--_muted);
            background: var(--_raised);
            border: var(--_bw) solid var(--_line);
            border-radius: 999px;
            padding: 2px 8px;
          }
          .rows { display: flex; flex-direction: column; gap: 10px; }
          .row {
            background: var(--_raised);
            border: var(--_bw) solid var(--_line);
            border-radius: 12px;
            overflow: hidden;
          }
          .row.emergency { border-color: var(--_alert); }
          .row-toggle {
            width: 100%;
            display: flex;
            flex-direction: column;
            gap: 7px;
            padding: 10px;
            border: 0;
            background: transparent;
            color: inherit;
            font: inherit;
            text-align: left;
            cursor: pointer;
          }
          .row-toggle:focus-visible { outline: 2px solid var(--_on); outline-offset: -2px; border-radius: 12px; }
          .row-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
          .row-id { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
          .state-ico { flex-shrink: 0; margin-top: 2px; }
          .row-titles { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
          .name-line { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
          .name { font-weight: 700; font-size: 14px; }
          .hrs-badge {
            font-size: 10.5px; font-weight: 700; font-variant-numeric: tabular-nums;
            color: var(--_muted); border: var(--_bw) solid var(--_line);
            border-radius: 999px; padding: 0 6px;
          }
          .state-pill {
            display: inline-block; width: fit-content;
            font-size: 11px; font-weight: 700;
            border-radius: 999px; border: 1px solid transparent; padding: 1px 7px;
          }
          .countdown-box { text-align: right; flex-shrink: 0; font-variant-numeric: tabular-nums; }
          .countdown { font-size: 16px; font-weight: 800; line-height: 1.15; }
          .countdown-sub { font-size: 11px; color: var(--_muted); }
          .strip { position: relative; height: 14px; border-radius: 5px; overflow: hidden; background: var(--_on); }
          .strip.unknown {
            background: var(--_unknown); border: var(--_bw) dashed var(--_muted);
            display: flex; align-items: center; justify-content: center;
            font-size: 10.5px; color: var(--_muted); height: 22px;
          }
          .strip.emergency {
            background: var(--_unknown); border: var(--_bw) dashed var(--_alert);
            display: flex; align-items: center; justify-content: center;
            font-size: 10.5px; font-weight: 700; color: var(--_alert); height: 22px;
          }
          .seg { position: absolute; top: 0; bottom: 0; }
          .seg.off { background: var(--_off); }
          .seg.possible {
            background: repeating-linear-gradient(-45deg, var(--_possible), var(--_possible) 3px, var(--_raised) 3px, var(--_raised) 6px);
          }
          .elapsed { position: absolute; top: 0; bottom: 0; left: 0; background: var(--_surface); opacity: 0.42; }
          .hr-tick { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--_surface); opacity: 0.78; }
          .now-halo { position: absolute; top: 0; bottom: 0; width: 4px; transform: translateX(-2px); background: var(--_surface); opacity: 0.9; }
          .now-pin { position: absolute; top: 0; bottom: 0; width: 2px; transform: translateX(-1px); background: var(--_now); }
          .row-foot { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--_muted); }
          .summary { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .chev { font-size: 12px; }
          .details {
            border-top: var(--_bw) solid var(--_line);
            padding: 8px 10px 10px;
            display: flex; flex-direction: column; gap: 5px;
            font-size: 11.5px;
          }
          .detail-line { display: flex; gap: 6px; flex-wrap: wrap; }
          .detail-lbl { font-weight: 700; color: var(--_muted); }
          .detail-provider { font-size: 10.5px; color: var(--_muted); }
          .tomorrow-strip { margin-top: 2px; }
          .ticks {
            display: flex; justify-content: space-between;
            font-size: 10px; color: var(--_muted);
            margin-top: 7px; font-variant-numeric: tabular-nums;
          }
          .empty { font-size: 12.5px; color: var(--_muted); padding: 8px 2px; }
          @container (max-width: 310px) {
            .row-top { flex-direction: column; }
            .countdown-box { text-align: left; }
          }
          @media (forced-colors: active) {
            ha-card, .row { border: 2px solid CanvasText; }
            .strip { border: 1px solid CanvasText; }
          }
        }
      </style>
      <ha-card part="card">
        <div class="header">
          ${brandLampSvg(22, hexStr(scheme.onHex), hexStr(scheme.accentHex), dark)}
          <h2 class="title">${escapeHtml(this._config.title ?? 'Каганець')}</h2>
          <span class="clock" aria-label="${en ? 'Kyiv time' : 'Київський час'}">${en ? 'Kyiv' : 'Київ'} ${kyiv.clock}</span>
        </div>
        <div class="rows">${rowsHtml}</div>
        <div class="ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      </ha-card>
    `;

    this.shadowRoot.querySelectorAll<HTMLButtonElement>('.row-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.entity;
        if (!id) return;
        if (this._expanded.has(id)) this._expanded.delete(id);
        else this._expanded.add(id);
        this.render();
      });
    });
  }
}

class KahanetsCardEditor extends HTMLElement {
  private _config: CardConfig = {};
  private _hass: HassLike | null = null;
  private _manualEntityId = '';
  private _queueSignature = '';

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config: CardConfig): void {
    this._config = { ...config };
    this._queueSignature = this.queueSignature();
    this.render();
  }

  set hass(value: HassLike) {
    this._hass = value;
    // HA supplies hass on every state change. Avoid replacing form controls
    // while the user is typing unless queue identities/availability changed.
    const signature = this.queueSignature();
    if (signature !== this._queueSignature) {
      this._queueSignature = signature;
      this.render();
    }
  }

  private queueSignature(): string {
    const states = this._hass?.states ?? {};
    const ids = [...new Set([...discoverQueueEntities(this._hass), ...configuredEntities(this._config.entities)])];
    return JSON.stringify([ids.map((id) => [id, queueLabel(id, this._hass), !states[id] ? 'missing' : states[id].state === 'unavailable' ? 'unavailable' : 'available']),
      Object.keys(states).filter((id) => SENSOR_ID.test(id))]);
  }

  private emit(patch: Partial<CardConfig>): void {
    this._config = { ...this._config, ...patch };
    this._queueSignature = this.queueSignature();
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      }),
    );
    this.render();
  }

  private render(): void {
    if (!this.shadowRoot) return;
    const states = this._hass?.states ?? {};
    const available = discoverQueueEntities(this._hass);
    const selected = new Set(configuredEntities(this._config.entities));
    // Include explicitly selected sensors even when missing/unavailable.
    // Do not discard them when a user edits another card setting.
    const choices = [...new Set([...available, ...selected])];
    const limit = selected.size >= MAX_QUEUES;

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; font-family: var(--primary-font-family, sans-serif); }
        .grid { display: flex; flex-direction: column; gap: 10px; padding: 6px 0; }
        label { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; font-weight: 600; }
        input, select { font: inherit; color: inherit; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--divider-color, #444); background: transparent; }
        .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-direction: row; }
        .checks { display: flex; flex-direction: column; gap: 8px; min-width: 0; border: 1px solid var(--divider-color, #444); border-radius: 6px; padding: 8px; }
        .queue-name { overflow-wrap: anywhere; }
        .queue-id, .queue-hint { font-weight: normal; font-size: 12px; overflow-wrap: anywhere; }
        .queue-id { display: block; }
        .queue-action { display: flex; align-items: center; gap: 8px; }
        .queue-action input { flex: 1; min-width: 0; }
        button { font: inherit; color: inherit; border: 1px solid var(--divider-color, #444); border-radius: 6px; padding: 6px 8px; background: transparent; cursor: pointer; }
        button:disabled { opacity: .5; cursor: default; }
      </style>
      <div class="grid">
        <label>Назва картки / Title
          <input id="ed-title" value="${escapeHtml(this._config.title ?? 'Каганець')}" />
        </label>
        <label>Колірна схема / Color scheme
          <select id="ed-scheme">
            ${POWER_SCHEMES.map(
              (s) => `<option value="${s.id}" ${(this._config.scheme ?? 'polumia') === s.id ? 'selected' : ''}>${escapeHtml(s.titleUk)} (${escapeHtml(s.titleEn)})</option>`,
            ).join('')}
          </select>
        </label>
        <label>Тема / Appearance
          <select id="ed-appearance">
            ${(['auto', 'dark', 'black', 'light'] as const)
              .map((m) => `<option value="${m}" ${(this._config.appearance ?? 'auto') === m ? 'selected' : ''}>${m}</option>`)
              .join('')}
          </select>
        </label>
        <label>Мова / Language
          <select id="ed-lang">
            ${(['auto', 'uk', 'en'] as const)
              .map((m) => `<option value="${m}" ${(this._config.language ?? 'auto') === m ? 'selected' : ''}>${m}</option>`)
              .join('')}
          </select>
        </label>
        <label class="row">
          <span>Підвищений контраст (WCAG AAA)</span>
          <input id="ed-hc" type="checkbox" ${this._config.high_contrast ? 'checked' : ''} />
        </label>
        <label class="row">
          <span>Показувати графік на завтра / Show tomorrow</span>
          <input id="ed-tomorrow" type="checkbox" ${this._config.show_tomorrow !== false ? 'checked' : ''} />
        </label>
        <fieldset class="checks" id="ed-queues">
          <legend>Черги / Queues (до / up to 6)</legend>
          <div class="queue-hint" id="ed-queue-mode">${selected.size === 0 ? 'Автовибір усіх налаштованих черг (до 6) / Automatically show configured queues (up to 6).' : 'Вибрані черги / Selected queues: ' + selected.size + '/6'}</div>
          <button id="ed-auto" type="button" ${selected.size === 0 ? 'disabled' : ''}>Автовибір / Auto-discover</button>
          ${available.length === 0 ? '<div class="queue-hint" id="ed-queue-empty" role="status">Сенсори графіка Каганця не знайдено. Перевірте налаштування черг і чи увімкнені сенсори годин без світла. / No Kahanets schedule sensors found. Check configured queues and enable their outage-hours sensors.</div>' : '<div class="queue-hint">Виберіть потрібні черги зі списку. / Select the queues you want to display.</div>'}
          ${choices.map((id) => `<label class="row">
            <span class="queue-name">${escapeHtml(queueLabel(id, this._hass))}
              <span class="queue-id">${escapeHtml(id)}${!states[id] ? ' · Відсутня / Missing' : states[id].state === 'unavailable' ? ' · Недоступна / Unavailable' : ''}</span>
            </span>
            <input class="ed-ent" type="checkbox" data-id="${escapeHtml(id)}" ${selected.has(id) ? 'checked' : limit ? 'disabled' : ''} />
          </label>`).join('')}
          <label for="ed-entity-id">Інший сенсор годин без світла / Other outage-hours sensor</label>
          <div class="queue-action">
              <input id="ed-entity-id" list="ed-sensors" placeholder="sensor.…" value="${escapeHtml(this._manualEntityId)}" ${limit ? 'disabled' : ''}/>
              <button type="button" id="ed-add-entity" ${limit ? 'disabled' : ''}>Додати / Add</button>
          </div>
          <datalist id="ed-sensors">${Object.keys(states).filter((id) => SENSOR_ID.test(id)).map((id) => `<option value="${escapeHtml(id)}"></option>`).join('')}</datalist>
          <div class="queue-hint" id="ed-entity-error" role="status"></div>
        </fieldset>
      </div>
    `;

    this.shadowRoot.querySelector<HTMLInputElement>('#ed-title')?.addEventListener('change', (e) => {
      this.emit({ title: (e.target as HTMLInputElement).value });
    });
    this.shadowRoot.querySelector<HTMLSelectElement>('#ed-scheme')?.addEventListener('change', (e) => {
      this.emit({ scheme: (e.target as HTMLSelectElement).value });
    });
    this.shadowRoot.querySelector<HTMLSelectElement>('#ed-appearance')?.addEventListener('change', (e) => {
      this.emit({ appearance: (e.target as HTMLSelectElement).value as CardConfig['appearance'] });
    });
    this.shadowRoot.querySelector<HTMLSelectElement>('#ed-lang')?.addEventListener('change', (e) => {
      this.emit({ language: (e.target as HTMLSelectElement).value as CardConfig['language'] });
    });
    this.shadowRoot.querySelector<HTMLInputElement>('#ed-hc')?.addEventListener('change', (e) => {
      this.emit({ high_contrast: (e.target as HTMLInputElement).checked });
    });
    this.shadowRoot.querySelector<HTMLInputElement>('#ed-tomorrow')?.addEventListener('change', (e) => {
      this.emit({ show_tomorrow: (e.target as HTMLInputElement).checked });
    });
    this.shadowRoot.querySelector<HTMLButtonElement>('#ed-auto')?.addEventListener('click', () => this.emit({ entities: [] }));
    this.shadowRoot.querySelectorAll<HTMLInputElement>('.ed-ent').forEach((box) => {
      box.addEventListener('change', () => {
        const picked = new Set(configuredEntities(this._config.entities));
        const id = box.dataset.id!;
        if (box.checked && picked.size < MAX_QUEUES) picked.add(id);
        if (!box.checked) picked.delete(id);
        this.emit({ entities: [...picked] });
      });
    });
    const manual = this.shadowRoot.querySelector<HTMLInputElement>('#ed-entity-id');
    manual?.addEventListener('input', () => { this._manualEntityId = manual.value; });
    const addEntity = () => {
      const id = manual?.value.trim() ?? '';
      const picked = configuredEntities(this._config.entities);
      const error = this.shadowRoot!.querySelector('#ed-entity-error')!;
      if (!SENSOR_ID.test(id) || !states[id]) {
        error.textContent = 'Виберіть наявну сутність sensor.* / Choose an existing sensor.* entity.';
        return;
      }
      if (picked.includes(id)) {
        error.textContent = 'Вже вибрано / Already selected.';
        return;
      }
      if (picked.length >= MAX_QUEUES) return;
      this._manualEntityId = '';
      this.emit({ entities: [...picked, id] });
    };
    this.shadowRoot.querySelector('#ed-add-entity')?.addEventListener('click', addEntity);
    manual?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); addEntity(); }
    });
  }
}

if (!customElements.get('kahanets-card')) {
  customElements.define('kahanets-card', KahanetsCard);
}
if (!customElements.get('kahanets-card-editor')) {
  customElements.define('kahanets-card-editor', KahanetsCardEditor);
}

const cardWindow = window as unknown as { customCards?: { type: string; name: string; description: string; preview: boolean }[] };
const customCards = cardWindow.customCards ??= [];
if (!customCards.some((card) => card.type === 'kahanets-card')) {
  customCards.push({
    type: 'kahanets-card',
    name: 'Kahanets Power Schedule Card',
    description: '24-hour segmented power outage schedule strips for 1-6 queues with all 10 Kahanets color schemes and Tomorrow view.',
    preview: true,
  });
}
