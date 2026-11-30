import type { ArtistId } from './artists';
import { GALLERY_ITEMS } from './galleries';

/**
 * The works hung on the Grand Hall walls, beside each gallery's doorway.
 *
 * Every image here is in the public domain (sources and licences are listed
 * with each item and in the README). Picasso's paintings are still under
 * copyright, so his wall shows public-domain photographs of the artist and
 * wall texts about his best-known works instead of reproductions.
 */

export interface CollectionItem {
  id: string;
  artist: ArtistId;
  title: string;
  date: string;
  kind: 'image' | 'text';
  /** For images: the file in /public/art and its width ÷ height. */
  image?: string;
  aspect?: number;
  /** Short wall-label description. */
  caption: string;
  /** Longer text for the detail view (poems, excerpts...). */
  text?: string[];
  /** Where it was made / what it is. */
  medium: string;
  credit: string;
  /** Which side of the doorway (−1 left, +1 right, facing the wall) and how far from it (0 near, 1 far). */
  side: -1 | 1;
  slot: 0 | 1;
  /** A recording to offer in the detail view. */
  listen?: RecordingId;
  /** Size multiplier on the wall. */
  scale?: number;
}

export type RecordingId = 'nocturne' | 'prelude' | 'waltz' | 'polonaise' | 'downhearted' | 'stlouis';

export interface Recording {
  id: RecordingId;
  artist: ArtistId;
  title: string;
  /** Popular name, if any. */
  nickname?: string;
  composed: string;
  src: string;
  performer: string;
  credit: string;
}

/** Real recordings of Chopin's music (Wikimedia Commons; licences listed). */
export const RECORDINGS: Record<RecordingId, Recording> = {
  nocturne: {
    id: 'nocturne',
    artist: 'chopin',
    title: 'Nocturne in E-flat major, Op. 9 No. 2',
    composed: '1830–1832',
    src: '/audio/chopin-nocturne-op9-2.mp3',
    performer: 'Unnamed pianist',
    credit: 'Public-domain recording, Wikimedia Commons (“Frederic Chopin - Nocturne Eb major Opus 9, number 2.ogg”).',
  },
  prelude: {
    id: 'prelude',
    artist: 'chopin',
    title: 'Prelude in E minor, Op. 28 No. 4',
    composed: '1838–1839',
    src: '/audio/chopin-prelude-op28-4.mp3',
    performer: 'Porticodoro / SmartCGArt Media Productions',
    credit: 'Porticodoro / SmartCGArt Media Productions, CC BY 3.0, Wikimedia Commons (“FChopinPreludeOp28n4.OGG”).',
  },
  waltz: {
    id: 'waltz',
    artist: 'chopin',
    title: 'Waltz in D-flat major, Op. 64 No. 1',
    nickname: '“Minute” Waltz',
    composed: '1846–1847',
    src: '/audio/chopin-waltz-op64-1.mp3',
    performer: 'Sigrid Schneevoigt (recorded 1931)',
    credit: 'Sigrid Schneevoigt, 1931. Public domain (via Europeana), Wikimedia Commons (“Chopin Minute Waltz.ogg”).',
  },
  polonaise: {
    id: 'polonaise',
    artist: 'chopin',
    title: 'Polonaise in A-flat major, Op. 53',
    nickname: '“Heroic” Polonaise',
    composed: '1842',
    src: '/audio/chopin-polonaise-op53.mp3',
    performer: 'Giorgi Latsabidze',
    credit: 'Giorgi Latsabidze. Public domain, Wikimedia Commons (“Latsabidze plays Polonaise in A flat, Op. 53.ogg”).',
  },
  downhearted: {
    id: 'downhearted',
    artist: 'bessie',
    title: 'Downhearted Blues',
    composed: '1923 (song by Alberta Hunter and Lovie Austin)',
    src: '/audio/bessie-downhearted-blues-1923.mp3',
    performer: 'Bessie Smith, with Clarence Williams, piano (Columbia, 1923)',
    credit: 'Bessie Smith, 1923 recording. Public domain in the United States, Wikimedia Commons (“Bessie Smith - Downhearted Blues (1923).ogg”).',
  },
  stlouis: {
    id: 'stlouis',
    artist: 'bessie',
    title: 'The St. Louis Blues',
    composed: '1925 (song by W. C. Handy)',
    src: '/audio/bessie-st-louis-blues-1925.m4a',
    performer: 'Bessie Smith, with Louis Armstrong, cornet, and Fred Longshaw, harmonium (Columbia, 1925)',
    credit: 'Bessie Smith and Louis Armstrong, 1925 recording. Public domain in the United States, Wikimedia Commons (“Bessie Smith and Louis Armstrong - The St. Louis Blues (1925).mp3”).',
  },
};
export const RECORDING_IDS = Object.keys(RECORDINGS) as RecordingId[];

