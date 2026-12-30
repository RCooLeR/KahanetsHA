const e=/^sensor\.[a-z0-9_]+$/;function t(t){return Object.entries(t?.states??{}).filter(([t,n])=>{if(!e.test(t))return!1;let r=n?.attributes;return!r||typeof r.supplier!=`string`||!r.supplier||typeof r.queue!=`string`||!r.queue?!1:r.kahanets_role===void 0?Array.isArray(r.today_intervals)&&Array.isArray(r.tomorrow_intervals)&&typeof r.day_status==`string`&&typeof r.tomorrow_day_status==`string`&&Object.prototype.hasOwnProperty.call(r,`power_on`):r.kahanets_role===`outage_hours_today`}).map(([e])=>e)}function n(e){return Array.isArray(e)?[...new Set(e.filter(e=>typeof e==`string`&&e.length>0))].slice(0,6):[]}function r(e,t){let n=t?.states[e]?.attributes;return[n?.display_name,n?.label,n?.queue].find(e=>typeof e==`string`&&e.trim().length>0)||e}const i=[{id:`polumia`,titleUk:`Полум’я`,titleEn:`Flame`,onHex:0xffb938,offHex:6055082,possibleHex:9212886,accentHex:0xe07a4f},{id:`svitlofor`,titleUk:`Світлофор`,titleEn:`Traffic light`,onHex:4054148,offHex:0xff5c5c,possibleHex:0xff9e9e,accentHex:4054148},{id:`sonyashnyk`,titleUk:`Соняшник`,titleEn:`Sunflower`,onHex:0xffd23f,offHex:4157393,possibleHex:9416940,accentHex:9416940},{id:`hlyna`,titleUk:`Глина`,titleEn:`Clay`,onHex:0xf8bd5e,offHex:0xa25538,possibleHex:0xc98a6b,accentHex:0xe2c08d},{id:`khvoya`,titleUk:`Хвоя`,titleEn:`Pine`,onHex:0xffbf47,offHex:4160104,possibleHex:8894888,accentHex:0xd98a5f},{id:`vuhillya`,titleUk:`Вугілля`,titleEn:`Charcoal`,onHex:0xf4ead6,offHex:7039860,possibleHex:0x9a9aa3,accentHex:0xffb938},{id:`okabe`,titleUk:`Для дальтонізму (Okabe-Ito)`,titleEn:`Colorblind-safe (Okabe-Ito)`,onHex:0xf0e442,offHex:423863,possibleHex:5682409,accentHex:0xe69f00},{id:`lavanda`,titleUk:`Лаванда`,titleEn:`Lavender`,onHex:0xffd6a5,offHex:8084676,possibleHex:0xb9a6e8,accentHex:0xf2a7c3},{id:`lid`,titleUk:`Лід`,titleEn:`Ice`,onHex:0xdff3ff,offHex:3504061,possibleHex:8369126,accentHex:8246268},{id:`neon`,titleUk:`Неон`,titleEn:`Neon`,onHex:0xb6ff3b,offHex:0xa020f0,possibleHex:0xd39bff,accentHex:58879}];function a(e){return String(e??``).replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e])}function o(e){return`#`+(e&0xffffff).toString(16).padStart(6,`0`)}function s(e,t){return`rgba(${e>>16&255}, ${e>>8&255}, ${e&255}, ${t.toFixed(3)})`}function c(e){let t=e=>{let t=(e&255)/255;return t<=.03928?t/12.92:((t+.055)/1.055)**2.4};return .2126*t(e>>16)+.7152*t(e>>8)+.0722*t(e)}function l(e,t){let n=c(e),r=c(t);return(Math.max(n,r)+.05)/(Math.min(n,r)+.05)}function u(e,t,n){let r=1-n,i=Math.round((e>>16&255)*r+(t>>16&255)*n),a=Math.round((e>>8&255)*r+(t>>8&255)*n),o=Math.round((e&255)*r+(t&255)*n);return i<<16|a<<8|o}function d(e,t,n,r){let i=r?7:4.8;if(l(e,t)>=i)return e;let a=n?0xffffff:1315354,o=0,s=1,c=a;for(let n=0;n<14;n++){let n=(o+s)*.5,r=u(e,a,n);l(r,t)>=i?(c=r,s=n):o=n}return c}function f(e=/* @__PURE__ */ new Date){let t=new Intl.DateTimeFormat(`en-CA`,{timeZone:`Europe/Kyiv`,hour:`2-digit`,minute:`2-digit`,hourCycle:`h23`}).formatToParts(e),n=0,r=0;for(let e of t)e.type===`hour`&&(n=Number(e.value===`24`?`0`:e.value)),e.type===`minute`&&(r=Number(e.value));return{minute:n*60+r,clock:`${String(n).padStart(2,`0`)}:${String(r).padStart(2,`0`)}`}}function p(e){if(!e)return``;let t=Date.parse(e);return Number.isFinite(t)?f(new Date(t)).clock:``}function m(e,t){if(!e)return`—`;let n=Date.parse(e);if(!Number.isFinite(n)||n<=t.getTime())return`—`;let r=Math.max(1,Math.ceil((n-t.getTime())/6e4)),i=Math.floor(r/60),a=r%60;return`${i}:${String(a).padStart(2,`0`)}`}function h(e,t,n){return t===`unknown`?n?`Schedule not published yet`:`Графік ще не оприлюднено`:!e||e.length===0?n?`No outages`:`Без вимкнень`:e.map(e=>e.possible?`${e.from}–${e.to} (${n?`poss.`:`можл.`})`:`${e.from}–${e.to}`).join(`, `)}function g(e,t,n,r){return`<svg width="${e}" height="${e}" viewBox="0 0 64 64" aria-hidden="true">
    <path fill="${t}" ${r?``:`stroke="#8a4b00" stroke-opacity="0.45" stroke-width="2.2"`} d="M32 4C39 14 46 21 46 28.5C46 36.2 39.7 41 32 41C24.3 41 18 36.2 18 28.5C18 21 25 14 32 4Z"/>
    <path fill="#FFE4A8" d="M32 19C35.3 24 38 26.6 38 30.2C38 33.6 35.3 36 32 36C28.7 36 26 33.6 26 30.2C26 26.6 28.7 24 32 19Z"/>
    <path fill="${n}" d="M6 44H58C58 53.5 46.4 60 32 60C17.6 60 6 53.5 6 44Z"/>
  </svg>`}function _(e,t,n,r){let i=`M32 4C39 14 46 21 46 28.5C46 36.2 39.7 41 32 41C24.3 41 18 36.2 18 28.5C18 21 25 14 32 4Z`,a=`M6 44H58C58 53.5 46.4 60 32 60C17.6 60 6 53.5 6 44Z`;return n?`<svg class="state-ico" width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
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
  </svg>`}var v=class extends HTMLElement{_config={entities:[]};_hass=null;_timer=null;_expanded=/* @__PURE__ */ new Set;static getConfigElement(){return document.createElement(`kahanets-card-editor`)}static getStubConfig(e){return{title:`Каганець`,entities:t(e).slice(0,6),scheme:`polumia`,appearance:`auto`,high_contrast:!1,show_tomorrow:!0}}constructor(){super(),this.attachShadow({mode:`open`})}setConfig(e){if(!e||typeof e!=`object`)throw Error(`Invalid kahanets-card configuration`);this._config={title:e.title??`Каганець`,entities:n(e.entities),scheme:e.scheme??`polumia`,appearance:e.appearance??`auto`,high_contrast:!!e.high_contrast,language:e.language??`auto`,show_tomorrow:e.show_tomorrow!==!1},this.render()}set hass(e){this._hass=e,this.render()}connectedCallback(){this._timer=window.setInterval(()=>this.render(),3e4)}disconnectedCallback(){this._timer!==null&&(window.clearInterval(this._timer),this._timer=null)}getCardSize(){let e=this.resolvedEntities().length||1;return Math.max(2,e*2)}resolvedEntities(){let e=n(this._config.entities);return e.length>0?e:t(this._hass).slice(0,6)}isEnglish(){return this._config.language===`en`||this._config.language!==`uk`&&(this._hass?.language??`uk`).toLowerCase().startsWith(`en`)}renderStrip(e,t,n,r,i){if(t===`emergency`)return`<div class="strip emergency" role="img" aria-label="${i?`Emergency outages`:`Екстрені вимкнення`}">${i?`Planned schedule may not apply`:`Плановий графік може не діяти`}</div>`;if(t===`unknown`)return`<div class="strip unknown" role="img" aria-label="${i?`Schedule unknown`:`Графік невідомий`}">${i?`Not published yet`:`Графік ще не оприлюднено`}</div>`;let o=``;for(let e=1;e<24;e++)o+=`<div class="hr-tick" style="left:${(e/24*100).toFixed(3)}%"></div>`;let s=e.map(e=>{let t=(e.start/1440*100).toFixed(3),n=Math.max(.5,(e.end-e.start)/1440*100).toFixed(3);return`<div class="seg ${e.possible?`possible`:`off`}" style="left:${t}%;width:${n}%"></div>`}).join(``);return`<div class="strip" role="img" aria-label="${a(h(e,t,i))}">
      ${s}
      ${n?`<div class="elapsed" style="width:${r}%"></div>`:``}
      ${o}
      ${n?`<div class="now-halo" style="left:${r}%"></div><div class="now-pin" style="left:${r}%"></div>`:``}
    </div>`}render(){if(!this.shadowRoot)return;let e=this.isEnglish(),t=/* @__PURE__ */ new Date,n=f(t),c=(n.minute/1440*100).toFixed(3),l=this._hass?.states??{},u=this.resolvedEntities(),v=this._hass?.themes?.darkMode??(typeof window<`u`&&window.matchMedia?.(`(prefers-color-scheme: dark)`).matches),y=this._config.appearance??`auto`,b=y===`auto`?!!v:y!==`light`,x=y===`black`,S=!!this._config.high_contrast||typeof window<`u`&&!!window.matchMedia?.(`(prefers-contrast: more)`).matches,C=i.find(e=>e.id===this._config.scheme)??i[0],w=x?1052690:b?1711403:0xffffff,T=x?1710622:b?2369593:0xf4efe5,E=S?b?6778766:7760989:x?3092792:b?3159371:0xd9cebc,D=S?b?0xffffff:855058:b?0xf4eee3:1776162,O=S?b?0xd2d4e0:3880770:b?0xa7a9b8:5657182,k=S?b?0xff8a7d:0x9e1c0b:b?0xff776b:0xb82914,A=x?2763310:b?3817040:0xdad5cc,j=b?0xffe4a8:1774082,M=d(b?C.onHex:C.id===`polumia`?9063168:C.onHex,w,b,S),N=d(C.offHex,w,b,S),P=d(C.possibleHex,w,b,S),F=b?S?.28:.18:S?.22:.14,I=u.length===0?`<div class="empty">${e?`No Kahanets schedule sensors found. Configure and enable queues in Settings → Devices & Services → Kahanets, or select their outage-hours sensors in the card editor.`:`Сенсори графіка Каганця не знайдено. Налаштуйте й увімкніть черги в Налаштування → Пристрої та служби → Kahanets або виберіть сенсори годин без світла в редакторі картки.`}</div>`:u.map(n=>{let i=l[n],u=i?.attributes??{},d=r(n,this._hass),f=!i||i.state===`unavailable`,g=!f&&!!u.emergency,v=!f&&!!u.stale,y=f||i?.state===`unknown`||u.day_status===`unknown`||u.power_on===null||u.power_on===void 0,b=u.power_on===!0,x=!f&&!!u.possible_outage,S=O,w=o(T);g||v?(S=k,w=s(k,F)):y||(b?(S=M,w=s(C.onHex,F)):x?(S=P,w=s(C.possibleHex,F)):(S=N,w=s(C.offHex,F)));let E=o(S),D=f?e?`Entity unavailable`:`Сутність недоступна`:g?e?`Emergency outages`:`Екстрені вимкнення`:v?e?`Stale data`:`Дані застаріли`:y?e?`Unknown`:`Невідомо`:b?e?`Power on`:`Світло є`:x?e?`Possible outage`:`Можливе вимкнення`:e?`No power`:`Світла немає`,A=g?`!`:f?`-`:m(u.next_change,t),j=f?``:p(u.next_change),I=u.turning_off?`↓`:`↑`,L=g?`<div class="countdown" style="color:${E}">!</div>`:A===`—`?`<div class="countdown" style="color:${E}">${b&&!y?`✓`:`—`}</div>`:`<div class="countdown" style="color:${E}">${I} ${a(j)}</div>
                     <div class="countdown-sub">${e?`in`:`через`} ${a(A)}</div>`,R=!f&&Array.isArray(u.today_intervals)?u.today_intervals:[],z=!f&&Array.isArray(u.tomorrow_intervals)?u.tomorrow_intervals:[],B=f?`unknown`:u.tomorrow_day_status??(z.length>0?`planned`:`unknown`),V=g?`emergency`:y?`unknown`:u.day_status??`planned`,H=this._expanded.has(n),U=i&&i.state!==`unknown`&&i.state!==`unavailable`&&!Number.isNaN(Number(i.state))?`${i.state} ${e?`h`:`год`}`:``,W=H?`<div class="details">
                    <div class="detail-line">
                      <span class="detail-lbl">${e?`Today`:`Сьогодні`}:</span>
                      <span>${a(h(R,V,e))}</span>
                    </div>
                    ${this._config.show_tomorrow===!1?``:`<div class="detail-line">
                            <span class="detail-lbl">${e?`Tomorrow`:`Завтра`}:</span>
                            <span>${a(h(z,B,e))}</span>
                          </div>
                          ${B===`unknown`?``:`<div class="tomorrow-strip">
                                  ${this.renderStrip(z,B,!1,c,e)}
                                </div>`}`}
                    ${u.provider_name?`<div class="detail-provider">${a(u.provider_name)}</div>`:``}
                  </div>`:``;return`<div class="row ${g?`emergency`:``}" part="row">
                <button type="button" class="row-toggle" data-entity="${a(n)}" aria-expanded="${H}">
                  <div class="row-top">
                    <div class="row-id">
                      ${_(y?null:b,x,g,E)}
                      <div class="row-titles">
                        <div class="name-line">
                          <span class="name">${a(d)}</span>
                          ${U?`<span class="hrs-badge">${a(U)}</span>`:``}
                        </div>
                        <span class="state-pill" style="color:${E};background:${w};border-color:${s(S,.45)}">${a(D)}</span>
                      </div>
                    </div>
                    <div class="countdown-box">${L}</div>
                  </div>
                  ${this.renderStrip(R,V,!0,c,e)}
                  <div class="row-foot">
                    <span class="summary">${a(h(R,V,e))}</span>
                    <span class="chev" aria-hidden="true">${H?`▴`:`▾`}</span>
                  </div>
                </button>
                ${W}
              </div>`}).join(``);this.shadowRoot.innerHTML=`
      <style>
        @layer base, theme;
        @layer base {
          :host {
            display: block;
            container-type: inline-size;
            color-scheme: ${b?`dark`:`light`};
            --_surface: ${y===`auto`?`var(--ha-card-background, var(--card-background-color, ${o(w)}))`:o(w)};
            --_raised: ${o(T)};
            --_line: ${o(E)};
            --_ink: ${o(D)};
            --_muted: ${o(O)};
            --_on: ${o(C.onHex)};
            --_off: ${o(C.offHex)};
            --_possible: ${o(C.possibleHex)};
            --_alert: ${o(k)};
            --_now: ${o(j)};
            --_unknown: ${o(A)};
            --_bw: ${S?`1.5px`:`1px`};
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
          ${g(22,o(C.onHex),o(C.accentHex),b)}
          <h2 class="title">${a(this._config.title??`Каганець`)}</h2>
          <span class="clock" aria-label="${e?`Kyiv time`:`Київський час`}">${e?`Kyiv`:`Київ`} ${n.clock}</span>
        </div>
        <div class="rows">${I}</div>
        <div class="ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      </ha-card>
    `,this.shadowRoot.querySelectorAll(`.row-toggle`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.entity;t&&(this._expanded.has(t)?this._expanded.delete(t):this._expanded.add(t),this.render())})})}},y=class extends HTMLElement{_config={};_hass=null;_manualEntityId=``;_queueSignature=``;constructor(){super(),this.attachShadow({mode:`open`})}setConfig(e){this._config={...e},this._queueSignature=this.queueSignature(),this.render()}set hass(e){this._hass=e;let t=this.queueSignature();t!==this._queueSignature&&(this._queueSignature=t,this.render())}queueSignature(){let i=this._hass?.states??{},a=[.../* @__PURE__ */ new Set([...t(this._hass),...n(this._config.entities)])];return JSON.stringify([a.map(e=>[e,r(e,this._hass),i[e]?i[e].state===`unavailable`?`unavailable`:`available`:`missing`]),Object.keys(i).filter(t=>e.test(t))])}emit(e){this._config={...this._config,...e},this._queueSignature=this.queueSignature(),this.dispatchEvent(new CustomEvent(`config-changed`,{detail:{config:this._config},bubbles:!0,composed:!0})),this.render()}render(){if(!this.shadowRoot)return;let o=this._hass?.states??{},s=t(this._hass),c=new Set(n(this._config.entities)),l=[.../* @__PURE__ */ new Set([...s,...c])],u=c.size>=6;this.shadowRoot.innerHTML=`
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
          <input id="ed-title" value="${a(this._config.title??`Каганець`)}" />
        </label>
        <label>Колірна схема / Color scheme
          <select id="ed-scheme">
            ${i.map(e=>`<option value="${e.id}" ${(this._config.scheme??`polumia`)===e.id?`selected`:``}>${a(e.titleUk)} (${a(e.titleEn)})</option>`).join(``)}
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
        <fieldset class="checks" id="ed-queues">
          <legend>Черги / Queues (до / up to 6)</legend>
          <div class="queue-hint" id="ed-queue-mode">${c.size===0?`Автовибір усіх налаштованих черг (до 6) / Automatically show configured queues (up to 6).`:`Вибрані черги / Selected queues: `+c.size+`/6`}</div>
          <button id="ed-auto" type="button" ${c.size===0?`disabled`:``}>Автовибір / Auto-discover</button>
          ${s.length===0?`<div class="queue-hint" id="ed-queue-empty" role="status">Сенсори графіка Каганця не знайдено. Перевірте налаштування черг і чи увімкнені сенсори годин без світла. / No Kahanets schedule sensors found. Check configured queues and enable their outage-hours sensors.</div>`:`<div class="queue-hint">Виберіть потрібні черги зі списку. / Select the queues you want to display.</div>`}
          ${l.map(e=>`<label class="row">
            <span class="queue-name">${a(r(e,this._hass))}
              <span class="queue-id">${a(e)}${o[e]?o[e].state===`unavailable`?` · Недоступна / Unavailable`:``:` · Відсутня / Missing`}</span>
            </span>
            <input class="ed-ent" type="checkbox" data-id="${a(e)}" ${c.has(e)?`checked`:u?`disabled`:``} />
          </label>`).join(``)}
          <label for="ed-entity-id">Інший сенсор годин без світла / Other outage-hours sensor</label>
          <div class="queue-action">
              <input id="ed-entity-id" list="ed-sensors" placeholder="sensor.…" value="${a(this._manualEntityId)}" ${u?`disabled`:``}/>
              <button type="button" id="ed-add-entity" ${u?`disabled`:``}>Додати / Add</button>
          </div>
          <datalist id="ed-sensors">${Object.keys(o).filter(t=>e.test(t)).map(e=>`<option value="${a(e)}"></option>`).join(``)}</datalist>
          <div class="queue-hint" id="ed-entity-error" role="status"></div>
        </fieldset>
      </div>
    `,this.shadowRoot.querySelector(`#ed-title`)?.addEventListener(`change`,e=>{this.emit({title:e.target.value})}),this.shadowRoot.querySelector(`#ed-scheme`)?.addEventListener(`change`,e=>{this.emit({scheme:e.target.value})}),this.shadowRoot.querySelector(`#ed-appearance`)?.addEventListener(`change`,e=>{this.emit({appearance:e.target.value})}),this.shadowRoot.querySelector(`#ed-lang`)?.addEventListener(`change`,e=>{this.emit({language:e.target.value})}),this.shadowRoot.querySelector(`#ed-hc`)?.addEventListener(`change`,e=>{this.emit({high_contrast:e.target.checked})}),this.shadowRoot.querySelector(`#ed-tomorrow`)?.addEventListener(`change`,e=>{this.emit({show_tomorrow:e.target.checked})}),this.shadowRoot.querySelector(`#ed-auto`)?.addEventListener(`click`,()=>this.emit({entities:[]})),this.shadowRoot.querySelectorAll(`.ed-ent`).forEach(e=>{e.addEventListener(`change`,()=>{let t=new Set(n(this._config.entities)),r=e.dataset.id;e.checked&&t.size<6&&t.add(r),e.checked||t.delete(r),this.emit({entities:[...t]})})});let d=this.shadowRoot.querySelector(`#ed-entity-id`);d?.addEventListener(`input`,()=>{this._manualEntityId=d.value});let f=()=>{let t=d?.value.trim()??``,r=n(this._config.entities),i=this.shadowRoot.querySelector(`#ed-entity-error`);!e.test(t)||!o[t]?i.textContent=`Виберіть наявну сутність sensor.* / Choose an existing sensor.* entity.`:r.includes(t)?i.textContent=`Вже вибрано / Already selected.`:r.length>=6||(this._manualEntityId=``,this.emit({entities:[...r,t]}))};this.shadowRoot.querySelector(`#ed-add-entity`)?.addEventListener(`click`,f),d?.addEventListener(`keydown`,e=>{e.key===`Enter`&&(e.preventDefault(),f())})}};customElements.get(`kahanets-card`)||customElements.define(`kahanets-card`,v),customElements.get(`kahanets-card-editor`)||customElements.define(`kahanets-card-editor`,y);const b=window,x=b.customCards??=[];x.some(e=>e.type===`kahanets-card`)||x.push({type:`kahanets-card`,name:`Kahanets Power Schedule Card`,description:`24-hour segmented power outage schedule strips for 1-6 queues with all 10 Kahanets color schemes and Tomorrow view.`,preview:!0});