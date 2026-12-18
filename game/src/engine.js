// EMBER & TIDE — the duel engine.
//
// Pure logic, no DOM, no timers, no audio: the browser controller
// (main.js) and the Node simulation harness (tools/simulate.mjs) both drive
// the game through this file, so the rules tested headlessly are exactly
// the rules a player meets. Every mutating call returns a list of events;
// the controller turns events into animation, sound and log lines, while
// the harness simply counts them.
//
// The duel, in brief:
//   * Each duelist guards a lantern with 20 Flame. At 0, it goes dark.
//   * Ember is energy: it refills each turn and its cap grows 1 → 6.
//   * A 30-card deck, a hand of 5, one draw at the start of your turn.
//   * Three lanes. A creature occupies one lane on your side and strikes
//     the creature across from it, or the opposing lantern if that lane is
//     empty — unless a Guard stands anywhere on the defending side, in
//     which case the Guard must be struck first.
//   * The defender strikes back with its attack — if it survives the blow.
//   * An empty deck bites: each failed draw costs escalating Flame, so
//     every duel ends.

import { CARDS, DECK_RECIPE, cardDef } from './cards.js';

export const LANES = 3;
export const START_FLAME = 20;
export const MAX_FLAME = 20;
export const HAND_START = 5;
export const HAND_MAX = 7;
export const EMBER_CAP = 6;

// ------------------------------------------------------------------ random
// mulberry32: tiny, fast, and seedable, which is what makes the screenshot
// states and the simulation harness reproducible.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ------------------------------------------------------------------- state
let nextUid = 1;

function freshSide(name, rng) {
  const deckIds = [];
  for (const [id, count] of DECK_RECIPE) {
    for (let i = 0; i < count; i++) deckIds.push(id);
  }
  return {
    name,
    flame: START_FLAME,
    ember: 0,
    emberMax: 0,
    deck: shuffle(deckIds, rng),
    hand: [],
    lanes: [null, null, null],
    fatigue: 0,
    stats: { played: 0, damageDealt: 0, creaturesLost: 0, spellsCast: 0 },
  };
}

// difficulty: 'calm' | 'storm'. Storm does not inflate the Keeper's Flame;
// instead its Ember cap runs one step ahead and its heuristic never makes
// the small deliberate mistakes Calm allows itself.
export function createGame({ seed = 1, difficulty = 'calm' } = {}) {
  const rng = makeRng(seed);
  const game = {
    seed,
    difficulty,
    rng,
    round: 1,
    turn: 'player',
    over: false,
    winner: null,
    sides: {
      player: freshSide('You', rng),
      keeper: freshSide('The Keeper', rng),
    },
    log: [],
  };
  for (let i = 0; i < HAND_START; i++) {
    drawCard(game, 'player', []);
    drawCard(game, 'keeper', []);
  }
  beginTurn(game, 'player', { firstTurn: true });
  return game;
}

export function other(side) {
  return side === 'player' ? 'keeper' : 'player';
}

export function emberCapFor(game, side) {
  const ahead = side === 'keeper' && game.difficulty === 'storm' ? 1 : 0;
  return Math.min(EMBER_CAP, game.round + ahead);
}

function drawCard(game, side, events) {
  const s = game.sides[side];
  if (s.hand.length >= HAND_MAX) {
    events.push({ type: 'handfull', side });
    return null;
  }
  if (s.deck.length === 0) {
    s.fatigue += 1;
    s.flame -= s.fatigue;
    events.push({ type: 'fatigue', side, amount: s.fatigue });
    checkEnd(game, events);
    return null;
  }
  const id = s.deck.pop();
  s.hand.push(id);
  events.push({ type: 'draw', side, cardId: id });
  return id;
}

export function beginTurn(game, side, { firstTurn = false } = {}) {
  const events = [];
  const s = game.sides[side];
  game.turn = side;
  s.emberMax = emberCapFor(game, side);
  s.ember = s.emberMax;
  for (const creature of s.lanes) {
    if (creature) creature.ready = true;
  }
  if (!firstTurn) drawCard(game, side, events);
  events.push({ type: 'turn', side, round: game.round, ember: s.ember });
  return events;
}

