// All the game facts live here: elements, creatures, enemies, swords, items.
// Changing a number or a name in this file changes it in the game.

export const VERSION = '1.0';
export const MAX_LEVEL = 20;
export const TEAM_SIZE = 3;

// ---------- Elements ----------
// weakTo = the element that does extra damage to this one
export const EL = {
  fire:  { name: 'Fire',  color: '#ff7038', dark: '#c23a16', light: '#ffd27a', weakTo: 'water' },
  water: { name: 'Water', color: '#35a8f5', dark: '#1767b8', light: '#b5ecff', weakTo: 'leaf' },
  leaf:  { name: 'Leaf',  color: '#4fbf4a', dark: '#24803a', light: '#d3f58c', weakTo: 'fire' },
  wind:  { name: 'Wind',  color: '#3fc9b5', dark: '#188577', light: '#d8fff4', weakTo: 'light' },
  light: { name: 'Light', color: '#ffc62e', dark: '#c4820a', light: '#fff6c2', weakTo: 'wind' },
};
export const WEAK_BONUS = 1.5;

export const RAR = {
  common:    { name: 'Common',    mult: 1,    color: '#7d8bb0', order: 0 },
  rare:      { name: 'Rare',      mult: 1.22, color: '#3f8cff', order: 1 },
  legendary: { name: 'Legendary', mult: 1.5,  color: '#ff9d1c', order: 2 },
};

// ---------- Creatures ----------
// look: used by models.js to build the animal. ab: [kind, name] for ability 1, ability 2, ultimate.
const C = (id, name, el, rar, look, a1, a2, ult) => ({
  id, name, el, rar, look,
  ab: [a1, a2, ult].map(([kind, n, o]) => ({ kind, name: n, ...(o || {}) })),
});