export const SONNET_18 = [
  "Shall I compare thee to a summer's day?",
  'Thou art more lovely and more temperate:',
  'Rough winds do shake the darling buds of May,',
  "And summer's lease hath all too short a date;",
  'Sometime too hot the eye of heaven shines,',
  'And often is his gold complexion dimm’d;',
  'And every fair from fair sometime declines,',
  'By chance or nature’s changing course untrimm’d;',
  'But thy eternal summer shall not fade,',
  'Nor lose possession of that fair thou ow’st;',
  'Nor shall Death brag thou wander’st in his shade,',
  'When in eternal lines to time thou grow’st:',
  'So long as men can breathe or eyes can see,',
  'So long lives this, and this gives life to thee.',
];

/** Formerly hung in the Grand Hall; now placed inside the Chopin and Shakespeare rooms (see ROOM_WORKS). */
const HALL_ITEMS: CollectionItem[] = [
  /* ---------------- Picasso (left wall) ---------------- */
  {
    id: 'picasso-portrait',
    artist: 'picasso',
    title: 'Portrait of Pablo Picasso',
    date: '1908',
    kind: 'image',
    image: '/art/picasso-portrait-1908.jpg',
    aspect: 446 / 619,
    caption: 'Picasso at 26, the year after Les Demoiselles d’Avignon.',
    medium: 'Photograph',
    credit: 'Anonymous photographer, 1908. Public domain, via Wikimedia Commons.',
    side: -1,
    slot: 0,
  },
  {
    id: 'picasso-studio',
    artist: 'picasso',
    title: 'Picasso in his Montmartre studio',
    date: '1908',
    kind: 'image',
    image: '/art/picasso-studio-1908.jpg',
    aspect: 753 / 1003,
    caption: 'At the Bateau-Lavoir in Paris, where Cubism began.',
    medium: 'Photograph',
    credit: 'Gelett Burgess, 1908. Public domain, via Wikimedia Commons.',
    side: -1,
    slot: 1,
  },
  {
    id: 'picasso-demoiselles',
    artist: 'picasso',
    title: 'Les Demoiselles d’Avignon',
    date: '1907',
    kind: 'text',
    caption: 'The painting that broke the single viewpoint.',
    text: [
      'Five figures, their faces turned into masks and their bodies into sharp, flat planes. Some are seen from the front and the side at the same time.',
      'Friends who saw it in Picasso’s studio were shocked. Within a few years it had opened the way to Cubism.',
      'Oil on canvas, 243.9 × 233.7 cm. Museum of Modern Art, New York.',
    ],
    medium: 'Wall text (the painting is still under copyright)',
    credit: 'Text written for this museum.',
    side: 1,
    slot: 0,
  },
  {
    id: 'picasso-guernica',
    artist: 'picasso',
    title: 'Guernica',
    date: '1937',
    kind: 'text',
    caption: 'A protest against the bombing of a Basque town.',
    text: [
      'Painted in about five weeks after the bombing of Guernica during the Spanish Civil War, in black, white and grey.',
      'A screaming mother, a fallen soldier, a wounded horse and a bull: Cubist fragments used to show what war does to people.',
      'Oil on canvas, 349.3 × 776.6 cm. Museo Reina Sofía, Madrid.',
    ],
    medium: 'Wall text (the painting is still under copyright)',
    credit: 'Text written for this museum.',
    side: 1,
    slot: 1,
  },

  /* ---------------- Chopin (back wall) ---------------- */
  {
    id: 'chopin-photo',
    artist: 'chopin',
    title: 'Frédéric Chopin',
    date: '1849',
    kind: 'image',
    image: '/art/chopin-photo-1849.jpg',
    aspect: 1180 / 1664,
    caption: 'The only known photograph of Chopin, taken in the last year of his life.',
    medium: 'Daguerreotype',
    credit: 'Louis-Auguste Bisson, 1849. Public domain, via Wikimedia Commons.',
    side: -1,
    slot: 0,
    listen: 'nocturne',
  },
  {
    id: 'chopin-delacroix',
    artist: 'chopin',
    title: 'Portrait of Frédéric Chopin',
    date: '1838',
    kind: 'image',
    image: '/art/chopin-delacroix-1838.jpg',
    aspect: 1280 / 1597,
    caption: 'Painted by his friend Eugène Delacroix.',
    medium: 'Oil on canvas · Musée du Louvre, Paris',
    credit: 'Eugène Delacroix, 1838. Public domain, via Wikimedia Commons.',
    side: -1,
    slot: 1,
    listen: 'waltz',
  },
  {
    id: 'chopin-prelude',
    artist: 'chopin',
    title: 'Prelude in E minor, Op. 28 No. 4',
    date: '1838',
    kind: 'image',
    image: '/art/chopin-prelude-op28-4-manuscript.jpg',
    aspect: 1280 / 989,
    caption: 'Chopin’s own manuscript. The prelude was played at his funeral.',
    medium: 'Autograph manuscript',
    credit: 'Fryderyk Chopin, 1838. Public domain, via Wikimedia Commons.',
    side: 1,
    slot: 0,
    listen: 'prelude',
  },
  {
    id: 'chopin-polonaise',
    artist: 'chopin',
    title: 'Polonaise in A-flat major, Op. 53 “Heroic”',
    date: '1842',
    kind: 'image',
    image: '/art/chopin-polonaise-op53-manuscript.jpg',
    aspect: 1280 / 986,
    caption: 'A proud Polish dance, written in Chopin’s hand.',
    medium: 'Autograph manuscript',
    credit: 'Fryderyk Chopin, 1842. Public domain, via Wikimedia Commons.',
    side: 1,
    slot: 1,
    listen: 'polonaise',
  },

  /* ---------------- Shakespeare (right wall) ---------------- */
  {
    id: 'shakespeare-chandos',
    artist: 'shakespeare',
    title: 'The Chandos portrait',
    date: 'c. 1600–1610',
    kind: 'image',
    image: '/art/shakespeare-chandos.jpg',
    aspect: 1280 / 1631,
    caption: 'Probably the only portrait of Shakespeare painted from life.',
    medium: 'Oil on canvas · National Portrait Gallery, London',
    credit: 'Attributed to John Taylor. Public domain, via Wikimedia Commons.',
    side: -1,
    slot: 0,
  },
  {
    id: 'shakespeare-folio',
    artist: 'shakespeare',
    title: 'Title page of the First Folio',
    date: '1623',
    kind: 'image',
    image: '/art/shakespeare-first-folio-1623.jpg',
    aspect: 950 / 1513,
    caption: '36 plays collected by his fellow actors, with Martin Droeshout’s engraving.',
    text: [
      'To be, or not to be, that is the question:',
      'Whether ’tis nobler in the mind to suffer',
      'The slings and arrows of outrageous fortune,',
      'Or to take arms against a sea of troubles',
      'And by opposing end them.',
      '— Hamlet, Act 3, Scene 1',
    ],
    medium: 'Printed book, engraving',
    credit: 'Martin Droeshout (engraving), 1623. Public domain, via Wikimedia Commons.',
    side: -1,
    slot: 1,
  },
  {
    id: 'shakespeare-sonnets',
    artist: 'shakespeare',
    title: 'Shake-speares Sonnets',
    date: '1609',
    kind: 'image',
    image: '/art/shakespeare-sonnets-1609.jpg',
    aspect: 1065 / 1536,
    caption: 'The first edition of the 154 sonnets.',
    medium: 'Printed book, title page',
    credit: 'Thomas Thorpe (publisher), 1609. Public domain, via Wikimedia Commons.',
    side: 1,
    slot: 0,
  },
  {
    id: 'shakespeare-sonnet-18',
    artist: 'shakespeare',
    title: 'Sonnet 18',
    date: '1609',
    kind: 'text',
    caption: '“Shall I compare thee to a summer’s day?”',
    text: SONNET_18,
    medium: 'Poem',
    credit: 'William Shakespeare. Public domain.',
    side: 1,
    slot: 1,
  },
];

