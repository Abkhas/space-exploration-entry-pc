// All DOM instrumentation. Nothing in here touches WebGL.
import {
  SYSTEMS, LEDGER, TARGETS, SHOWCASE, SHOWCASE_LOG, fmt, clock,
} from './data.js';

const MAP = { cx: 136, cy: 84, scale: 0.085 };
const SHORT = {
  helios: 'HELIOS', vesk: 'VESK', caelum: 'CAELUM', thrum: 'THRUM',
  ossuary: 'OSSUARY', nimbus: 'NIMBUS', veil: 'VEIL', peri: 'PERI', farwell: 'FAR WELL',
};

const $ = (id) => document.getElementById(id);

function mapXY(x, z) {
  return [MAP.cx + x * MAP.scale, MAP.cy + z * MAP.scale];
}

function buildingMap() {
  const rings = $('map-rings');
  if (!rings) return;
  const ns = 'http://www.w3.org/2000/svg';
  for (const r of [34, 58, 82]) {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', MAP.cx);
    c.setAttribute('cy', MAP.cy);
    c.setAttribute('r', r);
    c.setAttribute('class', 'sysring');
    rings.appendChild(c);
  }
  const glow = document.createElementNS(ns, 'circle');
  glow.setAttribute('cx', MAP.cx);
  glow.setAttribute('cy', MAP.cy);
  glow.setAttribute('r', 12);
  glow.setAttribute('fill', 'rgba(255,120,40,0.18)');
  rings.appendChild(glow);
  const orb = document.createElementNS(ns, 'circle');
  orb.setAttribute('cx', MAP.cx);
  orb.setAttribute('cy', MAP.cy);
  orb.setAttribute('r', 5.4);
  orb.setAttribute('class', 'orb');
  rings.appendChild(orb);

  const nodes = $('map-nodes');
  for (const sys of SYSTEMS) {
    const [x, y] = mapXY(sys.x, sys.z);
    const done = sys.reached === sys.sites;
    const g = document.createElementNS(ns, 'g');
    g.dataset.id = sys.id;
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', x);
    c.setAttribute('cy', y);
    c.setAttribute('r', 2.3 + sys.sites * 0.18);
    c.setAttribute('class', `node ${sys.relics > 0 ? 'relic' : done ? 'done' : 'open'}`);
    g.appendChild(c);
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', x + 5.2);
    t.setAttribute('y', y + 2.4);
    t.setAttribute('class', 'nlabel');
    t.textContent = SHORT[sys.id] || sys.name;
    g.appendChild(t);
    nodes.appendChild(g);
  }

  const ship = document.createElementNS(ns, 'circle');
  ship.setAttribute('id', 'map-ship');
  ship.setAttribute('cx', 0);
  ship.setAttribute('cy', 0);
  ship.setAttribute('r', 2.6);
  ship.setAttribute('class', 'node cur');
  nodes.appendChild(ship);
}

function buildTargets() {
  const ul = $('targets');
  if (!ul) return;
  ul.innerHTML = '';
  for (const t of TARGETS) {
    const li = document.createElement('li');
    if (t.relic) li.className = 'relic';
    li.innerHTML = `<span class="tn">${t.name}</span><span class="tc">${t.fuel}<em>${t.clock}</em></span><span class="tt">${t.type} · ${t.dist}</span>`;
    ul.appendChild(li);
  }
}

function buildLog() {
  const ul = $('log');
  if (!ul) return;
  ul.innerHTML = '';
  for (const entry of SHOWCASE_LOG) {
    const li = document.createElement('li');
    if (entry.relic) li.className = 'relic';
    li.innerHTML = `<span class="lt">${entry.t}</span><span class="lk">${entry.k}</span><span class="lv">${entry.v}</span>`;
    ul.appendChild(li);
  }
}

function buildLedger(state) {
  const t = LEDGER.totals;
  const hero = $('ledger-hero');
  if (hero) {
    const stats = [
      ['SYSTEMS', t.sites ? 9 : 9, 'CHARTED · ALL REACHABLE'],
      ['SALVAGE SITES', t.sites, `${t.derelicts} DERELICTS · ${t.fields} FIELDS`],
      ['SALVAGE UNITS', fmt(t.units), '1,800 IN HOLD · 380 FIELD', true],
      ['ANOMALIES', t.anomalies, 'EVERY ONE NAMED'],
      ['RELICS', t.relics, 'ONE PER DEEP SYSTEM', true],
      ['SITES REACHED', t.reached, `${fmt(state.salvage)} UNITS ABOARD · ${state.derelictsBoarded} BOARDED`],
    ];
    hero.innerHTML = stats.map(([label, value, note, gold]) => `
      <div class="stat${gold ? ' gold' : ''}">
        <span>${label}</span>
        <b>${value}</b>
        <em>${note}</em>
      </div>`).join('');
  }

  const table = $('ledger-table');
  if (table) {
    const head = table.querySelector('thead');
    const body = table.querySelector('tbody');
    head.innerHTML = `<tr><th>SYSTEM</th><th>SITES</th><th>DERELICTS</th><th>ANOM.</th><th>UNITS</th><th>RELICS</th><th>REACHED</th></tr>`;
    body.innerHTML = LEDGER.rows.map((r) => `
      <tr>
        <td>${r.name}</td>
        <td>${r.sites}</td>
        <td>${r.derelicts}</td>
        <td>${r.anomalies}</td>
        <td>${fmt(r.units)}</td>
        <td class="${r.relics ? 'hot' : ''}">${r.relics}</td>
        <td>${r.reached}/${r.sites}</td>
      </tr>`).join('') + `
      <tr class="total">
        <td>TOTAL · NINE SYSTEMS</td>
        <td>${t.sites}</td>
        <td>${t.derelicts}</td>
        <td>${t.anomalies}</td>
        <td>${fmt(t.units)}</td>
        <td>${t.relics}</td>
        <td>${t.reached}</td>
      </tr>`;
  }

  const foot = $('ledger-foot');
  if (foot) {
    foot.innerHTML = `
      <span>42 SITES = 18 DERELICTS + 24 SALVAGE FIELDS</span>
      <span>2,180 UNITS = <b>1,800 HOLD</b> + <b>380 FIELD</b></span>
      <span>SCORE <b>${fmt(state.score)}</b> · BEST <b>${fmt(state.best)}</b></span>`;
  }
}

