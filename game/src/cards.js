// EMBER & TIDE — the card pool.
//
// Every name, creature and spell here is original to this game. A card is
// plain data: the engine (engine.js) reads these definitions, the renderer
// (render.js) draws them, and neither hard-codes a single card. Adding a
// card means adding one entry below and one line to the deck recipe.
//
// Elements are the suits of this game. Each has a colour and a glyph drawn
// as inline SVG by the renderer; the `art` field picks one of the original
// geometric creature emblems, so two Ember creatures still look distinct.
//
// Keywords (the full rules text lives on the title screen too):
//   Guard — while a Guard stands on a side, attackers whose lane is empty
//           must strike the Guard instead of the lantern.
//   Swift — may strike on the turn it is played.
//   Drain — when it deals damage, its lantern mends by that much.
//   Spark — when played, deals its spark damage across its lane.

export const ELEMENTS = {
  ember: { label: 'Ember', color: '#e2703a', deep: '#8c3b1d', soft: '#f6c39a' },
  tide: { label: 'Tide', color: '#2e8fa3', deep: '#175263', soft: '#a8d8e0' },
  leaf: { label: 'Leaf', color: '#5d9c59', deep: '#33582f', soft: '#bcd9ae' },
  stone: { label: 'Stone', color: '#8a7a63', deep: '#55483a', soft: '#d8cbb2' },
};

export const KEYWORD_TEXT = {
  guard: 'Guard — attackers must strike it before the lantern.',
  swift: 'Swift — may strike the turn it is played.',
  drain: 'Drain — mends your lantern as it deals damage.',
  spark: 'Spark — deals damage across its lane when played.',
};

// kind: 'creature' | 'spell'
// spell kinds: 'burn' (damage one target), 'rain' (damage every opposing
// creature), 'mend' (heal your lantern), 'draw' (draw cards).
export const CARDS = {
  cinderkit: {
    id: 'cinderkit', name: 'Cinderkit Fox', kind: 'creature', element: 'ember',
    cost: 1, attack: 2, health: 1, keywords: ['swift'], art: 'fox',
    flavour: 'It naps in the hearth and wakes up hungry.',
  },
  ashwing: {
    id: 'ashwing', name: 'Ashwing Moth', kind: 'creature', element: 'ember',
    cost: 2, attack: 2, health: 2, keywords: ['spark'], spark: 1, art: 'moth',
    flavour: 'Its wings shed a slow, patient rain of sparks.',
  },
  emberherald: {
    id: 'emberherald', name: 'Ember Herald', kind: 'creature', element: 'ember',
    cost: 3, attack: 3, health: 2, keywords: ['spark'], spark: 1, art: 'herald',
    flavour: 'It announces the fire before the fire arrives.',
  },
  pyrestag: {
    id: 'pyrestag', name: 'Pyre Stag', kind: 'creature', element: 'ember',
    cost: 5, attack: 5, health: 4, keywords: ['swift'], art: 'stag',
    flavour: 'Antlers first, questions never.',
  },
  tidepool: {
    id: 'tidepool', name: 'Tidepool Sprite', kind: 'creature', element: 'tide',
    cost: 1, attack: 1, health: 3, keywords: ['drain'], art: 'sprite',
    flavour: 'It returns every borrowed drop with interest.',
  },
  mistraleel: {
    id: 'mistraleel', name: 'Mistral Eel', kind: 'creature', element: 'tide',
    cost: 2, attack: 3, health: 2, keywords: ['swift'], art: 'eel',
    flavour: 'You feel the current a heartbeat too late.',
  },
  lanternfish: {
    id: 'lanternfish', name: 'Deep Lanternfish', kind: 'creature', element: 'tide',
    cost: 4, attack: 3, health: 5, keywords: ['drain'], art: 'fish',
    flavour: 'It carries a small, borrowed dawn.',
  },
  brineleviathan: {
    id: 'brineleviathan', name: 'Brine Leviathan', kind: 'creature', element: 'tide',
    cost: 6, attack: 6, health: 6, keywords: ['guard'], art: 'leviathan',
    flavour: 'The harbour bell rings itself when it surfaces.',
  },
  sproutsentinel: {
    id: 'sproutsentinel', name: 'Sprout Sentinel', kind: 'creature', element: 'leaf',
    cost: 1, attack: 1, health: 3, keywords: ['guard'], art: 'sprout',
    flavour: 'Small roots, long memory.',
  },
  thornback: {
    id: 'thornback', name: 'Thornback Cub', kind: 'creature', element: 'leaf',
    cost: 2, attack: 2, health: 3, keywords: ['guard'], art: 'cub',
    flavour: 'Hugs are strictly by appointment.',
  },
  pollendancer: {
    id: 'pollendancer', name: 'Pollen Dancer', kind: 'creature', element: 'leaf',
    cost: 3, attack: 2, health: 4, keywords: ['drain'], art: 'dancer',
    flavour: 'Every step it takes, something blooms.',
  },
  grovewarden: {
    id: 'grovewarden', name: 'Grove Warden', kind: 'creature', element: 'leaf',
    cost: 4, attack: 3, health: 5, keywords: ['guard'], art: 'warden',
    flavour: 'The path through the grove is wherever it stands.',
  },
  pebbleimp: {
    id: 'pebbleimp', name: 'Pebble Imp', kind: 'creature', element: 'stone',
    cost: 1, attack: 2, health: 2, keywords: [], art: 'imp',
    flavour: 'It was a boulder once. It does not talk about it.',
  },
  quarrybrute: {
    id: 'quarrybrute', name: 'Quarry Brute', kind: 'creature', element: 'stone',
    cost: 3, attack: 4, health: 4, keywords: [], art: 'brute',
    flavour: 'Diplomacy, at quarry scale.',
  },
  bastionturtle: {
    id: 'bastionturtle', name: 'Bastion Turtle', kind: 'creature', element: 'stone',
    cost: 5, attack: 3, health: 7, keywords: ['guard'], art: 'turtle',
    flavour: 'A fortress that occasionally relocates.',
  },
  starfallsniper: {
    id: 'starfallsniper', name: 'Starfall Sniper', kind: 'creature', element: 'ember',
    cost: 4, attack: 4, health: 3, keywords: ['spark'], spark: 2, art: 'sniper',
    flavour: 'It aims at where the light will be.',
  },
  scorchinggust: {
    id: 'scorchinggust', name: 'Scorching Gust', kind: 'spell', element: 'ember',
    cost: 2, spell: 'burn', amount: 3, art: 'gust',
    text: 'Deal 3 damage to a creature or a lantern.',
    flavour: 'The wind, briefly, is on fire.',
  },
  emberrain: {
    id: 'emberrain', name: 'Ember Rain', kind: 'spell', element: 'ember',
    cost: 3, spell: 'rain', amount: 2, art: 'rain',
    text: 'Deal 2 damage to every opposing creature.',
    flavour: 'Umbrellas were not consulted.',
  },
  lanternmend: {
    id: 'lanternmend', name: 'Lantern Mend', kind: 'spell', element: 'tide',
    cost: 2, spell: 'mend', amount: 4, art: 'mend',
    text: 'Restore 4 Flame to your lantern.',
    flavour: 'Glass, oil, and a steady hand.',
  },
  seconddawn: {
    id: 'seconddawn', name: 'Second Dawn', kind: 'spell', element: 'leaf',
    cost: 2, spell: 'draw', amount: 2, art: 'dawn',
    text: 'Draw 2 cards.',
    flavour: 'Morning, again, for those who ask nicely.',
  },
};