/* ------------------------------------------------------------------ */
/* Inside the galleries                                                 */
/* ------------------------------------------------------------------ */

/** A work hung inside a gallery room: `at` is its centre, `facing` the direction it faces (radians). */
export interface RoomWork extends Omit<CollectionItem, 'side' | 'slot'> {
  at: [number, number, number];
  facing: number;
}

const roomText = (artist: ArtistId, id: string, title: string, date: string, caption: string, text: string[], at: [number, number, number], facing: number): RoomWork => ({
  id,
  artist,
  title,
  date,
  kind: 'text',
  caption,
  text,
  medium: 'Wall text',
  credit: 'Text written for this museum.',
  at,
  facing,
});

export const ROOM_WORKS: Partial<Record<ArtistId, RoomWork[]>> & Record<'picasso' | 'chopin' | 'shakespeare', RoomWork[]> = {
  // Gallery I: Picasso's periods along the left wall (facing +x), photographs on the right wall (facing −x).
  picasso: [
    roomText('picasso', 'picasso-blue', 'The Blue Period', '1901–1904', 'Poverty and grief, painted in cold blues.', [
      'After the death of his friend Carles Casagemas in 1901, Picasso painted beggars, the blind and the lonely in shades of blue.',
      'Key works: The Old Guitarist (1903–04, Art Institute of Chicago); La Vie (1903, Cleveland Museum of Art).',
    ], [-9.85, 3, -5.6], Math.PI / 2),
    roomText('picasso', 'picasso-rose', 'The Rose Period', '1904–1906', 'Circus families in warmer pinks and earth tones.', [
      'Settled in Paris, he turned to acrobats and harlequins, painted in softer pinks, oranges and greys.',
      'Key works: Family of Saltimbanques (1905, National Gallery of Art, Washington); Boy with a Pipe (1905).',
    ], [-9.85, 3, -1.9], Math.PI / 2),
    roomText('picasso', 'picasso-cubism', 'Cubism', '1907–1914', 'One subject seen from several viewpoints at once.', [
      'Les Demoiselles d’Avignon (1907, Museum of Modern Art, New York) broke with single-point perspective.',
      'With Georges Braque he developed Cubism: Portrait of Daniel-Henry Kahnweiler (1910, Art Institute of Chicago). Still Life with Chair Caning (1912, Musée Picasso, Paris) was one of the first collages in modern art.',
    ], [-9.85, 3, 1.8], Math.PI / 2),
    roomText('picasso', 'picasso-later', 'Guernica and after', '1937–1973', 'Protest, sculpture and ceramics.', [
      'Guernica (1937, Museo Reina Sofía, Madrid) answered the bombing of the Basque town in the Spanish Civil War.',
      'Later: Bull’s Head (1942), made from a bicycle seat and handlebars; thousands of ceramics at Vallauris; and the Chicago Picasso (1967) in Daley Plaza.',
    ], [-9.85, 3, 5.5], Math.PI / 2),
    {
      id: 'picasso-room-portrait',
      artist: 'picasso',
      title: 'Portrait of Pablo Picasso',
      date: '1908',
      kind: 'image',
      image: '/art/picasso-portrait-1908.jpg',
      aspect: 446 / 619,
      caption: 'Picasso at 26, in Paris.',
      medium: 'Photograph',
      credit: 'Anonymous photographer, 1908. Public domain, via Wikimedia Commons.',
      at: [9.85, 3.1, -3.2],
      facing: -Math.PI / 2,
    },
    {
      id: 'picasso-room-studio',
      artist: 'picasso',
      title: 'Picasso in his Montmartre studio',
      date: '1908',
      kind: 'image',
      image: '/art/picasso-studio-1908.jpg',
      aspect: 753 / 1003,
      caption: 'At the Bateau-Lavoir, surrounded by work in progress.',
      medium: 'Photograph',
      credit: 'Gelett Burgess, 1908. Public domain, via Wikimedia Commons.',
      at: [9.85, 3.1, 1.6],
      facing: -Math.PI / 2,
    },
  ],
  // Gallery II: Chopin's genres on the side walls of the salon.
  chopin: [
    roomText('chopin', 'chopin-nocturnes', 'The Nocturnes', '1827–1846', 'Night pieces in which the piano sings.', [
      'Chopin wrote 21 nocturnes. Over a soft, rippling accompaniment, the right hand carries a long, ornamented melody, like an opera singer.',
      'Listen: Nocturne in E-flat major, Op. 9 No. 2 (1830–32).',
    ], [-8.85, 2.9, -2.4], Math.PI / 2),
    roomText('chopin', 'chopin-preludes', 'The 24 Preludes, Op. 28', '1835–1839', 'One short piece in each of the 24 keys.', [
      'Finished in Majorca in the winter of 1838–39, partly on a borrowed piano. Some last less than a minute.',
      'Listen: Prelude in E minor, Op. 28 No. 4, which was played at his funeral.',
    ], [-8.85, 2.9, 2.2], Math.PI / 2),
    roomText('chopin', 'chopin-dances', 'Polonaises and Mazurkas', '1817–1849', 'The dances of his Polish homeland.', [
      'Chopin left Poland in 1830 and never returned. In about 60 mazurkas and his polonaises he kept its folk rhythms alive.',
      'Listen: Polonaise in A-flat major, Op. 53, the “Heroic” (1842).',
    ], [8.85, 2.9, -2.4], -Math.PI / 2),
    roomText('chopin', 'chopin-waltzes', 'Waltzes, Études and Ballades', '1829–1847', 'Salon dances, studies and four great story-poems.', [
      'His 27 études turned finger exercises into concert music; his four ballades invented a new kind of piano piece.',
      'Listen: Waltz in D-flat major, Op. 64 No. 1, the “Minute” Waltz (1846–47).',
    ], [8.85, 2.9, 2.2], -Math.PI / 2),
  ],
  // Gallery III: two wall texts on stands in the playhouse yard.
  shakespeare: [
  {
    id: 'globe-history',
    artist: 'shakespeare',
    title: 'The Globe',
    date: '1599–1642',
    kind: 'text',
    caption: 'The playhouse Shakespeare wrote for.',
    text: [
      'Built in 1599 on Bankside in Southwark, London, by Shakespeare’s company, the Lord Chamberlain’s Men, using timbers from their old playhouse, The Theatre.',
      'In 1613 a cannon fired during a performance of Henry VIII set the thatch alight and the Globe burned down. It was rebuilt in 1614 and closed in 1642.',
      'Shakespeare’s Globe, a reconstruction near the original site, opened in 1997.',
    ],
    medium: 'Wall text',
    credit: 'Text written for this museum.',
    at: [-5.6, 2.1, 6.9],
    facing: Math.PI - 0.62,
  },
  {
    id: 'globe-groundlings',
    artist: 'shakespeare',
    title: 'The groundlings',
    date: 'c. 1600',
    kind: 'text',
    caption: 'A penny to stand in the yard.',
    text: [
      'Standing in the open yard, close enough to touch the stage, cost a penny. A seat in the galleries cost more, and a cushion more again.',
      'Plays were performed in the afternoon, by daylight, with no scenery: Shakespeare’s words told the audience where they were, and whether it was night.',
      'All the women’s parts, from Juliet to Lady Macbeth, were played by boys.',
    ],
    medium: 'Wall text',
    credit: 'Text written for this museum.',
    at: [5.6, 2.1, 6.9],
    facing: Math.PI + 0.62,
  },
  ],
};

