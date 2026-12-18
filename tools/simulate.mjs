// EMBER & TIDE — headless balance harness.
//
// Plays the Keeper heuristic against itself for both seats and both
// difficulties, using the exact engine the browser game uses. This is how
// we know a duel always finishes, roughly how long it takes, and whether
// moving first is an unfair advantage.
//
//   node tools/simulate.mjs [gamesPerMatchup]

import {
  aiTakeTurn, createGame, describeState,
} from '../game/src/engine.js';

const games = Number(process.argv[2] ?? 400);
const MAX_ROUNDS = 60;

function playOne(seed, difficulty) {
  const game = createGame({ seed, difficulty });
  let actions = 0;
  while (!game.over && game.round <= MAX_ROUNDS) {
    const events = aiTakeTurn(game, game.turn);
    actions += events.length;
    if (events.length === 0) break;
  }
  return { game, actions };
}

for (const difficulty of ['calm', 'storm']) {
  let playerWins = 0;
  let keeperWins = 0;
  let unfinished = 0;
  let totalRounds = 0;
  let minRounds = Infinity;
  let maxRounds = 0;
  let totalActions = 0;
  let fatigueFinishes = 0;

  for (let i = 0; i < games; i++) {
    const { game, actions } = playOne(1000 + i * 7919, difficulty);
    if (!game.over) {
      unfinished += 1;
      console.error(`UNFINISHED seed=${game.seed}\n${describeState(game)}`);
      continue;
    }
    if (game.winner === 'player') playerWins += 1;
    else keeperWins += 1;
    if (game.sides.player.fatigue > 0 || game.sides.keeper.fatigue > 0) fatigueFinishes += 1;
    totalRounds += game.round;
    minRounds = Math.min(minRounds, game.round);
    maxRounds = Math.max(maxRounds, game.round);
    totalActions += actions;
  }

  const finished = playerWins + keeperWins;
  console.log(
    `${difficulty}: ${finished}/${games} finished, ` +
    `first player ${((playerWins / finished) * 100).toFixed(1)}% / ` +
    `keeper ${((keeperWins / finished) * 100).toFixed(1)}%, ` +
    `rounds avg ${(totalRounds / finished).toFixed(1)} (min ${minRounds}, max ${maxRounds}), ` +
    `events/game ${(totalActions / finished).toFixed(0)}, ` +
    `fatigue finishes ${fatigueFinishes}, unfinished ${unfinished}`,
  );
}
