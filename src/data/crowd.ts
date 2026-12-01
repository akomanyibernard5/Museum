import { ARTISTS, ARTIST_BY_ID, type ArtistId, type LobbyWall } from './artists';
import { doorToWorld, OPENING_HEIGHT, RECESS_DEPTH } from '../utils/lobbyLayout';

/**
 * The other visitors: who they are, where they stand, and what they say.
 * Avatars: Microsoft Rocketbox (MIT licence).
 */

export type AvatarKey = 'f01' | 'f02' | 'f05' | 'f06' | 'm03' | 'm04';

const avatar = (k: AvatarKey) => ({
  model: `/models/crowd/${k}/model.fbx`,
  body: `/models/crowd/${k}/body.jpg`,
  head: `/models/crowd/${k}/head.jpg`,
  hair: `/models/crowd/${k}/hair.png`,
});
export const AVATARS: Record<AvatarKey, ReturnType<typeof avatar>> = {
  f01: avatar('f01'),
  f02: avatar('f02'),
  f05: avatar('f05'),
  f06: avatar('f06'),
  m03: avatar('m03'),
  m04: avatar('m04'),
};

type V3 = [number, number, number];

/** A line someone says. As a [text, 'point'] pair, they point while saying it. */
export type Line = string | [string, 'point'];

export interface Stop {
  x: number;
  z: number;
  /** Seconds to stand here. */
  wait?: number;
  look?: V3;
  heading?: number;
}

export interface PersonSpec {
  avatar: AvatarKey;
  /** Where they stand (x, z). For strollers, where they start. */
  at: [number, number];
  /** Which way they face; by default towards `look`. */
  facing?: number;
  /** What they are looking at (an artwork). */
  look?: V3;
  /** What they point at, if not the artwork. */
  pointAt?: V3;
  /** Where the friend they are talking to stands. */
  partner?: [number, number];
  lines: Line[];
  /** Seconds before their first line, and between the start of their lines. */
  delay?: number;
  period?: number;
  /** A walk to repeat (strollers). */
  path?: Stop[];
}

const headingTo = (from: [number, number], to: [number, number]) => Math.atan2(to[0] - from[0], to[1] - from[1]);

/**
 * Two friends in front of a work, half turned to it and half to each other,
 * taking turns to speak.
 */
export function pair(
  avatars: [AvatarKey, AvatarKey],
  a: [number, number],
  b: [number, number],
  look: V3,
  linesA: Line[],
  linesB: Line[],
  pointAt?: V3,
): PersonSpec[] {
  const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const towardsArt = headingTo(mid, [look[0], look[2]]);
  const facing = (self: [number, number], other: [number, number]) => {
    // Mostly towards the art, turned a little towards the friend.
    const toFriend = headingTo(self, other);
    const d = Math.atan2(Math.sin(toFriend - towardsArt), Math.cos(toFriend - towardsArt));
    return towardsArt + d * 0.35;
  };
  return [
    { avatar: avatars[0], at: a, facing: facing(a, b), look, partner: b, lines: linesA, delay: 0.8, period: 9, pointAt },
    { avatar: avatars[1], at: b, facing: facing(b, a), look, partner: a, lines: linesB, delay: 5.3, period: 9, pointAt },
  ];
}

/* ------------------------------------------------------------------ */
/* The Grand Hall                                                       */
/* ------------------------------------------------------------------ */

const PORTRAIT_LOCAL: V3 = [0, OPENING_HEIGHT / 2 + 0.2, -RECESS_DEPTH + 0.04];

/** A point in front of a gallery's doorway (door coordinates: x across, z out into the hall). */
const atDoor = (id: ArtistId, lx: number, lz: number): [number, number] => {
  const p = doorToWorld(ARTIST_BY_ID[id].door, [lx, 0, lz]);
  return [p.x, p.z];
};
const portrait = (id: ArtistId): V3 => {
  const p = doorToWorld(ARTIST_BY_ID[id].door, PORTRAIT_LOCAL);
  return [p.x, p.y, p.z];
};

/** Someone who walks along a wall, stopping at each doorway to look at the portrait. */
function stroller(av: AvatarKey, wall: LobbyWall, lines: Line[], delay: number): PersonSpec {
  const doors = ARTISTS.filter((a) => a.door.wall === wall).sort((p, q) => p.door.slot - q.door.slot);
  const stops: Stop[] = doors.map((a) => {
    const [x, z] = atDoor(a.id, -1.2, 7.2);
    return { x, z, wait: 5 + (a.door.slot % 2) * 2, look: portrait(a.id) };
  });
  const path = [...stops, ...stops.slice(1, -1).reverse()];
  return { avatar: av, at: [path[0].x, path[0].z], path, lines, delay, period: 11 };
}