function setText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function setWidth(id, pct) {
  const el = $(id);
  if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`;
}

export const hud = {
  init() {
    buildingMap();
    buildTargets();
    buildLog();
    buildLedger(SHOWCASE);
    this.apply(SHOWCASE);
    this.setMapShip(null);
  },

  apply(state) {
    setText('daytag', `DAY ${state.day}`);
    setText('shiptime', state.shipTime);
    setText('countdown', clock(state.countdown));
    setWidth('collapse-bar', (state.countdown / state.countdownMax) * 100);
    setText('fuel-val', state.fuel);
    setWidth('fuel-bar', (state.fuel / state.fuelMax) * 100);
    setText('hull-val', state.hull);
    setWidth('hull-bar', state.hull);
    setText('salvage', fmt(state.salvage));
    setText('sites', `${state.sitesFound}/${state.sitesTotal}`);
    setText('relics', state.relics);
    setText('score', fmt(state.score));
    setText('best', fmt(state.best));
    setText('dec-clock', clock(state.countdown));
    setText('log-count', state.shipTime);
    const boarded = document.querySelector('#boarding .board-foot span');
    if (boarded) boarded.textContent = `${state.derelictsBoarded} / 18 DERELICTS BOARDED`;
    const stateEl = $('collapse-state');
    if (stateEl) stateEl.textContent = state.countdown < 90 ? 'FAILING' : 'UNSTABLE';
  },

  tick(state, shipTime) {
    setText('daytag', `DAY ${state.day}`);
    setText('countdown', clock(state.countdown));
    setText('dec-clock', clock(state.countdown));
    setWidth('collapse-bar', (state.countdown / state.countdownMax) * 100);
    setText('shiptime', shipTime);
    setText('fuel-val', Math.round(state.fuel));
    setWidth('fuel-bar', (state.fuel / state.fuelMax) * 100);
    setText('hull-val', Math.round(state.hull));
    setWidth('hull-bar', state.hull);
    const stateEl = $('collapse-state');
    if (stateEl) stateEl.textContent = state.countdown < 90 ? 'FAILING' : 'UNSTABLE';
  },

  setShield(on, fuel) {
    const el = $('shield-val');
    if (!el) return;
    el.textContent = on ? `UP · ${Math.round(fuel)} F` : 'STANDBY';
    el.style.color = on ? 'var(--gold)' : '';
  },

  setSalvage(value, sitesFound, relics, score) {
    setText('salvage', fmt(value));
    setText('sites', `${sitesFound}/42`);
    setText('relics', relics);
    setText('score', fmt(score));
  },

  setMapShip(pos) {
    const dot = $('map-ship');
    if (!dot) return;
    if (!pos) {
      dot.style.display = 'none';
      return;
    }
    dot.style.display = '';
    const [x, y] = mapXY(pos.x, pos.z);
    dot.setAttribute('cx', x.toFixed(2));
    dot.setAttribute('cy', y.toFixed(2));
  },

  setLog(entries) {
    const ul = $('log');
    if (!ul) return;
    ul.innerHTML = '';
    for (const e of entries) {
      const li = document.createElement('li');
      if (e.relic) li.className = 'relic';
      li.innerHTML = `<span class="lt">${e.t}</span><span class="lk">${e.k}</span><span class="lv">${e.v}</span>`;
      ul.appendChild(li);
    }
  },

  pushLog(entry) {
    const ul = $('log');
    if (!ul) return;
    const li = document.createElement('li');
    if (entry.relic) li.className = 'relic';
    li.innerHTML = `<span class="lt">${entry.t}</span><span class="lk">${entry.k}</span><span class="lv">${entry.v}</span>`;
    ul.prepend(li);
    while (ul.children.length > 5) ul.removeChild(ul.lastElementChild);
  },

  show(id, on) {
    const el = $(id);
    if (!el) return;
    el.classList.toggle('hidden', !on);
  },

  showDecision(on) {
    this.show('decision', on);
    this.show('logbox', !on);
  },

  showBoarding(on) {
    this.show('boarding', on);
    if (on) this.show('logbox', false);
    else this.show('logbox', true);
  },

  showBanner(on) {
    this.show('banner', on);
  },

  showLedger(on) {
    this.show('ledger', on);
  },

  bootDone() {
    const boot = $('boot');
    if (!boot) return;
    boot.classList.add('gone');
    setTimeout(() => boot.classList.add('hidden'), 550);
  },
};
