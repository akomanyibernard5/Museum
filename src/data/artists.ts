import { MORE_MINDS } from './minds';

/**
 * All artist content lives here, not inside components.
 *
 * To add another mind:
 *   1. Add the id to `ArtistId` and an entry to `ARTISTS` (with a free doorway).
 *   2. Add their works to `ROOM_WORKS` in data/collection.ts (and a gallery
 *      theme in data/galleries.ts), or build a bespoke room.
 *   3. Register it in `src/exhibits/registry.ts`.
 * The navigation, info panel, transitions, home page and hall read from this file.
 */

export type ArtistId =
  | 'picasso'
  | 'chopin'
  | 'shakespeare'
  | 'leonardo'
  | 'michelangelo'
  | 'rembrandt'
  | 'cezanne'
  | 'lautrec'
  | 'douglas'
  | 'bessie'
  | 'hughes'
  | 'frost'
  | 'voltaire'
  | 'chekhov'
  | 'dostoevsky';

/** Which Grand Hall wall a gallery opens from. */
export type LobbyWall = 'left' | 'back' | 'right';

/** Where a gallery's doorway is: a wall, and one of five places along it (−2 … 2, left to right as you face it). */
export interface Door {
  wall: LobbyWall;
  slot: -2 | -1 | 0 | 1 | 2;
}

/** The three wings of the museum. */
export type Field = 'art' | 'music' | 'words';
export const FIELDS: Record<Field, string> = { art: 'Visual art', music: 'Music', words: 'Words' };

export interface Artist {
  id: ArtistId;
  name: string;
  shortName: string;
  lifespan: string;
  birthPlace: string;
  country: string;
  discipline: string;
  /** What to call them: "painter", "composer", "playwright". */
  role: string;
  /** Roman numeral shown on signs ("Gallery I"). */
  gallery: string;
  exhibitTitle: string;
  tagline: string;
  biography: string;
  significance: string;
  interestingFact: string;
  instructions: string[];
  accent: {
    primary: string;
    secondary: string;
    glow: string;
  };
  door: Door;
  field: Field;
  /** Shown framed inside the gallery's doorway in the Grand Hall. */
  portrait: string;
  /** One sentence about the room, for the home page. */
  summary: string;
}