export function hallCrowd(): PersonSpec[] {
  const g = (id: ArtistId) => `Gallery ${ARTIST_BY_ID[id].gallery}`;
  return [
    ...pair(
      ['f05', 'm03'],
      atDoor('chopin', -1.9, 4.3),
      atDoor('chopin', -0.5, 3.4),
      portrait('chopin'),
      [['Look, it’s Chopin!', 'point'], 'His salon has a real grand piano.', 'Moonlight through the windows, too.'],
      ['I want to hear the Nocturne in E-flat.', 'Let’s go in next.', 'He was only 39 when he died.'],
    ),
    ...pair(
      ['f01', 'm04'],
      atDoor('shakespeare', 1.9, 4.6),
      atDoor('shakespeare', 2.4, 3.0),
      portrait('shakespeare'),
      [[`${g('shakespeare')} is the Globe playhouse!`, 'point'], 'You stand in the yard, like a groundling.'],
      ['They’re doing scenes from Romeo and Juliet.', '“All the world’s a stage…”'],
    ),
    {
      avatar: 'f02',
      at: atDoor('leonardo', 1.9, 4.2),
      look: portrait('leonardo'),
      lines: [['Leonardo da Vinci — the Mona Lisa is in there!', 'point'], 'And The Last Supper, on the back wall.'],
      delay: 2,
      period: 10,
    },
    {
      avatar: 'f06',
      at: atDoor('bessie', -1.9, 4.4),
      look: portrait('bessie'),
      lines: [['Bessie Smith, the Empress of the Blues!', 'point'], 'Her 1923 record is on a gramophone in there.'],
      delay: 3.5,
      period: 10,
    },
    ...pair(
      ['m04', 'f02'],
      [-3.4, 2.6],
      [-2.0, 3.7],
      [-2.7, 1.6, 3.1],
      [['Look at that chandelier!', 'point'], 'Fifteen galleries… where do we start?', 'Painters, musicians and writers.'],
      ['It’s brighter in here at night, with the candles.', 'Shakespeare first, then Chopin?', 'The minimap shows every door.'],
      [0, 7.8, 0],
    ),
    stroller('m03', 'left', ['Every doorway has a portrait of the maker.', 'I love these old portraits.', [ 'I’ve read this one!', 'point']], 4),
    stroller('f01', 'right', [['Who’s this one?', 'point'], 'Each gallery has its own light.', 'Shall we go in this one?'], 7),
  ];
}

/* ------------------------------------------------------------------ */
/* What people say in the galleries (IV–XV)                             */
/* ------------------------------------------------------------------ */

/** a and b: two friends at the main work; solo: someone at a work on the side wall. */
export const GALLERY_TALK: Partial<Record<ArtistId, { a: Line[]; b: Line[]; solo: Line[] }>> = {
  leonardo: {
    a: [['The Last Supper, painted on a wall in Milan.', 'point'], 'See how every line leads to his head?'],
    b: ['Everyone reacts at once to what he just said.', 'It took him about three years.'],
    solo: ['The Mona Lisa… her smile seems to change.', 'She’s in the Louvre now.'],
  },
  michelangelo: {
    a: [['The Creation of Adam!', 'point'], 'Their fingers almost touch… but not quite.'],
    b: ['It’s from the Sistine Chapel ceiling.', 'He painted it standing on scaffolding.'],
    solo: ['The Delphic Sibyl — look at her eyes.', 'Also on the Sistine ceiling.'],
  },
  rembrandt: {
    a: [['The Night Watch!', 'point'], 'Look how the light falls on the girl in gold.'],
    b: ['It’s a daytime scene, actually.', 'The real one is over four metres wide.'],
    solo: ['The Anatomy Lesson — they’re all leaning in.', 'He was only in his mid-twenties.'],
  },
  cezanne: {
    a: [['Mont Sainte-Victoire.', 'point'], 'It’s all little patches of colour.'],
    b: ['He painted this mountain again and again.', 'You can see where Cubism came from.'],
    solo: ['The Card Players. Nobody says a word.', 'Such quiet concentration.'],
  },
  lautrec: {
    a: [['At the Moulin Rouge!', 'point'], 'Look at the green face on the right.'],
    b: ['He drew Montmartre night after night.', 'It feels like you’re at the next table.'],
    solo: ['This was a street poster for the Moulin Rouge.', 'Bold colours, so you’d see it from afar.'],
  },
  douglas: {
    a: [['The Creation, from God’s Trombones.', 'point'], 'Those rings of light are like ripples.'],
    b: ['He was a leading Harlem Renaissance artist.', 'The silhouettes are so striking.'],
    solo: ['Noah Built the Ark — look at the light beams.', 'It’s from 1927.'],
  },
  bessie: {
    a: [['The Empress of the Blues!', 'point'], 'Let’s play “Downhearted Blues” on the gramophone.'],
    b: ['That was her first record, in 1923.', 'What a voice.'],
    solo: ['The sheet music for “Down Hearted Blues”.', 'Published in 1922.'],
  },
  hughes: {
    a: [['Langston Hughes, the poet of Harlem.', 'point'], 'Read “I, Too” at the desk.'],
    b: ['He wrote “The Negro Speaks of Rivers” on a train.', 'Crossing the Mississippi, at sunset.'],
    solo: ['Here he’s about twenty-one.', 'So young, already a poet.'],
  },
  frost: {
    a: [['Robert Frost.', 'point'], '“Two roads diverged in a yellow wood…”'],
    b: ['He won the Pulitzer Prize four times.', 'The desk has “Fire and Ice”.'],
    solo: ['These woodcuts are from New Hampshire, 1923.', 'Snowy woods, like the poem.'],
  },
  voltaire: {
    a: [['Voltaire, the wit of the Enlightenment.', 'point'], 'Candide came out in 1759.'],
    b: ['“We must cultivate our garden.”', 'That’s how Candide ends. He signed it with a made-up name.'],
    solo: ['Houdon’s bust, from 1778, the year he died.', 'He was 83.'],
  },
  chekhov: {
    a: [['Chekhov reading The Seagull to the actors.', 'point'], 'The Moscow Art Theatre, 1898.'],
    b: ['It made the play a success.', 'The seagull became the theatre’s emblem.'],
    solo: ['He was a doctor as well as a writer.', '“Medicine is my wife, literature my mistress.”'],
  },
  dostoevsky: {
    a: [['Dostoevsky, painted in 1872.', 'point'], 'Look how lost in thought he is.'],
    b: ['Crime and Punishment is at the desk.', 'It opens on a hot July evening.'],
    solo: ['A first edition of Crime and Punishment.', 'Petersburg in summer.'],
  },
};