export const CREATURES = [
  // Fire
  C('firecat', 'Fire Cat', 'fire', 'common', { form: 'quad', c1: '#ff8a4c', c2: '#ffe6c2', c3: '#e2491c', ears: 'cat', tail: 'cat', stripes: 1, flair: 'flame' },
    ['patch', 'Ember Paws'], ['bolt', 'Fire Pounce'], ['meteor', 'Meteor Meow']),
  C('firefox', 'Fire Fox', 'fire', 'common', { form: 'quad', c1: '#f2602c', c2: '#fff1dc', c3: '#7a2a1c', ears: 'fox', tail: 'fox', socks: 1, flair: 'flame' },
    ['bolt', 'Fox Fire'], ['ring', 'Blazing Tail'], ['blaze', 'Nine Flames']),
  C('firepanda', 'Fire Red Panda', 'fire', 'common', { form: 'quad', c1: '#c9502b', c2: '#fff0dd', c3: '#5a2420', ears: 'round', tail: 'stripes', socks: 1, mask: 1, flair: 'flame' },
    ['breath', 'Spicy Breath'], ['patch', 'Campfire'], ['blaze', 'Bonfire Party']),
  C('firelion', 'Fire Lion', 'fire', 'rare', { form: 'quad', c1: '#ffb04a', c2: '#ffe9c0', c3: '#e8461a', ears: 'round', tail: 'lion', mane: 1, flair: 'flame', size: 1.12 },
    ['breath', 'Hot Roar'], ['ring', 'Lava Stomp'], ['meteor', 'Sunfall']),
  C('firesalamander', 'Fire Salamander', 'fire', 'rare', { form: 'quad', c1: '#4a3350', c2: '#ffb648', c3: '#ff6a2a', ears: 'none', tail: 'lizard', spots: 1, low: 1, flair: 'flame' },
    ['patch', 'Lava Puddle'], ['breath', 'Dragon Sneeze'], ['blaze', 'Volcano']),
  C('firephoenix', 'Fire Phoenix', 'fire', 'legendary', { form: 'bird', c1: '#ff5a2c', c2: '#ffd75a', c3: '#ffb020', beak: '#ffcf3d', wings: 'feather', crest: 1, longtail: 1, hover: .25, flair: 'flame', size: 1.1 },
    ['bolt', 'Phoenix Feather', { n: 3 }], ['ring', 'Rising Flames'], ['meteor', 'Rain of Embers', { n: 12, heal: .35 }]),

  // Water
  C('wateraxolotl', 'Water Axolotl', 'water', 'common', { form: 'quad', c1: '#8fd6ff', c2: '#e4f8ff', c3: '#ff8fb8', ears: 'none', gills: 1, tail: 'fin', low: 1, flair: 'drop' },
    ['heal', 'Bubble Hug'], ['bubble', 'Bubble Pop'], ['rain', 'Healing Rain']),
  C('waterotter', 'Water Otter', 'water', 'common', { form: 'quad', c1: '#8a6248', c2: '#f3dcc0', c3: '#35a8f5', ears: 'tiny', tail: 'flat', long: 1, flair: 'drop' },
    ['wave', 'Splash Slide'], ['pool', 'Otter Pool'], ['tidal', 'Big Wave']),
  C('waterduck', 'Water Duck', 'water', 'common', { form: 'bird', c1: '#ffe27a', c2: '#fff6d0', c3: '#35a8f5', beak: '#ff9a3c', wide: 1, wings: 'feather', flair: 'drop' },
    ['bubble', 'Quack Bubbles', { n: 3 }], ['heal', 'Puddle Bath'], ['rain', 'Duck Weather']),
  C('waterturtle', 'Water Turtle', 'water', 'rare', { form: 'quad', c1: '#7ed0a8', c2: '#e6f7c9', c3: '#2f7fc4', ears: 'none', shell: 1, tail: 'nub', low: 1, flair: 'drop', size: 1.08 },
    ['pool', 'Calm Lagoon'], ['wave', 'Shell Surf'], ['tidal', 'Ocean Call']),
  C('waterpenguin', 'Water Penguin', 'water', 'rare', { form: 'bird', c1: '#2f4a8c', c2: '#ffffff', c3: '#ffb83d', beak: '#ffb83d', wings: 'flipper', flair: 'drop' },
    ['wave', 'Belly Slide'], ['heal', 'Snow Cone'], ['rain', 'Cool Shower']),
  C('waternarwhal', 'Water Narwhal', 'water', 'legendary', { form: 'fish', c1: '#6aa9f2', c2: '#f0f8ff', c3: '#ffd86b', horn: 'uni', hover: .55, flair: 'drop', size: 1.15 },
    ['wave', 'Horn Tide'], ['pool', 'Moon Pool'], ['tidal', 'Wonder Wave', { heal: .8 }]),

  // Leaf
  C('leafbutterfly', 'Leaf Butterfly', 'leaf', 'common', { form: 'flutter', c1: '#5a9c4a', c2: '#e6f7a4', c3: '#ff9ec7', wings: 'butterfly', hover: .5, flair: 'leaf' },
    ['flower', 'Petal Flower'], ['seeds', 'Pollen Puff'], ['garden', 'Secret Garden']),
  C('leafdeer', 'Leaf Deer', 'leaf', 'common', { form: 'quad', c1: '#b98352', c2: '#fbe8c8', c3: '#4fbf4a', ears: 'long', horn: 'antler', tail: 'nub', spots: 1, tall: 1, flair: 'leaf' },
    ['vines', 'Vine Tangle'], ['flower', 'Blossom Step'], ['petalstorm', 'Forest Dance']),
  C('leaffrog', 'Leaf Frog', 'leaf', 'common', { form: 'quad', c1: '#79cf4c', c2: '#f0fabf', c3: '#ff7f9e', ears: 'eyes', tail: 'none', low: 1, wide: 1, flair: 'leaf' },
    ['seeds', 'Seed Spit'], ['leafheal', 'Lily Snack'], ['garden', 'Lily Pond']),
  C('leafpanda', 'Leaf Panda', 'leaf', 'rare', { form: 'quad', c1: '#ffffff', c2: '#ffffff', c3: '#2f3346', ears: 'round', tail: 'nub', socks: 1, eyepatch: 1, earDark: 1, flair: 'leaf', size: 1.12 },
    ['vines', 'Bamboo Trap'], ['leafheal', 'Bamboo Lunch'], ['petalstorm', 'Panda Roll']),
  C('leafhedgehog', 'Leaf Hedgehog', 'leaf', 'rare', { form: 'quad', c1: '#f0cfa0', c2: '#fff0d8', c3: '#3f9e4c', ears: 'tiny', tail: 'none', spikes: 1, low: 1, flair: 'leaf' },
    ['seeds', 'Spike Shot', { n: 5 }], ['flower', 'Thorn Rose'], ['petalstorm', 'Spin Storm']),
  C('leafdino', 'Leaf Dino', 'leaf', 'legendary', { form: 'quad', c1: '#63c786', c2: '#e9f9b8', c3: '#ff9860', ears: 'none', tail: 'lizard', neck: 1, plates: 1, flair: 'leaf', size: 1.2 },
    ['flower', 'Dino Daisy', { r: 5.5 }], ['vines', 'Jungle Stomp'], ['garden', 'Lost World']),

  // Wind
  C('windbird', 'Wind Bird', 'wind', 'common', { form: 'bird', c1: '#5fd0dd', c2: '#f2ffff', c3: '#ffd34d', beak: '#ffb52e', wings: 'feather', crest: 1, hover: .25, flair: 'swirl' },
    ['gust', 'Wing Clap'], ['feathers', 'Feather Fan'], ['cyclone', 'Sky Spin']),
  C('windowl', 'Wind Owl', 'wind', 'common', { form: 'bird', c1: '#9b8bd6', c2: '#f4edff', c3: '#5a4a9c', beak: '#ffc24a', wings: 'feather', tufts: 1, bigeyes: 1, wide: 1, flair: 'swirl' },
    ['gust', 'Hoot Blast'], ['dash', 'Silent Swoop'], ['cyclone', 'Night Wind']),
  C('windsquirrel', 'Wind Squirrel', 'wind', 'common', { form: 'quad', c1: '#a9b6cf', c2: '#ffffff', c3: '#3fc9b5', ears: 'fox', tail: 'squirrel', flair: 'swirl' },
    ['dash', 'Zoomies'], ['gust', 'Tail Swish'], ['cyclone', 'Acorn Tornado']),
  C('windflamingo', 'Wind Flamingo', 'wind', 'rare', { form: 'bird', c1: '#ff9dc0', c2: '#ffe3ee', c3: '#3fc9b5', beak: '#40405a', wings: 'feather', stilts: 1, flair: 'swirl' },
    ['feathers', 'Pink Flurry', { n: 7 }], ['gust', 'Flap Attack'], ['cyclone', 'Flamingo Twirl']),
  C('windwolf', 'Wind Wolf', 'wind', 'rare', { form: 'quad', c1: '#7f93b8', c2: '#f3f8ff', c3: '#3fc9b5', ears: 'fox', tail: 'fox', mane: 1, flair: 'swirl', size: 1.1 },
    ['gust', 'Howl'], ['tornado', 'Wild Whirl'], ['cyclone', 'Storm Pack']),
  C('windpegasus', 'Wind Pegasus', 'wind', 'legendary', { form: 'quad', c1: '#ffffff', c2: '#ffffff', c3: '#7fd8f0', ears: 'long', tail: 'horse', horsemane: 1, wings: 'feather', tall: 1, flair: 'swirl', size: 1.15 },
    ['dash', 'Cloud Gallop'], ['tornado', 'Sky Twister'], ['cyclone', 'Heaven Wind', { r: 11 }]),

  // Light
  C('lightdragon', 'Light Dragon', 'light', 'common', { form: 'quad', c1: '#ffe07a', c2: '#fffbe2', c3: '#ff9fd0', ears: 'none', horn: 'drag', wings: 'drag', tail: 'lizard', plates: 1, flair: 'star' },
    ['rainbow', 'Rainbow Trap'], ['beam', 'Shine Breath'], ['nova', 'Rainbow Crown']),
  C('lightbunny', 'Light Bunny', 'light', 'common', { form: 'quad', c1: '#fff3f8', c2: '#ffffff', c3: '#ffb3d1', ears: 'bunny', tail: 'puff', flair: 'star' },
    ['stars', 'Star Hop'], ['flash', 'Bunny Blink'], ['nova', 'Carnival Lights']),
  C('lighthamster', 'Light Hamster', 'light', 'common', { form: 'quad', c1: '#ffcf8a', c2: '#ffffff', c3: '#ff9d5c', ears: 'round', tail: 'nub', low: 1, wide: 1, cheeks: 1, flair: 'star' },
    ['flash', 'Sunny Squeak'], ['rainbow', 'Rainbow Wheel'], ['nova', 'Disco Ball']),
  C('lightswan', 'Light Swan', 'light', 'rare', { form: 'bird', c1: '#ffffff', c2: '#ffffff', c3: '#ffd34d', beak: '#ff9a3c', wings: 'feather', swan: 1, flair: 'star' },
    ['beam', 'Moonbeam'], ['rainbow', 'Lake Rainbow'], ['nova', 'Swan Song']),
  C('lightkoala', 'Light Koala', 'light', 'rare', { form: 'quad', c1: '#b9c4e6', c2: '#ffffff', c3: '#ffd34d', ears: 'koala', tail: 'none', nose: '#3a3a5a', flair: 'star' },
    ['rainbow', 'Dream Rainbow'], ['stars', 'Sleepy Stars', { n: 5 }], ['nova', 'Lullaby Light']),
  C('lightunicorn', 'Light Unicorn', 'light', 'legendary', { form: 'quad', c1: '#fff6ff', c2: '#ffffff', c3: '#ff8fd0', ears: 'long', tail: 'horse', horsemane: 2, horn: 'uni', tall: 1, flair: 'star', size: 1.15 },
    ['rainbow', 'Unicorn Rainbow', { dur: 14 }], ['beam', 'Horn Ray'], ['nova', 'Wish of Mysteria', { r: 12, heal: .4 }]),
];
export const CBY = Object.fromEntries(CREATURES.map(c => [c.id, c]));

