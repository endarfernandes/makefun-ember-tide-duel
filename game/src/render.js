// EMBER & TIDE — rendering.
//
// Everything is DOM, never canvas, so card text stays razor sharp at
// screenshot size and the whole table is readable by assistive tech.
// The renderer is a pure function of (game state, ui state) → HTML string;
// main.js owns the state, swaps the HTML in, and listens for clicks via
// data-action attributes. Card art is original geometric emblems drawn as
// inline SVG — no image files, no emoji, nothing borrowed.

import { ELEMENTS, cardDef, keywordLine, rulesText } from './cards.js';
import { LANES, MAX_FLAME } from './engine.js';

let svgUid = 0;

function esc(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// ------------------------------------------------------------- element glyph
const GLYPHS = {
  ember: '<path d="M12 2c1 4-3 5.5-3 9a4.5 4.5 0 0 0 9 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.4C14.6 6 13.6 3.6 12 2z"/>',
  tide: '<path d="M2 9c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0v3.4c-2.7 2.6-5.3 2.6-8 0s-5.3-2.6-8 0z"/><path d="M2 15.5c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0V19c-2.7 2.6-5.3 2.6-8 0s-5.3-2.6-8 0z" opacity=".55"/>',
  leaf: '<path d="M20 3C11 3.6 4.8 8.6 4.2 17.4 4 19.4 4.6 21 6.6 20.8 15.4 20.2 20.4 14 20 3z"/><path d="M6 19C9 13.5 13 9.5 18.4 5.6" stroke="#fff8ea" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  stone: '<path d="M12 2l7 6-7 14L5 8z"/><path d="M5 8h14M12 2L8.6 8 12 22l3.4-14z" stroke="#fff8ea" stroke-width="1.2" fill="none" opacity=".7"/>',
};

export function elementGlyph(element, size = 16) {
  return `<svg class="glyph" width="${size}" height="${size}" viewBox="0 0 24 24" ` +
    `fill="${ELEMENTS[element].color}" aria-hidden="true">${GLYPHS[element]}</svg>`;
}

// ------------------------------------------------------------ creature emblems
// One original geometric emblem per card, drawn in the element's deep tone
// with a soft accent. Coordinates live in a 100×76 box.
const EMBLEMS = {
  fox: '<polygon points="28,58 38,26 50,44 62,26 72,58 50,68" fill="D"/><polygon points="38,26 34,12 46,22" fill="D"/><polygon points="62,26 66,12 54,22" fill="D"/><circle cx="43" cy="48" r="3" fill="S"/><circle cx="57" cy="48" r="3" fill="S"/><polygon points="46,58 54,58 50,64" fill="S"/>',
  moth: '<ellipse cx="32" cy="40" rx="20" ry="13" fill="D" transform="rotate(-24 32 40)"/><ellipse cx="68" cy="40" rx="20" ry="13" fill="D" transform="rotate(24 68 40)"/><ellipse cx="50" cy="44" rx="6" ry="17" fill="D"/><path d="M46 28C42 20 36 16 30 15M54 28c4-8 10-12 16-13" stroke="D" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="33" cy="38" r="4" fill="S"/><circle cx="67" cy="38" r="4" fill="S"/>',
  herald: '<polygon points="50,10 62,34 50,30 38,34" fill="D"/><path d="M50 30v34M38 44l12-6 12 6" stroke="D" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="50" cy="22" r="4" fill="S"/><path d="M30 62h40" stroke="S" stroke-width="4" stroke-linecap="round"/>',
  stag: '<path d="M38 30C30 22 28 12 32 6M38 30c-8-2-14-8-15-16M62 30c8-8 10-18 6-24M62 30c8-2 14-8 15-16" stroke="D" stroke-width="4" fill="none" stroke-linecap="round"/><polygon points="36,34 64,34 58,62 50,70 42,62" fill="D"/><circle cx="44" cy="46" r="3" fill="S"/><circle cx="56" cy="46" r="3" fill="S"/>',
  sprite: '<circle cx="50" cy="34" r="15" fill="D"/><path d="M35 34c-8-6-16-4-20 2 6 4 14 4 20-2zM65 34c8-6 16-4 20 2-6 4-14 4-20-2z" fill="D" opacity=".75"/><path d="M42 50c3 6 13 6 16 0l-3 14h-10z" fill="D"/><circle cx="45" cy="32" r="2.6" fill="S"/><circle cx="55" cy="32" r="2.6" fill="S"/>',
  eel: '<path d="M14 52c14-20 26 6 40-12 8-10 18-12 30-8" stroke="D" stroke-width="11" fill="none" stroke-linecap="round"/><circle cx="80" cy="30" r="3" fill="S"/><polygon points="88,26 98,20 94,34" fill="D"/><path d="M30 58c4 4 10 5 15 3" stroke="S" stroke-width="4" fill="none" stroke-linecap="round"/>',
  fish: '<path d="M16 42c12-14 34-18 52-6-4 4-4 8 0 12-18 12-40 8-52-6z" fill="D"/><polygon points="68,36 86,26 82,42 86,58 68,48" fill="D"/><path d="M50 30c2-8 8-13 16-14" stroke="D" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="68" cy="14" r="6" fill="S"/><circle cx="30" cy="40" r="3.4" fill="S"/>',
  leviathan: '<path d="M10 56c8-18 30-28 52-22l22-12-4 18c4 10-2 20-14 24-20 6-44 2-56-8z" fill="D"/><path d="M26 34l6-12 6 10M44 30l6-12 6 10" stroke="D" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="30" cy="50" r="3.4" fill="S"/><path d="M14 66c8-4 14-4 22 0s14 4 22 0 14-4 22 0" stroke="S" stroke-width="4" fill="none" stroke-linecap="round"/>',
  sprout: '<path d="M50 66V40" stroke="D" stroke-width="6" stroke-linecap="round"/><path d="M50 42C40 42 32 34 31 22c12 0 19 8 19 20zM50 36c0-12 7-20 19-20-1 12-8 20-19 20z" fill="D"/><path d="M32 68h36" stroke="S" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="52" r="3" fill="S"/>',
  cub: '<circle cx="50" cy="44" r="20" fill="D"/><polygon points="34,30 30,14 46,24" fill="D"/><polygon points="66,30 70,14 54,24" fill="D"/><path d="M38 26l-4-8M50 24V12M62 26l4-8" stroke="D" stroke-width="4" stroke-linecap="round"/><circle cx="43" cy="42" r="3" fill="S"/><circle cx="57" cy="42" r="3" fill="S"/><ellipse cx="50" cy="52" rx="5" ry="3.6" fill="S"/>',
  dancer: '<circle cx="50" cy="20" r="8" fill="D"/><path d="M50 28c-2 12-10 18-20 22 10 4 22 2 30-6 6 6 8 14 6 22-8-2-14-8-16-16-4 8-12 14-22 16 2-12 8-22 18-28z" fill="D" opacity=".9"/><circle cx="28" cy="18" r="3" fill="S"/><circle cx="74" cy="26" r="3" fill="S"/><circle cx="66" cy="12" r="2.4" fill="S"/>',
  warden: '<polygon points="50,6 68,34 60,34 74,54 26,54 40,34 32,34" fill="D"/><rect x="45" y="54" width="10" height="14" fill="D"/><circle cx="50" cy="38" r="4" fill="S"/><path d="M30 70h40" stroke="S" stroke-width="4" stroke-linecap="round"/>',
  imp: '<polygon points="50,14 68,34 62,62 38,62 32,34" fill="D"/><polygon points="36,26 24,14 40,16" fill="D"/><polygon points="64,26 76,14 60,16" fill="D"/><circle cx="43" cy="40" r="3" fill="S"/><circle cx="57" cy="40" r="3" fill="S"/><path d="M43 52c4 3 10 3 14 0" stroke="S" stroke-width="3" fill="none" stroke-linecap="round"/>',
  brute: '<polygon points="30,66 34,30 50,18 66,30 70,66" fill="D"/><polygon points="34,30 18,44 26,58 34,50" fill="D"/><polygon points="66,30 82,44 74,58 66,50" fill="D"/><circle cx="44" cy="38" r="3" fill="S"/><circle cx="56" cy="38" r="3" fill="S"/><path d="M42 50h16" stroke="S" stroke-width="4" stroke-linecap="round"/>',
  turtle: '<path d="M20 58a30 24 0 0 1 60 0z" fill="D"/><circle cx="84" cy="52" r="8" fill="D"/><path d="M36 40l14-6 14 6M36 54h28M50 34v24" stroke="S" stroke-width="3.4" fill="none" opacity=".8"/><path d="M28 62h48" stroke="D" stroke-width="6" stroke-linecap="round"/><circle cx="86" cy="50" r="2" fill="S"/>',
  sniper: '<circle cx="50" cy="40" r="19" fill="none" stroke="D" stroke-width="5"/><path d="M50 12v14M50 54v14M22 40h14M64 40h14" stroke="D" stroke-width="5" stroke-linecap="round"/><polygon points="50,32 53,40 50,48 47,40" fill="S"/><circle cx="50" cy="40" r="3" fill="D"/>',
  gust: '<path d="M14 30h44a10 10 0 1 0-10-10M10 44h58a10 10 0 1 1-10 10M18 58h30" stroke="D" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="78" cy="24" r="3.4" fill="S"/><circle cx="30" cy="18" r="2.6" fill="S"/>',
  rain: '<path d="M28 34a14 12 0 0 1 26-6 12 10 0 0 1 18 8c0 6-6 10-14 10H34c-8 0-14-5-14-12 0-1 3 0 8 0z" fill="D"/><path d="M34 54l-4 10M52 54l-4 10M70 54l-4 10" stroke="S" stroke-width="5" stroke-linecap="round"/>',
  mend: '<rect x="38" y="22" width="24" height="38" rx="5" fill="none" stroke="D" stroke-width="5"/><path d="M44 22c0-6 12-6 12 0M44 60h12" stroke="D" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 32c4 6-4 8 0 14 4-6-4-8 0-14z" fill="S"/><path d="M34 68h32" stroke="S" stroke-width="4" stroke-linecap="round"/>',
  dawn: '<path d="M24 58a26 26 0 0 1 52 0z" fill="D"/><path d="M50 16v10M26 26l7 7M74 26l-7 7" stroke="S" stroke-width="5" stroke-linecap="round"/><path d="M14 66h72" stroke="D" stroke-width="5" stroke-linecap="round"/>',
};

export function artSvg(def, className = 'card-art') {
  const element = ELEMENTS[def.element];
  const uid = `g${++svgUid}`;
  const emblem = (EMBLEMS[def.art] ?? EMBLEMS.imp)
    .replaceAll('fill="D"', `fill="${element.deep}"`)
    .replaceAll('stroke="D"', `stroke="${element.deep}"`)
    .replaceAll('fill="S"', `fill="${element.soft}"`)
    .replaceAll('stroke="S"', `stroke="${element.soft}"`);
  return `<svg class="${className}" viewBox="0 0 100 76" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<defs><linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${element.soft}"/><stop offset="1" stop-color="${element.color}"/>` +
    `</linearGradient></defs>` +
    `<rect width="100" height="76" fill="url(#${uid})"/>` +
    `<circle cx="50" cy="40" r="27" fill="#fff8ea" opacity=".28"/>` +
    emblem +
    `</svg>`;
}

// ------------------------------------------------------------------- lantern
export function lanternSvg(flame, accent) {
  const ratio = Math.max(0, Math.min(1, flame / MAX_FLAME));
  const flameH = 8 + ratio * 27;
  const flameW = 7.5 + ratio * 4;
  const glow = 0.3 + ratio * 0.7;
  return `<svg class="lantern-svg" viewBox="0 0 64 84" aria-hidden="true">` +
    `<circle cx="32" cy="44" r="27" fill="${accent}" opacity="${(glow * 0.22).toFixed(2)}"/>` +
    `<path d="M32 4v8" stroke="#d8cbb2" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M18 16h28l-3 8H21z" fill="#2b3a42"/>` +
    `<rect x="19" y="24" width="26" height="40" rx="7" fill="#12262e" stroke="#d8cbb2" stroke-width="2.4"/>` +
    `<path d="M32 ${64 - flameH}c${flameW} ${flameH * 0.45} ${flameW} ${flameH * 0.8} 0 ${flameH}` +
    `c-${flameW} ${-flameH * 0.2} -${flameW} ${-flameH * 0.55} 0 ${-flameH}z" fill="${accent}" opacity="${glow.toFixed(2)}"/>` +
    `<path d="M32 ${64 - flameH * 0.62}c4 ${flameH * 0.3} 4 ${flameH * 0.5} 0 ${flameH * 0.62}` +
    `c-4 ${-flameH * 0.12} -4 ${-flameH * 0.32} 0 ${-flameH * 0.62}z" fill="#fff3d6" opacity="${glow.toFixed(2)}"/>` +
    `<path d="M21 64h22l3 8H18z" fill="#2b3a42"/>` +
    `</svg>`;
}

function emberPips(ember, emberMax) {
  let pips = '';
  for (let i = 0; i < Math.max(emberMax, 1); i++) {
    pips += `<span class="pip${i < ember ? ' lit' : ''}"></span>`;
  }
  return `<span class="pips" role="img" aria-label="Ember ${ember} of ${emberMax}">${pips}</span>`;
}

// --------------------------------------------------------------------- cards
export function handCardHtml(def, index, ui) {
  const selected = ui.selectedHand === index;
  const affordable = def.cost <= ui.ember && ui.myTurn && !ui.busy;
  const classes = [
    'card', `el-${def.element}`,
    selected ? 'selected' : '',
    affordable ? 'affordable' : 'dimmed',
  ].join(' ');
  const stats = def.kind === 'creature'
    ? `<span class="stat atk" title="Attack">${def.attack}</span>` +
      `<span class="stat hp" title="Health">${def.health}</span>`
    : `<span class="stat spell-mark" title="Spell">✦</span>`;
  return `<article class="${classes}" data-action="hand" data-index="${index}" ` +
    `style="--tilt:${ui.tilt}deg" tabindex="-1" ` +
    `aria-label="${esc(def.name)}, cost ${def.cost}${def.kind === 'creature' ? `, ${def.attack} attack, ${def.health} health` : ', spell'}">` +
    `<span class="cost" title="Ember cost">${def.cost}</span>` +
    `<header class="card-head"><h3>${esc(def.name)}</h3>${elementGlyph(def.element, 17)}</header>` +
    artSvg(def) +
    `<p class="card-type">${ELEMENTS[def.element].label} · ${esc(keywordLine(def))}</p>` +
    `<p class="card-rules">${esc(rulesText(def))}</p>` +
    stats +
    `</article>`;
}

export function creatureHtml(creature, side, lane, ui) {
  if (!creature) {
    const targetable = ui.targetLanes.includes(lane) && side === 'player';
    return `<div class="slot empty${targetable ? ' targetable' : ''}" ` +
      `data-action="lane" data-side="${side}" data-lane="${lane}">` +
      `<span class="slot-mark">${['I', 'II', 'III'][lane]}</span></div>`;
  }
  const def = cardDef(creature.cardId);
  const hurt = creature.health < creature.maxHealth;
  const ready = side === 'player' && creature.ready && ui.myTurn && !ui.busy;
  const selected = ui.selectedLane === lane && side === 'player';
  const burnTarget = ui.burnTargets.includes(lane) && side === 'keeper';
  const classes = [
    'creature', `el-${creature.element}`,
    ready ? 'ready' : '',
    selected ? 'selected' : '',
    burnTarget ? 'targetable' : '',
    creature.justPlayed && !creature.ready ? 'summoning' : '',
    ui.shaking === `${side}:${lane}` ? 'shake' : '',
    ui.lunging === `${side}:${lane}` ? 'lunge' : '',
  ].join(' ');
  const keyword = creature.keywords.length
    ? `<span class="kw">${creature.keywords.map((k) => k[0].toUpperCase() + k.slice(1)).join(' · ')}</span>`
    : '';
  return `<article class="${classes}" data-action="creature" data-side="${side}" data-lane="${lane}" ` +
    `aria-label="${esc(creature.name)}, ${creature.attack} attack, ${creature.health} health${ready ? ', ready to strike' : ''}">` +
    artSvg(def, 'creature-art') +
    `<h3>${esc(creature.name)}</h3>` +
    keyword +
    `<span class="stat atk">${creature.attack}</span>` +
    `<span class="stat hp${hurt ? ' hurt' : ''}">${creature.health}</span>` +
    (ready ? '<span class="ready-tag">Strike</span>' : '') +
    `</article>`;
}

export function cardBackHtml(count) {
  let backs = '';
  for (let i = 0; i < count; i++) {
    const tilt = (i - (count - 1) / 2) * 3;
    backs += `<div class="card-back" style="--tilt:${tilt}deg" aria-hidden="true">` +
      `<svg viewBox="0 0 64 84"><rect x="3" y="3" width="58" height="78" rx="8" fill="none" stroke="#e8a04c" stroke-width="2"/>` +
      `<path d="M32 18c7 10 7 18 0 28-7-10-7-18 0-28z" fill="#e2703a"/>` +
      `<path d="M14 58c6-5 12-5 18 0s12 5 18 0" stroke="#2e8fa3" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      `</svg></div>`;
  }
  return `<div class="keeper-hand" role="img" aria-label="The Keeper holds ${count} cards">${backs}` +
    `<span class="hand-count">${count} in hand</span></div>`;
}

// --------------------------------------------------------------------- table
function lanternPanelHtml(game, side, ui) {
  const s = game.sides[side];
  const isKeeper = side === 'keeper';
  const accent = isKeeper ? '#e2703a' : '#e8a04c';
  const burnTarget = isKeeper && ui.burnLantern;
  const mendTarget = !isKeeper && ui.mendTarget;
  const classes = [
    'lantern-panel', isKeeper ? 'keeper' : 'player',
    burnTarget || mendTarget ? 'targetable' : '',
    ui.shaking === `${side}:lantern` ? 'shake' : '',
    game.turn === side && !game.over ? 'active-turn' : '',
  ].join(' ');
  return `<section class="${classes}" data-action="lantern" data-side="${side}" ` +
    `aria-label="${isKeeper ? 'The Keeper' : 'Your'} lantern, ${s.flame} Flame">` +
    lanternSvg(s.flame, accent) +
    `<div class="lantern-meta">` +
    `<span class="lantern-name">${isKeeper ? 'THE KEEPER' : 'YOUR LANTERN'}</span>` +
    `<span class="flame-num">${Math.max(0, s.flame)}<small> Flame</small></span>` +
    `<span class="ember-row">${emberPips(s.ember, s.emberMax)}<small>${s.ember}/${s.emberMax} Ember</small></span>` +
    `<span class="deck-count">${s.deck.length} in deck</span>` +
    `</div></section>`;
}

export function tableHtml(game, ui) {
  const keeperLanes = [];
  const playerLanes = [];
  for (let lane = 0; lane < LANES; lane++) {
    keeperLanes.push(creatureHtml(game.sides.keeper.lanes[lane], 'keeper', lane, ui));
    playerLanes.push(creatureHtml(game.sides.player.lanes[lane], 'player', lane, ui));
  }
  const hand = game.sides.player.hand.map((id, index) => {
    const count = game.sides.player.hand.length;
    const tilt = count > 1 ? (index - (count - 1) / 2) * 2.2 : 0;
    return handCardHtml(cardDef(id), index, { ...ui, tilt });
  }).join('');
  const logLines = ui.log.slice(-3)
    .map((line) => `<li>${esc(line)}</li>`).join('');

  return `
  <div class="keeper-zone">
    ${lanternPanelHtml(game, 'keeper', ui)}
    ${cardBackHtml(game.sides.keeper.hand.length)}
    <div class="keeper-note">
      <span class="note-title">${game.difficulty === 'storm' ? 'Storm Keeper' : 'Calm Keeper'}</span>
      <span class="note-sub">${ui.keeperThinking ? 'The Keeper is choosing…' : 'Guard the light. Take theirs.'}</span>
    </div>
  </div>
  <div class="lanes keeper-lanes">${keeperLanes.join('')}</div>
  <div class="river">
    <span class="river-line"></span>
    <p class="hint" role="status">${esc(ui.hint)}</p>
    <span class="river-line"></span>
  </div>
  <div class="lanes player-lanes">${playerLanes.join('')}</div>
  <div class="player-zone">
    ${lanternPanelHtml(game, 'player', ui)}
    <div class="hand" aria-label="Your hand">${hand || '<p class="hand-empty">Your hand is empty.</p>'}</div>
    <div class="turn-box">
      <button class="end-turn" data-action="end-turn" ${ui.myTurn && !ui.busy ? '' : 'disabled'}>
        End Turn<span>Enter ↵</span>
      </button>
      <ul class="log" aria-label="Recent events">${logLines}</ul>
    </div>
  </div>`;
}

export function topbarHtml(game, ui) {
  const turnLabel = game.over
    ? (game.winner === 'player' ? 'The Keeper’s lantern is dark' : 'Your lantern is dark')
    : game.turn === 'player' ? 'Your turn' : 'Keeper’s turn';
  return `
  <div class="brand"><span class="brand-mark">◆</span> EMBER <em>&amp;</em> TIDE</div>
  <div class="broadcast" role="status">
    <span class="bc-side keeper">KEEPER <strong>${Math.max(0, game.sides.keeper.flame)}</strong></span>
    <span class="bc-mid">ROUND ${game.round} · ${turnLabel.toUpperCase()}</span>
    <span class="bc-side player">YOU <strong>${Math.max(0, game.sides.player.flame)}</strong></span>
  </div>
  <div class="top-actions">
    <button data-action="sound" aria-label="Toggle sound">${ui.muted ? 'Sound off' : 'Sound on'}</button>
    <button data-action="help">How to play</button>
    <button data-action="restart">Restart</button>
  </div>`;
}