const FALLBACK = { a: [['Look at this!', 'point'] as Line], b: ['Beautiful.'], solo: ['What a piece.'] };

/** People in a gallery room: two friends at the main work, one at a work on the side wall. */
export function galleryCrowd(id: ArtistId, feature: V3 | null, side: { at: V3; facing: number } | null): PersonSpec[] {
  const talk = GALLERY_TALK[id] ?? FALLBACK;
  const people: PersonSpec[] = [];
  const keys: AvatarKey[] = ['f01', 'f02', 'f05', 'f06', 'm03', 'm04'];
  const n = ARTISTS.findIndex((a) => a.id === id);
  const pick = (k: number) => keys[(n * 2 + k) % keys.length];
  if (feature) {
    people.push(...pair([pick(0), pick(1)], [-2.1, feature[2] + 4.2], [-0.9, feature[2] + 5.3], feature, talk.a, talk.b));
  }
  if (side) {
    // Stand back from the work and to one side of it, so you can still look at it too.
    const nx = Math.sin(side.facing);
    const nz = Math.cos(side.facing);
    const at: [number, number] = [side.at[0] + nx * 2.3 - nz * 1.9, side.at[2] + nz * 2.3 + nx * 1.9];
    people.push({ avatar: pick(3), at, look: side.at, lines: talk.solo, delay: 2.4, period: 10 });
  }
  return people;
}

/* ------------------------------------------------------------------ */
/* The three bespoke rooms                                              */
/* ------------------------------------------------------------------ */

export const PICASSO_CROWD: PersonSpec[] = [
  {
    avatar: 'f05',
    at: [-4.2, -4.0],
    look: [-2.2, 1.5, -5.6],
    lines: [['Try the easel — you can make a Cubist picture!', 'point'], 'Cubism shows a face from several sides at once.'],
    delay: 1.5,
    period: 10,
  },
  {
    avatar: 'm03',
    at: [7.4, -1.2],
    look: [9.85, 3.1, -3.2],
    lines: ['That’s Picasso himself.', 'His paintings are still in copyright, so they’re described here.'],
    delay: 4,
    period: 11,
  },
  {
    avatar: 'm04',
    at: [4.9, -2.4],
    look: [2.8, 1.2, -4.2],
    lines: [['These fragments look like a Cubist sculpture.', 'point'], 'It changes as you walk round it.'],
    delay: 7,
    period: 12,
  },
];

export const CHOPIN_CROWD: PersonSpec[] = [
  ...pair(
    ['f02', 'm04'],
    [-3.3, 2.7],
    [-2.0, 3.7],
    [0, 1.0, 0.4],
    [['Someone play the Nocturne!', 'point'], 'He wrote it when he was about twenty.'],
    ['Shh — listen to the piano.', 'Paris salons must have felt like this.'],
  ),
  {
    avatar: 'f06',
    at: [5.3, 5.6],
    look: [6.6, 2.9, 7.94],
    lines: ['The “Heroic” Polonaise, in his own hand.', 'He wrote it in 1842.'],
    delay: 3,
    period: 11,
  },
];

export const THEATRE_CROWD: PersonSpec[] = [
  ...pair(
    ['m03', 'f05'],
    [-3.3, 2.5],
    [-1.9, 3.5],
    [0, 2.8, -4.5],
    [['Look — no curtains on this stage!', 'point'], 'We’re groundlings, standing in the yard.'],
    ['It cost a penny to stand here in 1600.', 'Shh, the play’s starting.'],
  ),
  {
    avatar: 'f01',
    at: [3.6, 2.8],
    look: [0, 2.8, -4.5],
    pointAt: [0, 8.4, -4.2],
    lines: [['That roof over the stage is called the Heavens.', 'point'], '“Wherefore art thou Romeo?”'],
    delay: 3,
    period: 10,
  },
];