/** Where the former hall works hang now: Chopin's on the salon's front wall, Shakespeare's on stands in the yard. */
const PLACE: Record<string, { at: [number, number, number]; facing: number }> = {
  'chopin-photo': { at: [-3.4, 2.9, 7.94], facing: Math.PI },
  'chopin-delacroix': { at: [-6.6, 2.9, 7.94], facing: Math.PI },
  'chopin-prelude': { at: [3.4, 2.9, 7.94], facing: Math.PI },
  'chopin-polonaise': { at: [6.6, 2.9, 7.94], facing: Math.PI },
  'shakespeare-chandos': { at: [-7.6, 2.1, 2.6], facing: 1.896 },
  'shakespeare-folio': { at: [7.6, 2.1, 2.6], facing: -1.896 },
  'shakespeare-sonnets': { at: [-7.3, 2.1, -0.8], facing: 1.462 },
  'shakespeare-sonnet-18': { at: [7.3, 2.1, -0.8], facing: -1.462 },
};
for (const item of HALL_ITEMS) {
  const place = PLACE[item.id];
  if (!place) continue; // Picasso's hall texts duplicate his room
  const { side: _side, slot: _slot, ...rest } = item;
  (ROOM_WORKS[item.artist] ??= []).push({ ...rest, ...place });
}

ROOM_WORKS.chopin[0].listen = 'nocturne';
ROOM_WORKS.chopin[1].listen = 'prelude';
ROOM_WORKS.chopin[2].listen = 'polonaise';
ROOM_WORKS.chopin[3].listen = 'waltz';

/** Every work in the museum that can be opened in the close-up view. */
export const ALL_WORKS: CollectionItem[] = [
  ...Object.values(ROOM_WORKS)
    .flat()
    .map((c) => ({ ...c, side: 1 as const, slot: 0 as const })),
  ...GALLERY_ITEMS,
];
export const COLLECTION_BY_ID = Object.fromEntries(ALL_WORKS.map((c) => [c.id, c])) as Record<string, CollectionItem>;