// What each ability kind does, in kid words, and how long it takes to recharge
export const KIND = {
  bolt:   { cd: 5,  icon: 'shot',  text: 'Shoots fire. The burn keeps hurting even after it hits.' },
  patch:  { cd: 8,  icon: 'zone',  text: 'Leaves fire on the ground that burns enemies who stand in it.' },
  breath: { cd: 7,  icon: 'cone',  text: 'Breathes fire at everything close in front of you.' },
  ring:   { cd: 8,  icon: 'burst', text: 'A ring of fire bursts out all around you and burns.' },
  meteor: { icon: 'storm', text: 'Meteors rain down on enemies!' },
  blaze:  { icon: 'storm', text: 'A giant fire blast that leaves the ground burning!' },
  heal:   { cd: 9,  icon: 'heart', text: 'Heals you and your whole team.' },
  pool:   { cd: 11, icon: 'heart', text: 'Makes a pool. Standing in it heals your team and slows enemies.' },
  bubble: { cd: 5,  icon: 'shot',  text: 'Shoots a bubble that slows the enemy down.' },
  wave:   { cd: 7,  icon: 'cone',  text: 'Sends a wave rolling forward that pushes enemies.' },
  tidal:  { icon: 'storm', text: 'A huge wave hits everyone near you and heals your team, even friends with no HP!' },
  rain:   { icon: 'heart', text: 'Rain follows you. It heals your team and hurts enemies!' },
  flower: { cd: 8,  icon: 'zone',  text: 'Grows a flower. Its falling petals hurt enemies near it.' },
  seeds:  { cd: 5,  icon: 'shot',  text: 'Shoots a fan of seeds.' },
  vines:  { cd: 9,  icon: 'zone',  text: 'Vines grab enemies so they cannot move.' },
  leafheal: { cd: 11, icon: 'heart', text: 'A tasty snack that heals you a lot.' },
  garden: { icon: 'storm', text: 'Five flowers grow at once and petals fall everywhere!' },
  petalstorm: { icon: 'storm', text: 'Petals spin around you and hit everything close!' },
  gust:   { cd: 5,  icon: 'cone',  text: 'Knocks close enemies away. Use it when an enemy shows a "!" for a PERFECT hit!' },
  dash:   { cd: 6,  icon: 'dash',  text: 'Zoom forward and hit everyone in your way.' },
  feathers: { cd: 5, icon: 'shot', text: 'Throws a fan of sharp feathers.' },
  tornado: { cd: 9, icon: 'storm', text: 'A tornado rolls forward and pulls enemies in.' },
  cyclone: { icon: 'storm', text: 'A giant cyclone spins enemies, then throws them away!' },
  rainbow: { cd: 9, icon: 'arch',  text: 'Makes a rainbow. Enemies who walk into it get hit by itself!' },
  stars:  { cd: 6,  icon: 'shot',  text: 'Stars fly out and chase enemies.' },
  flash:  { cd: 9,  icon: 'burst', text: 'A bright flash that makes enemies too dizzy to move.' },
  beam:   { cd: 7,  icon: 'cone',  text: 'A long beam of light that hits everything in a line.' },
  nova:   { icon: 'arch',  text: 'Rainbows appear all around you with a big burst of light!' },
};
export const KIND_DEFAULT_CD = 7;