export const ARTISTS: Artist[] = [
  {
    id: 'picasso',
    name: 'Pablo Picasso',
    shortName: 'Picasso',
    lifespan: '1881 – 1973',
    birthPlace: 'Málaga, Spain',
    country: 'Spain',
    discipline: 'Painting · Sculpture · Printmaking · Ceramics',
    role: 'painter',
    gallery: 'I',
    exhibitTitle: 'Many Viewpoints',
    tagline: 'One subject, seen from every side at once.',
    biography:
      'Born in Málaga, Picasso was drawing seriously as a child and spent most of his adult life in France. He moved through distinct periods: the melancholy Blue Period, the warmer Rose Period, then Cubism, which he developed with Georges Braque from around 1907.',
    significance:
      'Picasso challenged the idea that the world must be represented from a single perspective. Cubism allows objects to be explored through multiple viewpoints. That idea reshaped painting, sculpture and design for the rest of the twentieth century.',
    interestingFact:
      'His full baptismal name is famously long: Pablo Diego José Francisco de Paula Juan Nepomuceno María de los Remedios Cipriano de la Santísima Trinidad Ruiz y Picasso.',
    instructions: [
      'Walk along the left wall for Picasso’s periods and best-known works, and the right wall for photographs of him.',
      'Walk up to the easel and press E to open the Cubist Studio.',
      'Select, drag, rotate and recolour shapes, or generate a new composition. It appears live on the large canvas: your own Cubist picture, made here.',
      'Click the floating sculpture to break it into fragments, one subject seen from many sides.',
      'Walk back out through the door to return to the Grand Hall.',
    ],
    accent: { primary: '#c8553d', secondary: '#2f5d8a', glow: '#f2a65a' },
    door: { wall: 'left', slot: 0 },
    field: 'art',
    portrait: '/art/picasso-portrait-1908.jpg',
    summary: 'A white gallery: his periods, his photographs, and a studio where you make a Cubist picture of your own.',
  },
  {
    id: 'chopin',
    name: 'Frédéric Chopin',
    shortName: 'Chopin',
    lifespan: '1810 – 1849',
    birthPlace: 'Żelazowa Wola, Duchy of Warsaw (Poland)',
    country: 'Poland',
    discipline: 'Composition · Piano',
    role: 'composer',
    gallery: 'II',
    exhibitTitle: 'The Singing Piano',
    tagline: 'Poetry written for eighty-eight keys.',
    biography:
      'A child prodigy in Warsaw, Chopin was publishing music by the age of seven. At twenty he left Poland and settled in Paris, where he taught, composed and performed mostly in intimate salons rather than large concert halls.',
    significance:
      'Chopin made the piano sing. He turned small forms such as the nocturne, the étude and the mazurka into deeply personal poetry, and wove the dances of his Polish homeland into Romantic concert music. Almost everything he wrote features the piano.',
    interestingFact:
      'Chopin is buried in Paris, but his heart was carried back to Warsaw by his sister. It rests inside a pillar of the Church of the Holy Cross.',
    instructions: [
      'Walk up to the piano and press E to sit down at it.',
      'Listen to four of Chopin’s real works in the recital list: a nocturne, a prelude, a waltz and a polonaise.',
      'Or play yourself: click the keys, or use A W S E D F T G Y H U J K O L P ; \' on your keyboard. Z and X change octave.',
      'The wall texts introduce his nocturnes, preludes, dances and études. Press E in front of one to listen.',
      'Walk back out through the door to return to the Grand Hall.',
    ],
    accent: { primary: '#6f9dff', secondary: '#1a2d5a', glow: '#bcd6ff' },
    door: { wall: 'back', slot: 0 },
    field: 'music',
    portrait: '/art/chopin-photo-1849.jpg',
    summary: 'A moonlit salon with his piano, four of his works in real recordings, his portraits and his manuscripts.',
  },
  {
    id: 'shakespeare',
    name: 'William Shakespeare',
    shortName: 'Shakespeare',
    lifespan: '1564 – 1616',
    birthPlace: 'Stratford-upon-Avon, England',
    country: 'England',
    discipline: 'Playwriting · Poetry · Acting',
    role: 'playwright',
    gallery: 'III',
    exhibitTitle: 'All the World’s a Stage',
    tagline: 'All the world’s a stage, and all the men and women merely players.',
    biography:
      'Baptised in Stratford-upon-Avon in 1564, Shakespeare built his career in London as an actor, playwright and shareholder in the Lord Chamberlain’s Men, later the King’s Men, whose home from 1599 was the Globe Theatre.',
    significance:
      'His roughly 38 plays and 154 sonnets explore love, ambition, jealousy and power with a psychological depth that still feels modern. His stories and phrases run through literature, film and everyday English.',
    interestingFact:
      'Seven years after his death, two fellow actors collected his plays in the First Folio (1623). Without it, around 18 plays, including Macbeth and The Tempest, might have been lost.',
    instructions: [
      'You stand in the yard of an Elizabethan playhouse, like the Globe, where the “groundlings” watched for a penny.',
      'Walk up to the front of the stage and press E to open tonight’s repertoire: Romeo and Juliet, Macbeth and Hamlet.',
      'Every line is Shakespeare’s own, with its act and scene. Choose which scene to see next and collect them all.',
      'Click the script to reveal the lines faster. Walk back out through the door to return to the Grand Hall.',
    ],
    accent: { primary: '#b3263a', secondary: '#5a3a1c', glow: '#ffcf8a' },
    door: { wall: 'right', slot: 0 },
    field: 'words',
    portrait: '/art/shakespeare-chandos.jpg',
    summary: 'An Elizabethan playhouse like the Globe, where scenes from Romeo and Juliet, Macbeth and Hamlet are played in his words.',
  },
  ...MORE_MINDS,
];

export const ARTIST_BY_ID = Object.fromEntries(ARTISTS.map((a) => [a.id, a])) as Record<ArtistId, Artist>;