// ---------------------------------------------------------------- creatures
export function spawnCreature(def, { ready = false, damage = 0 } = {}) {
  return {
    uid: nextUid++,
    cardId: def.id,
    name: def.name,
    element: def.element,
    art: def.art,
    attack: def.attack,
    health: def.health - damage,
    maxHealth: def.health,
    keywords: def.keywords.slice(),
    ready,
    justPlayed: !ready,
  };
}

export function hasKeyword(creature, keyword) {
  return creature !== null && creature.keywords.includes(keyword);
}

// The lane a Guard forces attackers into, or -1 when no Guard stands.
export function guardLane(game, defendingSide) {
  const lanes = game.sides[defendingSide].lanes;
  for (let i = 0; i < LANES; i++) {
    if (hasKeyword(lanes[i], 'guard')) return i;
  }
  return -1;
}

// Where an attack from `lane` actually lands: the creature across the
// lane, the Guard that intercepts, or the lantern itself.
export function attackTarget(game, attackingSide, lane) {
  const defending = other(attackingSide);
  const across = game.sides[defending].lanes[lane];
  if (across) return { kind: 'creature', side: defending, lane, creature: across, intercepted: false };
  const guard = guardLane(game, defending);
  if (guard !== -1) {
    return {
      kind: 'creature', side: defending, lane: guard,
      creature: game.sides[defending].lanes[guard], intercepted: true,
    };
  }
  return { kind: 'lantern', side: defending, lane, intercepted: false };
}

function checkEnd(game, events) {
  if (game.over) return;
  const playerDown = game.sides.player.flame <= 0;
  const keeperDown = game.sides.keeper.flame <= 0;
  if (!playerDown && !keeperDown) return;
  game.over = true;
  // Simultaneous darkness goes to the duelist who did not just act: the
  // defender's lantern is checked last, which rewards the attacker.
  game.winner = keeperDown && !playerDown ? 'player'
    : playerDown && !keeperDown ? 'keeper'
    : other(game.turn);
  events.push({ type: 'end', winner: game.winner });
}

function damageCreature(game, side, lane, amount, events, source) {
  const creature = game.sides[side].lanes[lane];
  if (!creature || amount <= 0) return 0;
  creature.health -= amount;
  events.push({
    type: 'damage', side, lane, amount, source,
    name: creature.name, healthAfter: creature.health,
  });
  if (creature.health <= 0) {
    game.sides[side].lanes[lane] = null;
    game.sides[side].stats.creaturesLost += 1;
    events.push({ type: 'death', side, lane, name: creature.name, cardId: creature.cardId });
  }
  return amount;
}

function damageLantern(game, side, amount, events, source) {
  if (amount <= 0) return 0;
  game.sides[side].flame -= amount;
  events.push({ type: 'lanternDamage', side, amount, source, flameAfter: game.sides[side].flame });
  checkEnd(game, events);
  return amount;
}

function healLantern(game, side, amount, events, source) {
  const s = game.sides[side];
  const healed = Math.min(amount, MAX_FLAME - s.flame);
  if (healed <= 0) return 0;
  s.flame += healed;
  events.push({ type: 'heal', side, amount: healed, source, flameAfter: s.flame });
  return healed;
}

// ------------------------------------------------------------------- plays
export function canAfford(game, side, handIndex) {
  const id = game.sides[side].hand[handIndex];
  if (!id) return false;
  return cardDef(id).cost <= game.sides[side].ember;
}