// ---------- Eggs ----------
export const EGGS = {
  common: { name: 'Common Egg', price: 50,  odds: { common: .9, rare: .1, legendary: 0 },   text: '9 in 10 are Common. 1 in 10 is Rare.' },
  rare:   { name: 'Rare Egg',   price: 300, odds: { common: 0, rare: .82, legendary: .18 }, text: 'Always Rare or better! About 1 in 5 is Legendary.' },
};

// ---------- Items from treasure chests ----------
export const ITEMS = {
  petal: { name: 'Golden Petal', from: 'Flower Meadow chests',   color: '#ffcf3d' },
  gem:   { name: 'Glowcap Gem',  from: 'Mushroom Forest chests', color: '#5fe0c8' },
  shard: { name: 'Star Shard',   from: 'Light Islands chests',   color: '#b99bff' },
  crown: { name: 'Lion Crown Jewel', from: 'the boss',           color: '#ff8fd0' },
};

// ---------- Swords ----------
export const SWORDS = [
  { id: 'stick',   name: 'Little Stick',   dmg: 6,  cost: null, look: { c: '#a5703f', kind: 'stick' },
    ab: { kind: 'bonk', name: 'Bonk', cd: 8, text: 'Bonk one enemy and make it dizzy.' } },
  { id: 'wood',    name: 'Wooden Sword',   dmg: 10, cost: { sparks: 1, coins: 30 }, look: { c: '#d59a58', g: '#8a5a30' },
    ab: { kind: 'spin', name: 'Whirl', cd: 8, text: 'Spin and hit everyone around you.' } },
  { id: 'stone',   name: 'Stone Sword',    dmg: 15, cost: { sparks: 3, coins: 150 }, look: { c: '#a9b2c6', g: '#5c6680' },
    ab: { kind: 'quake', name: 'Rock Slam', cd: 9, text: 'Slam the ground. Close enemies get dizzy.' } },
  { id: 'crystal', name: 'Crystal Sword',  dmg: 21, cost: { sparks: 6, coins: 400 }, look: { c: '#7fe3ff', g: '#3a6fd8', glow: 1 },
    ab: { kind: 'slash', name: 'Crystal Wave', cd: 7, text: 'Swing a flying wave of crystal.' } },
  { id: 'glow',    name: 'Glowcap Sword',  dmg: 28, rare: 1, cost: { sparks: 9, coins: 700, petal: 3, gem: 3 }, look: { c: '#8dffd2', g: '#b05ad8', glow: 1 },
    ab: { kind: 'spores', name: 'Glow Burst', cd: 9, text: 'Glowing spores burst out and slow enemies.' } },
  { id: 'star',    name: 'Starlight Sword', dmg: 37, rare: 1, cost: { sparks: 14, coins: 1200, gem: 4, shard: 5 }, look: { c: '#ffe36b', g: '#7a5cff', glow: 1 },
    ab: { kind: 'starfall', name: 'Star Shower', cd: 9, text: 'Stars drop on every enemy near you.' } },
  { id: 'mysteria', name: 'Sword of Mysteria', dmg: 50, rare: 1, cost: { sparks: 20, coins: 2500, shard: 8, crown: 1 }, look: { c: '#ffffff', g: '#ff6fb5', glow: 1, rainbow: 1 },
    ab: { kind: 'mysteria', name: 'Rainbow Slash', cd: 8, text: 'Five rainbow waves fly out all around you.' } },
];
export const SWBY = Object.fromEntries(SWORDS.map(s => [s.id, s]));

