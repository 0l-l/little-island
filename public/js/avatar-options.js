// Avatar options — the single source of truth, used by both the browser
// (maker, drawing) and the server (validation). No DOM code in this file.
// Colors are CSS variables in style.css: --skin-*, --body-*, --hair-*.

export const AVATAR_OPTIONS = {
  skin:      ['peach', 'pale', 'tan', 'brown', 'deep', 'pink', 'mint', 'sky'],
  eyes:      ['dot', 'happy', 'sleepy', 'sparkle', 'wink'],
  hair:      ['none', 'short', 'bob', 'long', 'bun', 'curly', 'spiky', 'twintails'],
  hairColor: ['black', 'brown', 'blonde', 'ginger', 'pink', 'blue', 'lilac', 'white'],
  body:      ['peach', 'mint', 'sky', 'lilac', 'butter', 'rose', 'navy', 'white', 'green', 'coral'],
  pattern:   ['plain', 'stripes', 'dots'],
  hat:       ['none', 'gradcap', 'beanie', 'cap', 'leaf', 'bow', 'crown', 'flowers'],
  acc:       ['none', 'glasses', 'sunglasses', 'scarf', 'bowtie', 'flower', 'headphones'],
};

export const AVATAR_DEFAULT = {
  skin: 'peach', eyes: 'dot', hair: 'short', hairColor: 'brown',
  body: 'sky', pattern: 'plain', hat: 'none', acc: 'none',
};

// Fill in / sanitize an avatar. Old avatars ({ body, hat }) had one color for
// head and body, so a missing skin becomes the old body color's closest skin.
const OLD_SKIN = { peach: 'peach', mint: 'mint', sky: 'sky', lilac: 'pink', butter: 'pale', rose: 'pink' };
export function normalizeAvatar(a = {}) {
  const out = {};
  for (const [key, values] of Object.entries(AVATAR_OPTIONS)) {
    out[key] = values.includes(a?.[key]) ? a[key] : AVATAR_DEFAULT[key];
  }
  if (a && !a.skin && a.body) out.skin = OLD_SKIN[a.body] ?? AVATAR_DEFAULT.skin;
  if (a && !a.hair && a.body) out.hair = 'none';   // old avatars were bald beans
  return out;
}

export function randomAvatar() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const a = {};
  for (const [key, values] of Object.entries(AVATAR_OPTIONS)) a[key] = pick(values);
  // Keep it readable: not too many extras at once.
  if (Math.random() < 0.5) a.hat = 'none';
  if (Math.random() < 0.5) a.acc = 'none';
  return a;
}