// target: for a creature, { lane }; for burn, { kind:'creature', lane } or
// { kind:'lantern' }; for mend/draw/rain, null.
export function playCard(game, side, handIndex, target = null) {
  const events = [];
  if (game.over || game.turn !== side) return { ok: false, reason: 'not your turn', events };
  const s = game.sides[side];
  const id = s.hand[handIndex];
  if (!id) return { ok: false, reason: 'no such card', events };
  const def = cardDef(id);
  if (def.cost > s.ember) return { ok: false, reason: 'not enough Ember', events };

  if (def.kind === 'creature') {
    const lane = target?.lane;
    if (lane === undefined || lane < 0 || lane >= LANES) return { ok: false, reason: 'choose a lane', events };
    if (s.lanes[lane]) return { ok: false, reason: 'lane occupied', events };
    s.ember -= def.cost;
    s.hand.splice(handIndex, 1);
    const creature = spawnCreature(def, { ready: def.keywords.includes('swift') });
    s.lanes[lane] = creature;
    s.stats.played += 1;
    events.push({ type: 'play', side, lane, cardId: id, name: def.name, cost: def.cost });
    if (def.keywords.includes('spark')) {
      const foe = other(side);
      const across = game.sides[foe].lanes[lane];
      if (across) {
        s.stats.damageDealt += damageCreature(game, foe, lane, def.spark, events, def.name);
      } else {
        s.stats.damageDealt += damageLantern(game, foe, def.spark, events, def.name);
      }
    }
    return { ok: true, events };
  }

  // Spells.
  const foe = other(side);
  if (def.spell === 'burn') {
    if (!target) return { ok: false, reason: 'choose a target', events };
    if (target.kind === 'creature' && !game.sides[foe].lanes[target.lane]) {
      return { ok: false, reason: 'no creature there', events };
    }
  }
  s.ember -= def.cost;
  s.hand.splice(handIndex, 1);
  s.stats.played += 1;
  s.stats.spellsCast += 1;
  events.push({ type: 'spell', side, cardId: id, name: def.name, cost: def.cost, spell: def.spell });
  if (def.spell === 'burn') {
    if (target.kind === 'lantern') {
      s.stats.damageDealt += damageLantern(game, foe, def.amount, events, def.name);
    } else {
      s.stats.damageDealt += damageCreature(game, foe, target.lane, def.amount, events, def.name);
    }
  } else if (def.spell === 'rain') {
    for (let lane = 0; lane < LANES; lane++) {
      if (game.sides[foe].lanes[lane]) {
        s.stats.damageDealt += damageCreature(game, foe, lane, def.amount, events, def.name);
      }
    }
  } else if (def.spell === 'mend') {
    healLantern(game, side, def.amount, events, def.name);
  } else if (def.spell === 'draw') {
    for (let i = 0; i < def.amount; i++) drawCard(game, side, events);
  }
  checkEnd(game, events);
  return { ok: true, events };
}

// ------------------------------------------------------------------ combat
export function attack(game, side, lane) {
  const events = [];
  if (game.over || game.turn !== side) return { ok: false, reason: 'not your turn', events };
  const s = game.sides[side];
  const attacker = s.lanes[lane];
  if (!attacker) return { ok: false, reason: 'no creature in that lane', events };
  if (!attacker.ready) return { ok: false, reason: 'not ready to strike', events };
  if (attacker.attack <= 0) return { ok: false, reason: 'cannot strike', events };

  attacker.ready = false;
  attacker.justPlayed = false;
  const target = attackTarget(game, side, lane);
  events.push({
    type: 'attack', side, lane, name: attacker.name, amount: attacker.attack,
    targetKind: target.kind, targetLane: target.lane, intercepted: target.intercepted,
  });

  let dealt = 0;
  if (target.kind === 'lantern') {
    dealt = damageLantern(game, target.side, attacker.attack, events, attacker.name);
  } else {
    dealt = damageCreature(game, target.side, target.lane, attacker.attack, events, attacker.name);
    // The defender strikes back only if it survives the blow. That single
    // rule is the tempo of the whole game: striking first matters, a clean
    // kill is rewarded, and lanes change hands instead of grinding to a
    // stalemate — while a defender tough enough to live still punishes
    // the attacker, so trading remains a real decision.
    const defenderAttack = target.creature.attack;
    if (target.creature.health > 0 && defenderAttack > 0) {
      damageCreature(game, side, lane, defenderAttack, events, target.creature.name);
    }
  }
  s.stats.damageDealt += dealt;
  if (attacker.keywords.includes('drain') && dealt > 0) {
    healLantern(game, side, dealt, events, attacker.name);
  }
  checkEnd(game, events);
  return { ok: true, events };
}