// ---------- Enemies ----------
export const ENEMIES = {
  bird:   { name: 'Grumpy Bird',    el: 'wind',  hp: .85, atk: .9, spd: 4.4, atkKind: 'swoop', look: { form: 'bird', c1: '#7f8fd6', c2: '#e6ebff', c3: '#4a4f9c', beak: '#ffb52e', wings: 'feather', crest: 1, hover: .7, angry: 1 } },
  ant:    { name: 'Giant Ant',      el: 'fire',  hp: 1.15, atk: 1, spd: 3.6, atkKind: 'melee', look: { form: 'ant', c1: '#c4473a', c2: '#e87a5c', c3: '#5a1f2a', angry: 1, size: 1.15 } },
  flower: { name: 'Snappy Flower',  el: 'leaf',  hp: 1, atk: .9, spd: 2.4, atkKind: 'shoot', look: { form: 'plant', c1: '#5cb84e', c2: '#ffd84a', c3: '#ff7fae', angry: 1 } },
  fox:    { name: 'Sly Fox',        el: 'fire',  hp: .95, atk: 1.05, spd: 5, atkKind: 'swoop', look: { form: 'quad', c1: '#d0512e', c2: '#ffe0c0', c3: '#4a2030', ears: 'fox', tail: 'fox', socks: 1, angry: 1, size: 1.1 } },
  cat:    { name: 'Wild Cat',       el: 'wind',  hp: 1, atk: 1.1, spd: 4.8, atkKind: 'melee', look: { form: 'quad', c1: '#6f7a9a', c2: '#d6def2', c3: '#363c58', ears: 'cat', tail: 'cat', stripes: 1, angry: 1, size: 1.12 } },
  shroom: { name: 'Mushroom Monster', el: 'water', hp: 1.25, atk: 1, spd: 2.6, atkKind: 'slam', look: { form: 'shroom', c1: '#f3e6d2', c2: '#ffffff', c3: '#4f7fe0', angry: 1, size: 1.15 } },
  stonefly: { name: 'Stone Butterfly', el: 'light', hp: .95, atk: 1, spd: 4.4, atkKind: 'shoot', look: { form: 'flutter', c1: '#8c93a8', c2: '#c9cfdf', c3: '#ffd34d', wings: 'butterfly', hover: .7, angry: 1, size: 1.25 } },
  golem:  { name: 'Big Golem',      el: 'leaf',  hp: 1.6, atk: 1.2, spd: 2.4, atkKind: 'slam', look: { form: 'golem', c1: '#a3a08c', c2: '#7fc46a', c3: '#ffe36b', angry: 1, size: 1.7 } },
  cloud:  { name: 'Cloud Monster',  el: 'water', hp: 1.05, atk: 1.05, spd: 3.4, atkKind: 'shoot', look: { form: 'cloud', c1: '#dfe8ff', c2: '#ffffff', c3: '#7d8fd0', hover: .8, angry: 1, size: 1.25 } },
};
export const BOSS = {
  name: 'Glimmerlion', el: 'light', lvl: 15, respawn: 300,
  look: { form: 'quad', c1: '#ffd65a', c2: '#fff7d0', c3: '#ff9a3c', ears: 'round', tail: 'lion', mane: 2, crown: 1, flair: 'star', angry: 1, size: 1 },
};

