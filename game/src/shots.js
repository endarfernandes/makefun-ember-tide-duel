// EMBER & TIDE — deterministic screenshot states.
//
// ?shot=title|table|victory|defeat&seed=7 renders a designed, frozen
// moment instead of a fresh duel: the cover, a living mid-game table with
// both hands and creatures in the lanes, and the two ending screens. The
// states are built with the engine's own primitives so what the camera
// sees is a position the real game can actually reach — same cards, same
// numbers, no mock UI. Animations are disabled in shot mode (body.shot)
// so every frame is crisp and identical on every run.

import { cardDef } from './cards.js';
import { createGame, spawnCreature } from './engine.js';

function place(game, side, lane, cardId, { ready = false, damage = 0 } = {}) {
  game.sides[side].lanes[lane] = spawnCreature(cardDef(cardId), { ready, damage });
}

function setSide(game, side, { flame, ember, emberMax, hand, deckCount }) {
  const s = game.sides[side];
  s.flame = flame;
  s.ember = ember;
  s.emberMax = emberMax;
  s.hand = hand.slice();
  s.deck = s.deck.slice(0, deckCount);
}

// Round 5, your turn, a real decision on the table: the Keeper's Guard
// blocks the open lane, your Pyre Stag is ready to strike, and Ember Rain
// in hand can clear the Ashwing and wound the Warden. Both lanterns have
// taken damage, both hands are visible, every keyword family is on show.
export function tableShot(seed = 7) {
  const game = createGame({ seed, difficulty: 'calm' });
  game.round = 5;
  game.turn = 'player';

  setSide(game, 'player', {
    flame: 14, ember: 3, emberMax: 5,
    hand: ['emberrain', 'tidepool', 'quarrybrute', 'lanternmend', 'cinderkit'],
    deckCount: 19,
  });
  setSide(game, 'keeper', {
    flame: 11, ember: 0, emberMax: 5,
    hand: ['pyrestag', 'scorchinggust', 'thornback', 'seconddawn'],
    deckCount: 18,
  });

  place(game, 'keeper', 0, 'ashwing', { damage: 0 });
  place(game, 'keeper', 1, 'grovewarden', { damage: 2 });
  place(game, 'keeper', 2, 'mistraleel', { damage: 1 });
  place(game, 'player', 0, 'lanternfish', { ready: true, damage: 1 });
  place(game, 'player', 2, 'pyrestag', { ready: true });

  return {
    game,
    ui: {
      selectedHand: 0,
      selectedLane: null,
      hint: 'Ember Rain can clear the Ashwing — or send the Pyre Stag at the Guard.',
      log: [
        'The Keeper played Grove Warden in lane II.',
        'Deep Lanternfish struck Ashwing Moth for 3.',
        'Round 5 — your Ember refills to 5.',
      ],
    },
  };
}

export function victoryShot(seed = 7) {
  const { game, ui } = tableShot(seed);
  game.round = 9;
  game.over = true;
  game.winner = 'player';
  game.sides.keeper.flame = 0;
  game.sides.player.flame = 9;
  game.sides.player.stats = { played: 14, damageDealt: 31, creaturesLost: 5, spellsCast: 3 };
  game.sides.keeper.stats = { played: 13, damageDealt: 24, creaturesLost: 7, spellsCast: 2 };
  ui.selectedHand = null;
  ui.hint = 'The Keeper’s lantern gutters… and goes dark.';
  ui.log = [
    'Pyre Stag struck the Keeper’s lantern for 5.',
    'The Keeper’s lantern is dark.',
  ];
  return { game, ui };
}

export function defeatShot(seed = 7) {
  const { game, ui } = tableShot(seed);
  game.round = 11;
  game.over = true;
  game.winner = 'keeper';
  game.sides.player.flame = 0;
  game.sides.keeper.flame = 6;
  game.sides.player.stats = { played: 16, damageDealt: 26, creaturesLost: 8, spellsCast: 4 };
  game.sides.keeper.stats = { played: 17, damageDealt: 34, creaturesLost: 6, spellsCast: 3 };
  ui.selectedHand = null;
  ui.hint = 'Your lantern gutters… and goes dark.';
  ui.log = [
    'Brine Leviathan struck your lantern for 6.',
    'Your lantern is dark.',
  ];
  return { game, ui };
}

export function shotState(name, seed) {
  if (name === 'table') return tableShot(seed);
  if (name === 'victory') return victoryShot(seed);
  if (name === 'defeat') return defeatShot(seed);
  return null; // title is rendered by the controller itself
}