export function endTurn(game, side) {
  const events = [];
  if (game.over || game.turn !== side) return { ok: false, reason: 'not your turn', events };
  for (const creature of game.sides[side].lanes) {
    if (creature) creature.justPlayed = false;
  }
  const next = other(side);
  if (next === 'player') game.round += 1;
  events.push(...beginTurn(game, next));
  return { ok: true, events };
}

// ---------------------------------------------------------------------- AI
// A transparent heuristic, deliberately readable: score every legal play,
// take the best, then strike with every ready creature where the trade is
// favourable or the lantern is open. aiNextAction returns ONE action so
// the controller can pace the Keeper's turn with visible thinking delays;
// the simulation harness just loops it.

function creatureValue(def) {
  let value = def.attack * 1.15 + def.health * 0.95;
  if (def.keywords.includes('guard')) value += 1.1;
  if (def.keywords.includes('swift')) value += 0.8;
  if (def.keywords.includes('drain')) value += 0.7;
  if (def.keywords.includes('spark')) value += def.spark * 0.9;
  return value;
}

function laneScore(game, side, def, lane) {
  const foe = other(side);
  const across = game.sides[foe].lanes[lane];
  let score = creatureValue(def);
  if (!across) {
    // An open lane threatens the lantern next turn.
    score += def.attack * 0.55;
    if (def.keywords.includes('guard')) score += 0.4;
  } else {
    // Prefer lanes where we win or profitably trade.
    if (def.attack >= across.health && def.health > across.attack) score += 1.6;
    else if (def.attack >= across.health) score += 0.7;
    else if (def.health <= across.attack) score -= 1.2;
    if (def.keywords.includes('spark') && def.spark >= across.health) score += 1.4;
  }
  // Guard belongs where the lantern is most exposed.
  if (def.keywords.includes('guard')) {
    const exposed = game.sides[foe].lanes.some(
      (c, i) => c && !game.sides[side].lanes[i] && i !== lane,
    );
    if (exposed) score += 0.8;
  }
  return score;
}

function spellScore(game, side, def) {
  const foe = other(side);
  const foeSide = game.sides[foe];
  const own = game.sides[side];
  if (def.spell === 'burn') {
    // Lethal first, then a clean kill on the biggest threat, then face.
    if (foeSide.flame <= def.amount) return { score: 100, target: { kind: 'lantern' } };
    let best = null;
    for (let lane = 0; lane < LANES; lane++) {
      const c = foeSide.lanes[lane];
      if (!c) continue;
      let score = c.attack * 0.9 + c.health * 0.4;
      if (def.amount >= c.health) score += 2.2;
      if (hasKeyword(c, 'guard')) score += 0.8;
      if (!best || score > best.score) best = { score, target: { kind: 'creature', lane } };
    }
    const face = { score: 1.1 + (START_FLAME - foeSide.flame) * 0.06, target: { kind: 'lantern' } };
    return best && best.score > face.score ? best : face;
  }
  if (def.spell === 'rain') {
    let score = 0;
    for (const c of foeSide.lanes) {
      if (!c) continue;
      score += def.amount >= c.health ? 2.4 + c.attack * 0.5 : 0.8;
    }
    return { score, target: null };
  }
  if (def.spell === 'mend') {
    const missing = MAX_FLAME - own.flame;
    return { score: missing >= 4 ? 2.6 + missing * 0.12 : missing * 0.25, target: null };
  }
  if (def.spell === 'draw') {
    return { score: own.hand.length <= 3 ? 2.8 : 1.4, target: null };
  }
  return { score: 0, target: null };
}

// Every play the AI is considering, best first. Exported for the harness
// and for debugging the Keeper's reasoning in tests.
export function aiCandidates(game, side) {
  const s = game.sides[side];
  const out = [];
  s.hand.forEach((id, handIndex) => {
    const def = cardDef(id);
    if (def.cost > s.ember) return;
    if (def.kind === 'creature') {
      for (let lane = 0; lane < LANES; lane++) {
        if (s.lanes[lane]) continue;
        out.push({
          kind: 'play', handIndex, target: { lane },
          score: laneScore(game, side, def, lane) - def.cost * 0.35,
          label: `${def.name} → lane ${lane + 1}`,
        });
      }
    } else {
      const { score, target } = spellScore(game, side, def);
      out.push({
        kind: 'play', handIndex, target,
        score: score - def.cost * 0.2,
        label: def.name,
      });
    }
  });
  return out.sort((a, b) => b.score - a.score);
}