// Where enemies live. p = how far along the world, x = left/right.
export const SPAWNS = [
  // Flower Meadow, levels 1 to 4
  ['flower', 1, -20, 72], ['bird', 1, 21, 74], ['ant', 1, -32, 86], ['bird', 1, 34, 90], ['flower', 2, 18, 98],
  ['ant', 2, -16, 106], ['bird', 2, -38, 112], ['flower', 2, 40, 116], ['ant', 3, 26, 128], ['bird', 3, -26, 132],
  ['flower', 3, -42, 146], ['ant', 3, 42, 148], ['bird', 4, 16, 156], ['flower', 4, -20, 162], ['ant', 4, 34, 172], ['bird', 4, -36, 174],
  // Mushroom Forest, levels 5 to 10
  ['fox', 5, 22, 206], ['shroom', 5, -22, 208], ['cat', 5, 40, 220], ['fox', 6, -38, 222], ['shroom', 6, 20, 232],
  ['cat', 6, -18, 238], ['fox', 7, 42, 246], ['shroom', 7, -40, 250], ['cat', 7, 18, 260], ['fox', 8, -20, 266],
  ['shroom', 8, 38, 274], ['cat', 8, -40, 280], ['fox', 9, 20, 290], ['shroom', 9, -18, 296], ['cat', 9, 42, 302],
  ['fox', 10, -38, 310], ['shroom', 10, 22, 318], ['cat', 10, -20, 326],
  // Light Islands, levels 11 to 15
  ['stonefly', 11, -11, 492], ['cloud', 11, 12, 488], ['golem', 12, 3, 504],
  ['cloud', 12, -40, 543], ['stonefly', 12, -20, 552], ['golem', 13, -32, 559],
  ['stonefly', 13, 14, 602], ['golem', 13, 36, 597], ['cloud', 14, 27, 614], ['cloud', 13, 26, 584],
  ['golem', 14, -26, 662], ['stonefly', 14, -4, 656], ['cloud', 15, -14, 674], ['golem', 15, -15, 645],
];

