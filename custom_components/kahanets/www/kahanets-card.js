const e=[{id:`polumia`,titleUk:`Полум’я`,titleEn:`Flame`,onHex:0xffb938,offHex:6055082,possibleHex:9212886,accentHex:0xe07a4f},{id:`svitlofor`,titleUk:`Світлофор`,titleEn:`Traffic light`,onHex:4054148,offHex:0xff5c5c,possibleHex:0xff9e9e,accentHex:4054148},{id:`sonyashnyk`,titleUk:`Соняшник`,titleEn:`Sunflower`,onHex:0xffd23f,offHex:4157393,possibleHex:9416940,accentHex:9416940},{id:`hlyna`,titleUk:`Глина`,titleEn:`Clay`,onHex:0xf8bd5e,offHex:0xa25538,possibleHex:0xc98a6b,accentHex:0xe2c08d},{id:`khvoya`,titleUk:`Хвоя`,titleEn:`Pine`,onHex:0xffbf47,offHex:4160104,possibleHex:8894888,accentHex:0xd98a5f},{id:`vuhillya`,titleUk:`Вугілля`,titleEn:`Charcoal`,onHex:0xf4ead6,offHex:7039860,possibleHex:0x9a9aa3,accentHex:0xffb938},{id:`okabe`,titleUk:`Для дальтонізму (Okabe-Ito)`,titleEn:`Colorblind-safe (Okabe-Ito)`,onHex:0xf0e442,offHex:423863,possibleHex:5682409,accentHex:0xe69f00},{id:`lavanda`,titleUk:`Лаванда`,titleEn:`Lavender`,onHex:0xffd6a5,offHex:8084676,possibleHex:0xb9a6e8,accentHex:0xf2a7c3},{id:`lid`,titleUk:`Лід`,titleEn:`Ice`,onHex:0xdff3ff,offHex:3504061,possibleHex:8369126,accentHex:8246268},{id:`neon`,titleUk:`Неон`,titleEn:`Neon`,onHex:0xb6ff3b,offHex:0xa020f0,possibleHex:0xd39bff,accentHex:58879}];function t(e){return e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e])}function n(e){return`#`+(e&0xffffff).toString(16).padStart(6,`0`)}function r(e,t){return`rgba(${e>>16&255}, ${e>>8&255}, ${e&255}, ${t.toFixed(3)})`}function i(e){let t=e=>{let t=(e&255)/255;return t<=.03928?t/12.92:((t+.055)/1.055)**2.4};return .2126*t(e>>16)+.7152*t(e>>8)+.0722*t(e)}function a(e,t){let n=i(e),r=i(t);return(Math.max(n,r)+.05)/(Math.min(n,r)+.05)}function o(e,t,n){let r=1-n,i=Math.round((e>>16&255)*r+(t>>16&255)*n),a=Math.round((e>>8&255)*r+(t>>8&255)*n),o=Math.round((e&255)*r+(t&255)*n);return i<<16|a<<8|o}function s(e,t,n,r){let i=r?7:4.8;if(a(e,t)>=i)return e;let s=n?0xffffff:1315354,c=0,l=1,u=s;for(let n=0;n<14;n++){let n=(c+l)*.5,r=o(e,s,n);a(r,t)>=i?(u=r,l=n):c=n}return u}function c(e=/* @__PURE__ */ new Date){let t=new Intl.DateTimeFormat(`en-CA`,{timeZone:`Europe/Kyiv`,hour:`2-digit`,minute:`2-digit`,hourCycle:`h23`}).formatToParts(e),n=0,r=0;for(let e of t)e.type===`hour`&&(n=Number(e.value===`24`?`0`:e.value)),e.type===`minute`&&(r=Number(e.value));return{minute:n*60+r,clock:`${String(n).padStart(2,`0`)}:${String(r).padStart(2,`0`)}`}}function l(e){if(!e)return``;let t=Date.parse(e);return Number.isFinite(t)?c(new Date(t)).clock:``}function u(e,t){if(!e)return`—`;let n=Date.parse(e);if(!Number.isFinite(n)||n<=t.getTime())return`—`;let r=Math.max(1,Math.ceil((n-t.getTime())/6e4)),i=Math.floor(r/60),a=r%60;return`${i}:${String(a).padStart(2,`0`)}`}function d(e,t,n){return t===`unknown`?n?`Schedule not published yet`:`Графік ще не оприлюднено`:!e||e.length===0?n?`No outages`:`Без вимкнень`:e.map(e=>e.possible?`${e.from}–${e.to} (${n?`poss.`:`можл.`})`:`${e.from}–${e.to}`).join(`, `)}function f(e,t,n,r){return`<svg width="${e}" height="${e}" viewBox="0 0 64 64" aria-hidden="true">
    <path fill="${t}" ${r?``:`stroke="#8a4b00" stroke-opacity="0.45" stroke-width="2.2"`} d="M32 4C39 14 46 21 46 28.5C46 36.2 39.7 41 32 41C24.3 41 18 36.2 18 28.5C18 21 25 14 32 4Z"/>
    <path fill="#FFE4A8" d="M32 19C35.3 24 38 26.6 38 30.2C38 33.6 35.3 36 32 36C28.7 36 26 33.6 26 30.2C26 26.6 28.7 24 32 19Z"/>
    <path fill="${n}" d="M6 44H58C58 53.5 46.4 60 32 60C17.6 60 6 53.5 6 44Z"/>
  </svg>`}function p(e,t,n,r){let i=`M32 4C39 14 46 21 46 28.5C46 36.2 39.7 41 32 41C24.3 41 18 36.2 18 28.5C18 21 25 14 32 4Z`,a=`M6 44H58C58 53.5 46.4 60 32 60C17.6 60 6 53.5 6 44Z`;return n?`<svg class="state-ico" width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
      <path fill="none" stroke="${r}" stroke-width="5" d="${i}"/>
      <path fill="none" stroke="${r}" stroke-width="5" d="${a}"/>
      <rect x="29.5" y="15" width="5" height="13" fill="${r}" rx="1"/>
      <circle cx="32" cy="34" r="3" fill="${r}"/>
    </svg>`:e===!0?`<svg class="state-ico" width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
      <path fill="${r}" d="${i}"/>
      <path fill="${r}" d="${a}"/>
    </svg>`:`<svg class="state-ico" width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
    <path fill="none" stroke="${r}" stroke-width="5" ${t?`stroke-dasharray="6 4"`:``} d="${i}"/>
    <path fill="none" stroke="${r}" stroke-width="5" d="${a}"/>
  </svg>`}var m=class extends HTMLElement{_config={entities:[]};_hass=null;_timer=null;_expanded=/* @__PURE__ */ new Set;static getConfigElement(){return document.createElement(`kahanets-card-editor`)}static getStubConfig(e){return{title:`Каганець`,entities:Object.keys(e?.states??{}).filter(e=>e.startsWith(`sensor.kahanets_`)&&e.endsWith(`_outage_hours_today`)).slice(0,6),scheme:`polumia`,appearance:`auto`,high_contrast:!1,show_tomorrow:!0}}constructor(){super(),this.attachShadow({mode:`open`})}setConfig(e){if(!e||typeof e!=`object`)throw Error(`Invalid kahanets-card configuration`);this._config={title:e.title??`Каганець`,entities:Array.isArray(e.entities)?e.entities.slice(0,6):[],scheme:e.scheme??`polumia`,appearance:e.appearance??`auto`,high_contrast:!!e.high_contrast,language:e.language??`auto`,show_tomorrow:e.show_tomorrow!==!1},this.render()}set hass(e){this._hass=e,this.render()}connectedCallback(){this._timer=window.setInterval(()=>this.render(),3e4)}disconnectedCallback(){this._timer!==null&&(window.clearInterval(this._timer),this._timer=null)}getCardSize(){let e=this.resolvedEntities().length||1;return Math.max(2,e*2)}resolvedEntities(){if(this._config.entities&&this._config.entities.length>0)return this._config.entities.slice(0,6);let e=this._hass?.states??{};return Object.keys(e).filter(e=>e.startsWith(`sensor.kahanets_`)&&e.endsWith(`_outage_hours_today`)).slice(0,6)}isEnglish(){return this._config.language===`en`||this._config.language!==`uk`&&(this._hass?.language??`uk`).toLowerCase().startsWith(`en`)}renderStrip(e,n,r,i,a){if(n===`emergency`)return`<div class="strip emergency" role="img" aria-label="${a?`Emergency outages`:`Екстрені вимкнення`}">${a?`Planned schedule may not apply`:`Плановий графік може не діяти`}</div>`;if(n===`unknown`)return`<div class="strip unknown" role="img" aria-label="${a?`Schedule unknown`:`Графік невідомий`}">${a?`Not published yet`:`Графік ще не оприлюднено`}</div>`;let o=``;for(let e=1;e<24;e++)o+=`<div class="hr-tick" style="left:${(e/24*100).toFixed(3)}%"></div>`;let s=e.map(e=>{let t=(e.start/1440*100).toFixed(3),n=Math.max(.5,(e.end-e.start)/1440*100).toFixed(3);return`<div class="seg ${e.possible?`possible`:`off`}" style="left:${t}%;width:${n}%"></div>`}).join(``);return`<div class="strip" role="img" aria-label="${t(d(e,n,a))}">
      ${s}
      ${r?`<div class="elapsed" style="width:${i}%"></div>`:``}
      ${o}
      ${r?`<div class="now-halo" style="left:${i}%"></div><div class="now-pin" style="left:${i}%"></div>`:``}
    </div>`}render(){if(!this.shadowRoot)return;let i=this.isEnglish(),a=/* @__PURE__ */ new Date,o=c(a),m=(o.minute/1440*100).toFixed(3),h=this._hass?.states??{},g=this.resolvedEntities(),_=this._hass?.themes?.darkMode??(typeof window<`u`&&window.matchMedia?.(`(prefers-color-scheme: dark)`).matches),v=this._config.appearance??`auto`,y=v===`auto`?!!_:v!==`light`,b=v===`black`,x=!!this._config.high_contrast||typeof window<`u`&&!!window.matchMedia?.(`(prefers-contrast: more)`).matches,S=e.find(e=>e.id===this._config.scheme)??e[0],C=b?1052690:y?1711403:0xffffff,w=b?1710622:y?2369593:0xf4efe5,T=x?y?6778766:7760989:b?3092792:y?3159371:0xd9cebc,E=x?y?0xffffff:855058:y?0xf4eee3:1776162,D=x?y?0xd2d4e0:3880770:y?0xa7a9b8:5657182,O=x?y?0xff8a7d:0x9e1c0b:y?0xff776b:0xb82914,k=b?2763310:y?3817040:0xdad5cc,A=y?0xffe4a8:1774082,j=s(y?S.onHex:S.id===`polumia`?9063168:S.onHex,C,y,x),M=s(S.offHex,C,y,x),N=s(S.possibleHex,C,y,x),P=y?x?.28:.18:x?.22:.14,F=g.length===0?`<div class="empty">${i?`Add Kahanets entities in card settings or configure the Kahanets integration.`:`Додайте сутності Каганця в налаштуваннях картки або підключіть інтеграцію Kahanets.`}</div>`:g.map(e=>{let o=h[e],s=o?.attributes??{},c=s.display_name||s.label||s.queue||e,f=!!s.emergency,g=!!s.stale,_=s.day_status===`unknown`||s.power_on===null||s.power_on===void 0,v=s.power_on===!0,y=!!s.possible_outage,b=D,x=n(w);f||g?(b=O,x=r(O,P)):_||(v?(b=j,x=r(S.onHex,P)):y?(b=N,x=r(S.possibleHex,P)):(b=M,x=r(S.offHex,P)));let C=n(b),T=f?i?`Emergency outages`:`Екстрені вимкнення`:g?i?`Stale data`:`Дані застаріли`:_?i?`Unknown`:`Невідомо`:v?i?`Power on`:`Світло є`:y?i?`Possible outage`:`Можливе вимкнення`:i?`No power`:`Світла немає`,E=f?`!`:u(s.next_change,a),k=l(s.next_change),A=s.turning_off?`↓`:`↑`,F=f?`<div class="countdown" style="color:${C}">!</div>`:E===`—`?`<div class="countdown" style="color:${C}">${v&&!_?`✓`:`—`}</div>`:`<div class="countdown" style="color:${C}">${A} ${t(k)}</div>
                     <div class="countdown-sub">${i?`in`:`через`} ${t(E)}</div>`,I=Array.isArray(s.today_intervals)?s.today_intervals:[],L=Array.isArray(s.tomorrow_intervals)?s.tomorrow_intervals:[],R=s.tomorrow_day_status??(L.length>0?`planned`:`unknown`),z=f?`emergency`:_?`unknown`:s.day_status??`planned`,B=this._expanded.has(e),V=o&&o.state!==`unknown`&&o.state!==`unavailable`&&!Number.isNaN(Number(o.state))?`${o.state} ${i?`h`:`год`}`:``,H=B?`<div class="details">
                    <div class="detail-line">
                      <span class="detail-lbl">${i?`Today`:`Сьогодні`}:</span>
                      <span>${t(d(I,z,i))}</span>
                    </div>
                    ${this._config.show_tomorrow===!1?``:`<div class="detail-line">
                            <span class="detail-lbl">${i?`Tomorrow`:`Завтра`}:</span>
                            <span>${t(d(L,R,i))}</span>
                          </div>
                          ${R===`unknown`?``:`<div class="tomorrow-strip">
                                  ${this.renderStrip(L,R,!1,m,i)}
                                </div>`}`}
                    ${s.provider_name?`<div class="detail-provider">${t(s.provider_name)}</div>`:``}
                  </div>`:``;return`<div class="row ${f?`emergency`:``}" part="row">
                <button type="button" class="row-toggle" data-entity="${t(e)}" aria-expanded="${B}">
                  <div class="row-top">
                    <div class="row-id">
                      ${p(_?null:v,y,f,C)}
                      <div class="row-titles">
                        <div class="name-line">
                          <span class="name">${t(c)}</span>
                          ${V?`<span class="hrs-badge">${t(V)}</span>`:``}
                        </div>
                        <span class="state-pill" style="color:${C};background:${x};border-color:${r(b,.45)}">${t(T)}</span>
                      </div>
                    </div>
                    <div class="countdown-box">${F}</div>
                  </div>
                  ${this.renderStrip(I,z,!0,m,i)}
                  <div class="row-foot">
                    <span class="summary">${t(d(I,z,i))}</span>
                    <span class="chev" aria-hidden="true">${B?`▴`:`▾`}</span>
                  </div>
                </button>
                ${H}
              </div>`}).join(``);this.shadowRoot.innerHTML=`
      <style>
        @layer base, theme;
        @layer base {
          :host {
            display: block;
            container-type: inline-size;
            color-scheme: ${y?`dark`:`light`};
            --_surface: ${v===`auto`?`var(--ha-card-background, var(--card-background-color, ${n(C)}))`:n(C)};
            --_raised: ${n(w)};
            --_line: ${n(T)};
            --_ink: ${n(E)};
            --_muted: ${n(D)};
            --_on: ${n(S.onHex)};
            --_off: ${n(S.offHex)};
            --_possible: ${n(S.possibleHex)};
            --_alert: ${n(O)};
            --_now: ${n(A)};
            --_unknown: ${n(k)};
            --_bw: ${x?`1.5px`:`1px`};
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
          ${f(22,n(S.onHex),n(S.accentHex),y)}
          <h2 class="title">${t(this._config.title??`Каганець`)}</h2>
          <span class="clock" aria-label="${i?`Kyiv time`:`Київський час`}">${i?`Kyiv`:`Київ`} ${o.clock}</span>
        </div>
        <div class="rows">${F}</div>
        <div class="ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      </ha-card>
    `,this.shadowRoot.querySelectorAll(`.row-toggle`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.entity;t&&(this._expanded.has(t)?this._expanded.delete(t):this._expanded.add(t),this.render())})})}},h=class extends HTMLElement{_config={};_hass=null;constructor(){super(),this.attachShadow({mode:`open`})}setConfig(e){this._config={...e},this.render()}set hass(e){this._hass=e,this.render()}emit(e){this._config={...this._config,...e},this.dispatchEvent(new CustomEvent(`config-changed`,{detail:{config:this._config},bubbles:!0,composed:!0})),this.render()}render(){if(!this.shadowRoot)return;let n=Object.keys(this._hass?.states??{}).filter(e=>e.startsWith(`sensor.kahanets_`)&&e.endsWith(`_outage_hours_today`)),r=new Set(this._config.entities??[]);this.shadowRoot.innerHTML=`
      <style>
        :host { display: block; font-family: var(--primary-font-family, sans-serif); }
        .grid { display: flex; flex-direction: column; gap: 10px; padding: 6px 0; }
        label { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; font-weight: 600; }
        input, select { font: inherit; color: inherit; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--divider-color, #444); background: transparent; }
        .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-direction: row; }
        .checks { display: flex; flex-direction: column; gap: 4px; }
      </style>
      <div class="grid">
        <label>Назва картки / Title
          <input id="ed-title" value="${t(this._config.title??`Каганець`)}" />
        </label>
        <label>Колірна схема / Color scheme
          <select id="ed-scheme">
            ${e.map(e=>`<option value="${e.id}" ${(this._config.scheme??`polumia`)===e.id?`selected`:``}>${t(e.titleUk)} (${t(e.titleEn)})</option>`).join(``)}
          </select>
        </label>
        <label>Тема / Appearance
          <select id="ed-appearance">
            ${[`auto`,`dark`,`black`,`light`].map(e=>`<option value="${e}" ${(this._config.appearance??`auto`)===e?`selected`:``}>${e}</option>`).join(``)}
          </select>
        </label>
        <label>Мова / Language
          <select id="ed-lang">
            ${[`auto`,`uk`,`en`].map(e=>`<option value="${e}" ${(this._config.language??`auto`)===e?`selected`:``}>${e}</option>`).join(``)}
          </select>
        </label>
        <label class="row">
          <span>Підвищений контраст (WCAG AAA)</span>
          <input id="ed-hc" type="checkbox" ${this._config.high_contrast?`checked`:``} />
        </label>
        <label class="row">
          <span>Показувати графік на завтра / Show tomorrow</span>
          <input id="ed-tomorrow" type="checkbox" ${this._config.show_tomorrow===!1?``:`checked`} />
        </label>
        ${n.length>0?`<div class="checks"><strong>Черги / Entities (до 6):</strong>
                ${n.map(e=>`<label class="row">
                      <span>${t(this._hass?.states[e]?.attributes.display_name||e)}</span>
                      <input class="ed-ent" type="checkbox" data-id="${t(e)}" ${r.has(e)?`checked`:``} />
                    </label>`).join(``)}
              </div>`:``}
      </div>
    `,this.shadowRoot.querySelector(`#ed-title`)?.addEventListener(`change`,e=>{this.emit({title:e.target.value})}),this.shadowRoot.querySelector(`#ed-scheme`)?.addEventListener(`change`,e=>{this.emit({scheme:e.target.value})}),this.shadowRoot.querySelector(`#ed-appearance`)?.addEventListener(`change`,e=>{this.emit({appearance:e.target.value})}),this.shadowRoot.querySelector(`#ed-lang`)?.addEventListener(`change`,e=>{this.emit({language:e.target.value})}),this.shadowRoot.querySelector(`#ed-hc`)?.addEventListener(`change`,e=>{this.emit({high_contrast:e.target.checked})}),this.shadowRoot.querySelector(`#ed-tomorrow`)?.addEventListener(`change`,e=>{this.emit({show_tomorrow:e.target.checked})}),this.shadowRoot.querySelectorAll(`.ed-ent`).forEach(e=>{e.addEventListener(`change`,()=>{let e=Array.from(this.shadowRoot.querySelectorAll(`.ed-ent`)).filter(e=>e.checked).map(e=>e.dataset.id).slice(0,6);this.emit({entities:e})})})}};customElements.get(`kahanets-card`)||customElements.define(`kahanets-card`,m),customElements.get(`kahanets-card-editor`)||customElements.define(`kahanets-card-editor`,h);const g=window,_=g.customCards??=[];_.some(e=>e.type===`kahanets-card`)||_.push({type:`kahanets-card`,name:`Kahanets Power Schedule Card`,description:`24-hour segmented power outage schedule strips for 1-6 queues with all 10 Kahanets color schemes and Tomorrow view.`,preview:!0});