// Both duelists draw from the same 30-card recipe, shuffled separately.
// The curve is deliberate: twelve 1–2 cost cards so the opening turns are
// never empty, a fat 3–4 cost middle where lanes are decided, and four
// finishers at 5–6 that arrive exactly as Ember caps out.
export const DECK_RECIPE = [
  ['cinderkit', 2],
  ['tidepool', 2],
  ['sproutsentinel', 2],
  ['pebbleimp', 2],
  ['ashwing', 2],
  ['mistraleel', 2],
  ['thornback', 2],
  ['emberherald', 1],
  ['quarrybrute', 2],
  ['pollendancer', 1],
  ['lanternfish', 2],
  ['grovewarden', 1],
  ['starfallsniper', 1],
  ['pyrestag', 1],
  ['bastionturtle', 1],
  ['brineleviathan', 1],
  ['scorchinggust', 2],
  ['emberrain', 1],
  ['lanternmend', 1],
  ['seconddawn', 1],
];

export function deckSize() {
  return DECK_RECIPE.reduce((sum, [, count]) => sum + count, 0);
}

export function cardDef(id) {
  const def = CARDS[id];
  if (!def) throw new Error(`unknown card id: ${id}`);
  return def;
}

// One line of rules text for a hand card, built from the definition so the
// card face can never disagree with the engine.
export function rulesText(def) {
  if (def.kind === 'spell') return def.text;
  if (def.keywords.length === 0) return 'A steady presence in its lane.';
  return def.keywords
    .map((keyword) => {
      if (keyword === 'spark') return `Spark ${def.spark} — deals ${def.spark} across its lane when played.`;
      return KEYWORD_TEXT[keyword];
    })
    .join(' ');
}

export function keywordLine(def) {
  if (def.kind === 'spell') return 'Spell';
  if (def.keywords.length === 0) return 'Creature';
  return def.keywords
    .map((keyword) => (keyword === 'spark' ? `Spark ${def.spark}` : keyword[0].toUpperCase() + keyword.slice(1)))
    .join(' · ');
}