// ---------- Leveling maths ----------
// About 5 enemies for level 2, then a few more each level.
export const xpFrom = lvl => Math.round(10 * Math.pow(lvl, 1.15));
export const xpNeed = lvl => Math.round((5 + 4 * (lvl - 1)) * xpFrom(lvl));
export const playerHp = lvl => Math.round(100 * (1 + .1 * (lvl - 1)));
export const playerAtk = lvl => 10 * (1 + .09 * (lvl - 1));
export const enemyHp = lvl => Math.round(46 * Math.pow(1.195, lvl - 1) + 6 * (lvl - 1));
export const enemyAtk = lvl => 9 + 2.1 * (lvl - 1);
export const enemyCoins = lvl => 5 + Math.round(lvl * 1.4 + Math.random() * 3);
export const enemyMini = lvl => 9 + Math.round(lvl * 1.3 + Math.random() * 4);

// ---------- Zones ----------
export const ZONES = {
  beach:   { name: 'Checkstar Beach', sub: 'Safe place', safe: 1, from: -99, to: 50, sky: ['#3aa7f0', '#c9f3ff'], fog: '#c4eeff', sun: '#fff3d6', amb: '#cfeaff' },
  meadow:  { name: 'Flower Meadow', sub: 'Levels 1 to 4', from: 50, to: 190, sky: ['#4bb2f5', '#def7ea'], fog: '#d4f3e6', sun: '#fff4cc', amb: '#dcf6e4' },
  forest:  { name: 'Mushroom Forest', sub: 'Levels 5 to 10', from: 190, to: 350, sky: ['#4d5fb8', '#a9d8d6'], fog: '#9cc9d2', sun: '#ffe9f2', amb: '#b9cdf5' },
  vale:    { name: 'Windview Vale', sub: 'Safe place', safe: 1, from: 350, to: 456, sky: ['#5aa9ee', '#ffe9c4'], fog: '#fdeccb', sun: '#ffedc4', amb: '#e8f0ff' },
  islands: { name: 'Light Islands', sub: 'Levels 11 to 15', from: 456, to: 9999, sky: ['#7a7ff0', '#ffd6ee'], fog: '#f6d3f0', sun: '#fff0dc', amb: '#eadcff' },
  arena:   { name: 'Battle Arena', sub: 'Fight!', sky: ['#5b4fc4', '#ffc58f'], fog: '#f7bd98', sun: '#fff0d0', amb: '#e6d6ff' },
};
