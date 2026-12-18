// EMBER & TIDE — controller.
//
// Owns the screen state (title / duel / ending), translates clicks and
// keys into engine calls, paces the Keeper's turn so its thinking is
// visible, and turns engine events into animation, sound and log lines.
// All rules live in engine.js; all drawing lives in render.js.

import { cardDef } from './cards.js';
import {
  aiNextAction, applyAiAction, attack, attackTarget, createGame,
  endTurn, guardLane, playCard,
} from './engine.js';
import { handCardHtml, lanternSvg, tableHtml, topbarHtml } from './render.js';
import { initAudio, isMuted, setMuted, sfx } from './audio.js';
import { shotState } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed') ?? 7);

const els = {
  topbar: document.getElementById('topbar'),
  table: document.getElementById('table'),
  title: document.getElementById('title-screen'),
  end: document.getElementById('end-screen'),
  help: document.getElementById('help-screen'),
  floaters: document.getElementById('floaters'),
  status: document.getElementById('status'),
};

const state = {
  screen: 'title',
  difficulty: 'calm',
  game: null,
  gameId: 0,
  ui: freshUi(),
};

function freshUi() {
  return {
    selectedHand: null,
    selectedLane: null,
    hint: '',
    log: [],
    busy: false,
    keeperThinking: false,
    shaking: null,
    lunging: null,
    muted: isMuted(),
  };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const laneName = (lane) => ['I', 'II', 'III'][lane];

// ------------------------------------------------------------------ derived
function derivedUi() {
  const game = state.game;
  const ui = { ...state.ui };
  ui.myTurn = Boolean(game) && !game.over && game.turn === 'player' && state.screen === 'game';
  ui.ember = game ? game.sides.player.ember : 0;
  ui.targetLanes = [];
  ui.burnTargets = [];
  ui.burnLantern = false;
  ui.mendTarget = false;
  if (game && ui.myTurn && !ui.busy && ui.selectedHand !== null) {
    const def = cardDef(game.sides.player.hand[ui.selectedHand]);
    if (def.kind === 'creature') {
      ui.targetLanes = [0, 1, 2].filter((lane) => !game.sides.player.lanes[lane]);
    } else if (def.spell === 'burn') {
      ui.burnTargets = [0, 1, 2].filter((lane) => game.sides.keeper.lanes[lane]);
      ui.burnLantern = true;
    } else if (def.spell === 'mend') {
      ui.mendTarget = true;
    }
  }
  return ui;
}

function defaultHint() {
  const game = state.game;
  if (!game) return '';
  if (game.over) {
    return game.winner === 'player'
      ? 'The Keeper’s lantern is dark. The tide is yours.'
      : 'Your lantern is dark. The Keeper keeps the shore.';
  }
  if (game.turn === 'keeper') return 'The Keeper studies the lanes…';
  const ui = state.ui;
  if (ui.selectedLane !== null) {
    const attacker = game.sides.player.lanes[ui.selectedLane];
    const target = attackTarget(game, 'player', ui.selectedLane);
    const what = target.kind === 'lantern'
      ? 'the Keeper’s lantern'
      : `${target.creature.name}${target.intercepted ? ' (Guard intercepts)' : ''}`;
    return `${attacker.name} will strike ${what} for ${attacker.attack}. Click again to strike, Esc to hold.`;
  }
  if (ui.selectedHand !== null) {
    const def = cardDef(game.sides.player.hand[ui.selectedHand]);
    if (def.kind === 'creature') return `Choose a lane for ${def.name} (keys Q W E work too).`;
    if (def.spell === 'burn') return 'Choose a target for Scorching Gust — a creature or the lantern.';
    if (def.spell === 'mend') return 'Click your lantern to mend it.';
    return `Click ${def.name} again to cast it.`;
  }
  const ready = game.sides.player.lanes.some((c) => c && c.ready && c.attack > 0);
  const playable = game.sides.player.hand.some((id) => cardDef(id).cost <= game.sides.player.ember);
  if (ready && playable) return 'Play a card, or click a glowing creature to strike.';
  if (ready) return 'Your creatures glow — click one to strike.';
  if (playable) return 'Select a card from your hand (keys 1–7).';
  return 'Nothing left to play — end your turn.';
}

// ------------------------------------------------------------------- render
function render() {
  if (!state.game) return;
  const ui = derivedUi();
  if (!state.ui.hintLocked) ui.hint = defaultHint();
  else ui.hint = state.ui.hint;
  els.topbar.innerHTML = topbarHtml(state.game, ui);
  els.table.innerHTML = tableHtml(state.game, ui);
  els.status.textContent = ui.hint;
}

function setHint(text) {
  state.ui.hint = text;
  state.ui.hintLocked = Boolean(text);
}

function pushLog(line) {
  state.ui.log.push(line);
  if (state.ui.log.length > 24) state.ui.log.splice(0, state.ui.log.length - 24);
}

function floater(text, selector, cls = '') {
  const anchor = document.querySelector(selector);
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height / 2}px`;
  els.floaters.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function banner(text) {
  const el = document.createElement('div');
  el.className = 'banner';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

// ------------------------------------------------------------- event → juice
function describeEvent(event) {
  const who = event.side === 'player' ? 'You' : 'The Keeper';
  switch (event.type) {
    case 'play': return `${who} played ${event.name} in lane ${laneName(event.lane)}.`;
    case 'spell': return `${who} cast ${event.name}.`;
    case 'attack':
      return event.targetKind === 'lantern'
        ? `${event.name} strikes the lantern for ${event.amount}.`
        : `${event.name} strikes ${event.intercepted ? 'the Guard ' : ''}in lane ${laneName(event.targetLane)} for ${event.amount}.`;
    case 'death': return `${event.name} falls.`;
    case 'lanternDamage':
      return `${event.side === 'player' ? 'Your' : 'The Keeper’s'} lantern takes ${event.amount} — ${Math.max(0, event.flameAfter)} Flame left.`;
    case 'heal': return `${event.side === 'player' ? 'Your' : 'The Keeper’s'} lantern mends ${event.amount}.`;
    case 'fatigue': return `${who} reached for an empty deck — ${event.amount} Flame gutters.`;
    case 'handfull': return `${who} could not hold another card.`;
    default: return null;
  }
}

function juice(events) {
  for (const event of events) {
    const line = describeEvent(event);
    if (line) pushLog(line);
    if (event.type === 'play') sfx.play();
    if (event.type === 'spell') sfx.spell();
    if (event.type === 'attack') {
      sfx.attack();
      state.ui.lunging = `${event.side}:${event.lane}`;
    }
    if (event.type === 'damage') {
      sfx.hurt();
      state.ui.shaking = `${event.side}:${event.lane}`;
      floater(`−${event.amount}`, `.creature[data-side="${event.side}"][data-lane="${event.lane}"]`);
    }
    if (event.type === 'death') sfx.death();
    if (event.type === 'lanternDamage') {
      sfx.lanternHit();
      state.ui.shaking = `${event.side}:lantern`;
      floater(`−${event.amount}`, `.lantern-panel[data-side="${event.side}"]`);
    }
    if (event.type === 'heal') {
      sfx.heal();
      floater(`+${event.amount}`, `.lantern-panel[data-side="${event.side}"]`, 'heal');
    }
    if (event.type === 'draw' && event.side === 'player') sfx.draw();
  }
  setTimeout(() => {
    state.ui.shaking = null;
    state.ui.lunging = null;
  }, 460);
}

// -------------------------------------------------------------------- flow
function startGame(difficulty, seed = Math.floor(Math.random() * 1e9)) {
  state.difficulty = difficulty;
  state.game = createGame({ seed, difficulty });
  state.gameId += 1;
  state.ui = freshUi();
  state.screen = 'game';
  els.title.hidden = true;
  els.end.hidden = true;
  pushLog(difficulty === 'storm'
    ? 'The Storm Keeper lights its lantern. Its Ember runs ahead of yours.'
    : 'The Keeper lights its lantern. Yours answers.');
  pushLog('Round 1 — you hold 1 Ember. Spend it well.');
  render();
  banner('Your turn');
  sfx.turn();
}

function showTitle() {
  state.screen = 'title';
  state.gameId += 1;
  els.end.hidden = true;
  els.title.hidden = false;
  buildTitle();
}

function showEnd() {
  const game = state.game;
  const won = game.winner === 'player';
  const stats = game.sides.player.stats;
  els.end.innerHTML = `
    <div class="panel" role="dialog" aria-label="${won ? 'Victory' : 'Defeat'}">
      ${lanternSvg(won ? game.sides.player.flame : 0, won ? '#e8a04c' : '#5a6a72')}
      <p class="panel-kicker">${won ? 'Victory' : 'Defeat'} · ${game.difficulty === 'storm' ? 'Storm' : 'Calm'} Keeper</p>
      <h2>${won ? 'The tide is yours' : 'The shore goes dark'}</h2>
      <p class="panel-lede">${won
        ? 'The Keeper’s lantern gutters and goes out. Across the water, yours burns on — ember bright, tide calm, the duel decided.'
        : 'Your lantern gutters and goes out. The Keeper bows, relights the shore, and waits for you to try the lanes again.'}</p>
      <div class="stat-grid">
        <div><strong>${game.round}</strong><span>Rounds</span></div>
        <div><strong>${stats.damageDealt}</strong><span>Damage dealt</span></div>
        <div><strong>${stats.played}</strong><span>Cards played</span></div>
        <div><strong>${Math.max(0, game.sides.player.flame)}</strong><span>Flame left</span></div>
      </div>
      <div class="panel-actions">
        <button class="primary" data-action="play-again">Play again</button>
        <button data-action="to-title">Change difficulty</button>
      </div>
    </div>`;
  els.end.hidden = false;
  if (won) sfx.win(); else sfx.lose();
}

function afterAction(events) {
  juice(events);
  render();
  // Floaters need the fresh DOM, so re-fire the visual ones post-render.
  for (const event of events) {
    if (event.type === 'damage') {
      floater(`−${event.amount}`, `.creature[data-side="${event.side}"][data-lane="${event.lane}"]`);
    }
    if (event.type === 'lanternDamage') {
      floater(`−${event.amount}`, `.lantern-panel[data-side="${event.side}"]`);
    }
    if (event.type === 'heal') {
      floater(`+${event.amount}`, `.lantern-panel[data-side="${event.side}"]`, 'heal');
    }
  }
  if (state.game.over) {
    state.ui.busy = false;
    state.ui.keeperThinking = false;
    render();
    setTimeout(showEnd, shot ? 0 : 900);
  }
}

async function keeperTurn(gameId) {
  const game = state.game;
  state.ui.busy = true;
  state.ui.keeperThinking = true;
  render();
  await wait(650);
  while (gameId === state.gameId && !game.over && game.turn === 'keeper') {
    const action = aiNextAction(game, 'keeper');
    if (!action) break;
    const result = applyAiAction(game, 'keeper', action);
    if (!result.ok) break;
    afterAction(result.events);
    if (action.kind === 'end') break;
    await wait(action.kind === 'attack' ? 820 : 760);
    state.ui.keeperThinking = true;
    render();
    await wait(240);
  }
  if (gameId !== state.gameId || game.over) return;
  state.ui.busy = false;
  state.ui.keeperThinking = false;
  pushLog(`Round ${game.round} — your Ember refills to ${game.sides.player.emberMax}.`);
  render();
  banner('Your turn');
  sfx.turn();
}

function playerEndTurn() {
  const game = state.game;
  if (!game || game.over || game.turn !== 'player' || state.ui.busy) return;
  state.ui.selectedHand = null;
  state.ui.selectedLane = null;
  setHint('');
  const result = endTurn(game, 'player');
  if (!result.ok) return;
  sfx.keeperTurn();
  banner('Keeper’s turn');
  afterAction(result.events);
  if (!game.over) keeperTurn(state.gameId);
}

// ------------------------------------------------------------- player input
function selectHand(index) {
  const game = state.game;
  if (!game || game.over || game.turn !== 'player' || state.ui.busy) return;
  const id = game.sides.player.hand[index];
  if (!id) return;
  const def = cardDef(id);
  if (state.ui.selectedHand === index) {
    // Clicking a selected no-target spell casts it.
    if (def.kind === 'spell' && (def.spell === 'draw' || def.spell === 'rain')) {
      castSelected(null);
    } else {
      state.ui.selectedHand = null;
      setHint('');
      render();
    }
    return;
  }
  if (def.cost > game.sides.player.ember) {
    sfx.error();
    setHint(`${def.name} costs ${def.cost} Ember — you hold ${game.sides.player.ember}.`);
    render();
    return;
  }
  state.ui.selectedHand = index;
  state.ui.selectedLane = null;
  setHint('');
  sfx.select();
  render();
}

function castSelected(target) {
  const game = state.game;
  const index = state.ui.selectedHand;
  if (index === null) return;
  const result = playCard(game, 'player', index, target);
  if (!result.ok) {
    sfx.error();
    setHint(`That will not work: ${result.reason}.`);
    render();
    return;
  }
  state.ui.selectedHand = null;
  setHint('');
  afterAction(result.events);
}

function clickLane(side, lane) {
  const game = state.game;
  if (!game || game.over || game.turn !== 'player' || state.ui.busy) return;
  if (side === 'player' && state.ui.selectedHand !== null) {
    const def = cardDef(game.sides.player.hand[state.ui.selectedHand]);
    if (def.kind === 'creature' && !game.sides.player.lanes[lane]) {
      castSelected({ lane });
      return;
    }
  }
  if (side === 'keeper' && state.ui.selectedLane !== null) {
    strike(state.ui.selectedLane);
    return;
  }
  if (side === 'keeper' && state.ui.selectedHand !== null) {
    const def = cardDef(game.sides.player.hand[state.ui.selectedHand]);
    if (def.spell === 'burn' && game.sides.keeper.lanes[lane]) {
      castSelected({ kind: 'creature', lane });
    }
  }
}

function clickCreature(side, lane) {
  const game = state.game;
  if (!game || game.over || game.turn !== 'player' || state.ui.busy) return;
  if (side === 'keeper') {
    if (state.ui.selectedHand !== null) {
      const def = cardDef(game.sides.player.hand[state.ui.selectedHand]);
      if (def.spell === 'burn') {
        castSelected({ kind: 'creature', lane });
        return;
      }
    }
    if (state.ui.selectedLane !== null) strike(state.ui.selectedLane);
    return;
  }
  const creature = game.sides.player.lanes[lane];
  if (!creature) return;
  if (state.ui.selectedLane === lane) {
    strike(lane);
    return;
  }
  if (!creature.ready || creature.attack <= 0) {
    sfx.error();
    setHint(creature.attack <= 0
      ? `${creature.name} cannot strike — it holds its lane.`
      : `${creature.name} is still gathering itself. It strikes next turn.`);
    render();
    return;
  }
  state.ui.selectedLane = lane;
  state.ui.selectedHand = null;
  setHint('');
  sfx.select();
  render();
}

function strike(lane) {
  const game = state.game;
  const result = attack(game, 'player', lane);
  state.ui.selectedLane = null;
  setHint('');
  if (!result.ok) {
    sfx.error();
    setHint(`That strike will not land: ${result.reason}.`);
    render();
    return;
  }
  afterAction(result.events);
}

function clickLantern(side) {
  const game = state.game;
  if (!game || game.over || game.turn !== 'player' || state.ui.busy) return;
  if (state.ui.selectedHand !== null) {
    const def = cardDef(game.sides.player.hand[state.ui.selectedHand]);
    if (side === 'keeper' && def.spell === 'burn') {
      castSelected({ kind: 'lantern' });
      return;
    }
    if (side === 'player' && def.spell === 'mend') {
      castSelected(null);
      return;
    }
  }
  if (side === 'keeper' && state.ui.selectedLane !== null) {
    strike(state.ui.selectedLane);
    return;
  }
  if (side === 'keeper') {
    const guard = guardLane(game, 'keeper');
    setHint(guard !== -1
      ? `A Guard stands in lane ${laneName(guard)} — it must fall before the lantern can be struck.`
      : 'Strike the lantern by sending a creature down an empty lane.');
    render();
  }
}

// -------------------------------------------------------------------- title
function buildTitle() {
  const heroUi = { selectedHand: null, ember: 99, myTurn: false, busy: true, tilt: 0 };
  const heroes = ['pyrestag', 'brineleviathan', 'grovewarden']
    .map((id, i) => handCardHtml(cardDef(id), i, heroUi))
    .join('');
  els.title.innerHTML = `
  <div class="title-inner">
    <div>
      <p class="title-kicker">A lane duel of lanterns</p>
      <h1>EMBER <span class="amp">&amp;</span><br><span class="tide-word">TIDE</span></h1>
      <p class="title-sub">Duel of the Two Lanterns</p>
      <p class="title-lede">Two lanterns burn across dark water — <strong>yours, and the Keeper’s</strong>.
        Spend Ember to call creatures into three lanes, strike across the water,
        and gutter the Keeper’s <strong>20 Flame</strong> before yours goes dark.</p>
      <div class="difficulty" role="group" aria-label="Difficulty">
        <button data-action="difficulty" data-value="calm" class="${state.difficulty === 'calm' ? 'active' : ''}">
          Calm<small>a fair, forgiving Keeper</small>
        </button>
        <button data-action="difficulty" data-value="storm" class="${state.difficulty === 'storm' ? 'active' : ''}">
          Storm<small>Ember ahead, no mistakes</small>
        </button>
      </div>
      <div class="begin-row">
        <button class="begin" data-action="begin">Light your lantern</button>
        <p class="begin-note">Mouse or keys 1–7 to select, Enter to end your turn. A duel runs three to six minutes.</p>
      </div>
    </div>
    <div class="hero-cards" aria-hidden="true">
      ${heroes}
      <div class="hero-lanterns">${lanternSvg(20, '#e8a04c')}${lanternSvg(20, '#e2703a')}</div>
    </div>
    <div class="rules-strip">
      <div class="rule-chip"><h4>Three lanes</h4><p>A creature strikes across its lane — or the lantern itself, if that lane stands empty.</p></div>
      <div class="rule-chip"><h4>Ember grows</h4><p>Your energy refills each turn and its cap rises 1 → 6. Hand of five, deck of thirty.</p></div>
      <div class="rule-chip"><h4>Keywords</h4><p><strong>Guard</strong> intercepts · <strong>Swift</strong> strikes at once · <strong>Drain</strong> mends · <strong>Spark</strong> burns on arrival.</p></div>
      <div class="rule-chip"><h4>Survivors answer</h4><p>A defender that lives through your blow strikes back. Clean kills are rewarded.</p></div>
    </div>
  </div>`;
}

// -------------------------------------------------------------------- events
document.addEventListener('pointerdown', () => initAudio(), { once: false });
document.addEventListener('keydown', () => initAudio(), { once: false });

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'difficulty') {
    state.difficulty = el.dataset.value;
    sfx.click();
    buildTitle();
  } else if (action === 'begin') {
    sfx.click();
    startGame(state.difficulty);
  } else if (action === 'play-again') {
    sfx.click();
    startGame(state.difficulty);
  } else if (action === 'to-title') {
    sfx.click();
    showTitle();
  } else if (action === 'restart') {
    if (state.screen === 'game') {
      sfx.click();
      startGame(state.difficulty);
    }
  } else if (action === 'sound') {
    state.ui.muted = setMuted(!isMuted());
    render();
  } else if (action === 'help') {
    els.help.hidden = false;
    sfx.click();
  } else if (action === 'close-help') {
    els.help.hidden = true;
    sfx.click();
  } else if (action === 'hand') {
    if (state.screen === 'game') selectHand(Number(el.dataset.index));
  } else if (action === 'lane') {
    clickLane(el.dataset.side, Number(el.dataset.lane));
  } else if (action === 'creature') {
    clickCreature(el.dataset.side, Number(el.dataset.lane));
  } else if (action === 'lantern') {
    clickLantern(el.dataset.side);
  } else if (action === 'end-turn') {
    playerEndTurn();
  }
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'escape') {
    if (!els.help.hidden) els.help.hidden = true;
    state.ui.selectedHand = null;
    state.ui.selectedLane = null;
    setHint('');
    if (state.screen === 'game') render();
    return;
  }
  if (key === 'm') {
    state.ui.muted = setMuted(!isMuted());
    if (state.screen === 'game') render();
    return;
  }
  if (key === 'h') {
    els.help.hidden = !els.help.hidden;
    return;
  }
  if (state.screen === 'title') {
    if (key === 'enter') startGame(state.difficulty);
    if (key === 'c') { state.difficulty = 'calm'; buildTitle(); }
    if (key === 's') { state.difficulty = 'storm'; buildTitle(); }
    return;
  }
  if (!els.end.hidden) {
    if (key === 'enter' || key === 'r') startGame(state.difficulty);
    return;
  }
  if (key >= '1' && key <= '7') selectHand(Number(key) - 1);
  else if (key === 'enter') playerEndTurn();
  else if (key === 'q' || key === 'w' || key === 'e') {
    const lane = { q: 0, w: 1, e: 2 }[key];
    if (state.ui.selectedHand !== null) clickLane('player', lane);
    else clickCreature('player', lane);
  }
});

// ---------------------------------------------------------------------- boot
if (shot) {
  document.body.classList.add('shot');
  if (shot === 'title') {
    // A quiet table behind the title so nothing flashes unstyled.
    state.game = createGame({ seed: seedParam, difficulty: 'calm' });
    render();
    showTitle();
  } else {
    const frozen = shotState(shot, seedParam);
    state.game = frozen.game;
    state.ui = { ...freshUi(), ...frozen.ui, hintLocked: true };
    state.screen = 'game';
    els.title.hidden = true;
    render();
    if (state.game.over) showEnd();
  }
} else {
  state.game = createGame({ seed: seedParam, difficulty: 'calm' });
  render();
  showTitle();
}