function attackScore(game, side, lane) {
  const attacker = game.sides[side].lanes[lane];
  const target = attackTarget(game, side, lane);
  if (target.kind === 'lantern') {
    // Face damage is the point of the game; lethal is priceless.
    const foeFlame = game.sides[other(side)].flame;
    return attacker.attack >= foeFlame ? 100 : 2.6 + attacker.attack * 0.9;
  }
  const defender = target.creature;
  let score = 0;
  if (attacker.attack >= defender.health) score += 2 + defender.attack * 0.7;
  if (defender.attack >= attacker.health) score -= 1.4 + attacker.attack * 0.45;
  if (hasKeyword(defender, 'guard')) score += 0.7;
  if (attacker.keywords.includes('drain')) score += 0.6;
  // A creature that would die next turn anyway should trade now.
  if (defender.attack >= attacker.health && attacker.attack < defender.health) score += 0.9;
  return score;
}

export function aiNextAction(game, side) {
  if (game.over || game.turn !== side) return null;
  const s = game.sides[side];
  const calm = side === 'keeper' && game.difficulty === 'calm';

  // 1) Strike first when a lane is lethal or a trade is clearly good —
  //    attacking before playing also frees lanes for fresh creatures.
  let bestAttack = null;
  for (let lane = 0; lane < LANES; lane++) {
    const creature = s.lanes[lane];
    if (!creature || !creature.ready || creature.attack <= 0) continue;
    const score = attackScore(game, side, lane);
    if (!bestAttack || score > bestAttack.score) bestAttack = { lane, score };
  }
  if (bestAttack && bestAttack.score >= 3.2) {
    return { kind: 'attack', lane: bestAttack.lane, score: bestAttack.score };
  }

  // 2) Play the best card. Calm occasionally settles for second best,
  //    which reads as a Keeper who is formidable but not flawless.
  const candidates = aiCandidates(game, side).filter((c) => c.score > 0.4);
  if (candidates.length > 0) {
    let pick = candidates[0];
    if (calm && candidates.length > 1 && game.rng() < 0.22) pick = candidates[1];
    return { kind: 'play', handIndex: pick.handIndex, target: pick.target, score: pick.score };
  }

  // 3) Any remaining worthwhile strike, then end the turn.
  if (bestAttack && bestAttack.score > -1.1) {
    return { kind: 'attack', lane: bestAttack.lane, score: bestAttack.score };
  }
  return { kind: 'end' };
}

export function applyAiAction(game, side, action) {
  if (!action) return { ok: false, events: [] };
  if (action.kind === 'play') return playCard(game, side, action.handIndex, action.target);
  if (action.kind === 'attack') return attack(game, side, action.lane);
  return endTurn(game, side);
}

// Play a whole AI turn at once (simulation harness). Returns every event.
export function aiTakeTurn(game, side, maxActions = 40) {
  const events = [];
  for (let i = 0; i < maxActions && !game.over && game.turn === side; i++) {
    const action = aiNextAction(game, side);
    if (!action) break;
    const result = applyAiAction(game, side, action);
    events.push(...result.events);
    if (action.kind === 'end') break;
    if (!result.ok) break; // never spin on an illegal action
  }
  return events;
}

// A compact, human-readable snapshot for logs and test failures.
export function describeState(game) {
  const side = (s) =>
    `Flame ${s.flame} Ember ${s.ember}/${s.emberMax} hand ${s.hand.length} deck ${s.deck.length} ` +
    `lanes [${s.lanes.map((c) => (c ? `${c.name} ${c.attack}/${c.health}` : '—')).join(' | ')}]`;
  return `round ${game.round} turn ${game.turn}${game.over ? ` over, winner ${game.winner}` : ''}\n` +
    `  player: ${side(game.sides.player)}\n  keeper: ${side(game.sides.keeper)}`;
}

export { CARDS };
