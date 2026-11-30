import { ARTIST_BY_ID, type ArtistId } from './artists';
import type { CollectionItem, RecordingId } from './collection';
import type { SurfaceName } from '../scenes/surfaces';

/**
 * Galleries IV–XV are built from this data by one room template
 * (exhibits/gallery/GalleryRoom.tsx): a theme, the works on the walls,
 * and optionally texts to read at a desk or records to play on a gramophone.
 *
 * Every image is public domain or openly licensed (credited per work); every
 * text is from a public-domain edition, quoted exactly (sources given).
 */

export interface GalleryWork extends Omit<CollectionItem, 'side' | 'slot' | 'artist'> {
  /** Size multiplier on the wall (the back-wall work is usually larger). */
  scale?: number;
}

export interface Reading {
  title: string;
  /** Where the text first appeared, and the edition used. */
  source: string;
  credit: string;
  /** Verse lines (poems) or paragraphs (prose). Empty strings separate stanzas. */
  lines: string[];
  verse: boolean;
}

export interface GalleryTheme {
  wall: string;
  trim: string;
  ceiling: string;
  floor: SurfaceName;
  floorTint: string;
  /** Warm or cool light, and how bright the room is (0..1). */
  light: string;
  brightness: number;
  /** Footsteps. */
  surface: 'stone' | 'wood' | 'parquet' | 'concrete';
}

export interface Gallery {
  id: ArtistId;
  theme: GalleryTheme;
  /** In hanging order: the first fills the back wall, then left wall, right wall, beside the door. */
  works: GalleryWork[];
  readings?: Reading[];
  records?: RecordingId[];
}

const pd = (who: string) => `${who}. Public domain, via Wikimedia Commons.`;

const img = (
  path: string,
  w: number,
  h: number,
  rest: Omit<GalleryWork, 'kind' | 'image' | 'aspect' | 'id'> & { id?: string },
): GalleryWork => ({
  id: rest.id ?? path.replace(/^\/art\//, '').replace(/\.jpg$/, '').replace('/', '-'),
  kind: 'image',
  image: path,
  aspect: w / h,
  ...rest,
});

/* ------------------------------------------------------------------ */
/* Themes                                                               */
/* ------------------------------------------------------------------ */

const T = {
  renaissance: { wall: '#6e2f2a', trim: '#c9a45c', ceiling: '#2a1f1a', floor: 'marble_01', floorTint: '#b7ab98', light: '#ffe6c4', brightness: 0.8, surface: 'stone' },
  marble: { wall: '#d9d3c8', trim: '#a8a29a', ceiling: '#e8e3da', floor: 'marble_01', floorTint: '#e0d8cc', light: '#fff4e6', brightness: 0.95, surface: 'stone' },
  dutch: { wall: '#2f3b33', trim: '#b08a4f', ceiling: '#1a1714', floor: 'oak_wood_planks', floorTint: '#8a6a52', light: '#ffd9a8', brightness: 0.6, surface: 'wood' },
  provence: { wall: '#e9e1cf', trim: '#8a7a5a', ceiling: '#f2ede2', floor: 'herringbone_parquet', floorTint: '#c7a987', light: '#fff2dc', brightness: 1, surface: 'parquet' },
  cabaret: { wall: '#7a1f22', trim: '#d4af5f', ceiling: '#1a0d0d', floor: 'herringbone_parquet', floorTint: '#7a5a44', light: '#ffc9a0', brightness: 0.7, surface: 'parquet' },
  harlem: { wall: '#2f2a4e', trim: '#c79a4a', ceiling: '#17142a', floor: 'oak_wood_planks', floorTint: '#6e5a48', light: '#ffd9a8', brightness: 0.7, surface: 'wood' },
  lounge: { wall: '#3b2418', trim: '#d18b3a', ceiling: '#1a100b', floor: 'herringbone_parquet', floorTint: '#6e4c36', light: '#ffc58a', brightness: 0.6, surface: 'parquet' },
  study: { wall: '#2a3550', trim: '#b8955a', ceiling: '#151a28', floor: 'oak_wood_planks', floorTint: '#7a5f4a', light: '#ffdcb0', brightness: 0.7, surface: 'wood' },
  woods: { wall: '#dfe3df', trim: '#7a8a8f', ceiling: '#eef0ec', floor: 'oak_wood_planks', floorTint: '#b39a80', light: '#f2f6ff', brightness: 0.95, surface: 'wood' },
  library: { wall: '#3f3550', trim: '#c9a45c', ceiling: '#1f1a28', floor: 'herringbone_parquet', floorTint: '#7a5a44', light: '#ffe2bc', brightness: 0.75, surface: 'parquet' },
  dacha: { wall: '#c9d6cf', trim: '#6f8a7e', ceiling: '#e6ece8', floor: 'oak_wood_planks', floorTint: '#a8907a', light: '#fff4e6', brightness: 0.9, surface: 'wood' },
  petersburg: { wall: '#4a2f2a', trim: '#a37a4a', ceiling: '#1c1411', floor: 'oak_wood_planks', floorTint: '#6e5444', light: '#ffcf9a', brightness: 0.55, surface: 'wood' },
} satisfies Record<string, GalleryTheme>;

/* ------------------------------------------------------------------ */
/* Galleries                                                            */
/* ------------------------------------------------------------------ */

export const GALLERIES: Partial<Record<ArtistId, Gallery>> = {
  leonardo: {
    id: 'leonardo',
    theme: T.renaissance,
    works: [
      img('/art/leonardo/last-supper.jpg', 1400, 761, { title: 'The Last Supper', date: '1495–1498', medium: 'Tempera and oil on plaster · Santa Maria delle Grazie, Milan', caption: 'The moment Christ says that one of the twelve will betray him.', credit: pd('Leonardo da Vinci'), scale: 2.1 }),
      img('/art/leonardo/mona-lisa.jpg', 939, 1400, { title: 'Mona Lisa', date: 'c. 1503–1519', medium: 'Oil on poplar panel · Musée du Louvre, Paris', caption: 'Probably Lisa Gherardini, wife of a Florentine silk merchant.', credit: pd('Leonardo da Vinci') }),
      img('/art/leonardo/ermine.jpg', 1033, 1400, { title: 'Lady with an Ermine', date: 'c. 1489–1491', medium: 'Oil on walnut panel · National Museum, Kraków', caption: 'Cecilia Gallerani, painted at the court of Milan.', credit: pd('Leonardo da Vinci') }),
      img('/art/leonardo/vitruvian.jpg', 1017, 1400, { title: 'Vitruvian Man', date: 'c. 1490', medium: 'Pen and ink on paper · Gallerie dell’Accademia, Venice', caption: 'The proportions of the human body, after the Roman architect Vitruvius.', credit: pd('Leonardo da Vinci') }),
      img('/art/leonardo/self-portrait.jpg', 898, 1400, { title: 'Presumed self-portrait', date: 'c. 1512', medium: 'Red chalk on paper · Royal Library, Turin', caption: 'Traditionally thought to show Leonardo around the age of sixty.', credit: pd('Leonardo da Vinci') }),
    ],
  },
  michelangelo: {
    id: 'michelangelo',
    theme: T.marble,
    works: [
      img('/art/michelangelo/adam.jpg', 1400, 635, { title: 'The Creation of Adam', date: 'c. 1508–1512', medium: 'Fresco · Sistine Chapel ceiling, Vatican City', caption: 'God reaches out to give life to the first man.', credit: pd('Michelangelo Buonarroti'), scale: 2.2 }),
      img('/art/michelangelo/sibyl.jpg', 932, 1400, { title: 'The Delphic Sibyl', date: 'c. 1509', medium: 'Fresco · Sistine Chapel ceiling, Vatican City', caption: 'One of the prophetesses painted around the ceiling.', credit: pd('Michelangelo Buonarroti') }),
      img('/art/michelangelo/pieta.jpg', 1400, 1292, { title: 'Pietà', date: '1498–1499', medium: 'Marble · St Peter’s Basilica, Vatican City (photograph)', caption: 'Mary holding the body of Christ, carved when Michelangelo was in his early twenties.', credit: 'Photograph released under CC0, via Wikimedia Commons.' }),
      img('/art/michelangelo/david.jpg', 933, 1400, { title: 'David', date: '1501–1504', medium: 'Marble, 5.17 m tall · Galleria dell’Accademia, Florence (photograph)', caption: 'The young hero before his fight with Goliath, carved from a single block.', credit: 'Photograph by Jörg Bittner Unna, CC BY 3.0, via Wikimedia Commons.' }),
      img('/art/michelangelo/portrait.jpg', 1007, 1400, { title: 'Portrait of Michelangelo', date: 'c. 1545', medium: 'Oil on wood · by Daniele da Volterra', caption: 'Painted by his friend and follower Daniele da Volterra.', credit: pd('Daniele da Volterra') }),
    ],
  },
  rembrandt: {
    id: 'rembrandt',
    theme: T.dutch,
    works: [
      img('/art/rembrandt/night-watch.jpg', 1400, 1139, { title: 'The Night Watch', date: '1642', medium: 'Oil on canvas · Rijksmuseum, Amsterdam', caption: 'A militia company led by Captain Frans Banninck Cocq, caught in motion.', credit: pd('Rembrandt van Rijn'), scale: 1.65 }),
      img('/art/rembrandt/anatomy.jpg', 1400, 1054, { title: 'The Anatomy Lesson of Dr Nicolaes Tulp', date: '1632', medium: 'Oil on canvas · Mauritshuis, The Hague', caption: 'The group portrait that made him famous in Amsterdam, at 26.', credit: pd('Rembrandt van Rijn') }),
      img('/art/rembrandt/jewish-bride.jpg', 1400, 1018, { title: 'The Jewish Bride', date: 'c. 1665–1669', medium: 'Oil on canvas · Rijksmuseum, Amsterdam', caption: 'A couple, perhaps as biblical figures, in a tender embrace.', credit: pd('Rembrandt van Rijn') }),
      img('/art/rembrandt/prodigal.jpg', 1091, 1400, { title: 'The Return of the Prodigal Son', date: 'c. 1668', medium: 'Oil on canvas · Hermitage Museum, Saint Petersburg', caption: 'The father forgives the son who wasted his inheritance.', credit: pd('Rembrandt van Rijn') }),
      img('/art/rembrandt/self-portrait.jpg', 1081, 1400, { title: 'Self-Portrait', date: '1659', medium: 'Oil on canvas · National Gallery of Art, Washington', caption: 'Painted three years after his bankruptcy.', credit: pd('Rembrandt van Rijn') }),
    ],
  },
  cezanne: {
    id: 'cezanne',
    theme: T.provence,
    works: [
      img('/art/cezanne/sainte-victoire.jpg', 1400, 1111, { title: 'Mont Sainte-Victoire', date: 'c. 1902–1904', medium: 'Oil on canvas', caption: 'The mountain near Aix that he painted again and again in his last years.', credit: pd('Paul Cézanne'), scale: 1.7 }),
      img('/art/cezanne/card-players.jpg', 1400, 1120, { title: 'The Card Players', date: 'c. 1893–1896', medium: 'Oil on canvas · Musée d’Orsay, Paris', caption: 'One of five versions of Provençal farmhands at cards.', credit: pd('Paul Cézanne') }),
      img('/art/cezanne/bathers.jpg', 1400, 1170, { title: 'The Large Bathers', date: '1898–1905', medium: 'Oil on canvas · Philadelphia Museum of Art', caption: 'Figures and trees built into a single architecture of colour.', credit: pd('Paul Cézanne') }),
      img('/art/cezanne/self-portrait.jpg', 1094, 1400, { title: 'Self-Portrait', date: 'c. 1878–1880', medium: 'Oil on canvas', caption: 'He painted more than twenty self-portraits.', credit: pd('Paul Cézanne') }),
    ],
  },
  lautrec: {
    id: 'lautrec',
    theme: T.cabaret,
    works: [
      img('/art/lautrec/at-the-moulin-rouge.jpg', 1400, 1228, { title: 'At the Moulin Rouge', date: '1892–1895', medium: 'Oil on canvas · Art Institute of Chicago', caption: 'Regulars at a table; the artist himself passes in the background.', credit: pd('Henri de Toulouse-Lautrec'), scale: 1.6 }),
      img('/art/lautrec/la-goulue.jpg', 870, 1400, { title: 'Moulin Rouge: La Goulue', date: '1891', medium: 'Colour lithograph poster', caption: 'His first poster, for the star dancer of the Moulin Rouge.', credit: 'Metropolitan Museum of Art, CC0, via Wikimedia Commons.' }),
      img('/art/lautrec/jane-avril.jpg', 1035, 1400, { title: 'Jane Avril (Jardin de Paris)', date: '1893', medium: 'Colour lithograph poster', caption: 'His friend the dancer Jane Avril, framed by the neck of a double bass.', credit: pd('Henri de Toulouse-Lautrec') }),
      img('/art/lautrec/divan-japonais.jpg', 1061, 1400, { title: 'Divan Japonais', date: '1893', medium: 'Colour lithograph poster', caption: 'Jane Avril in the audience of a Montmartre café-concert.', credit: pd('Henri de Toulouse-Lautrec') }),
      img('/art/lautrec/self-portrait.jpg', 1075, 1400, { title: 'Self-Portrait in Front of a Mirror', date: '1882–1883', medium: 'Oil on cardboard · Musée Toulouse-Lautrec, Albi', caption: 'Painted at about eighteen.', credit: pd('Henri de Toulouse-Lautrec') }),
    ],
  },
  douglas: {
    id: 'douglas',
    theme: T.harlem,
    works: [
      img('/art/douglas/gt32.jpg', 1071, 1400, { title: 'The Creation', date: '1927', medium: 'Illustration for James Weldon Johnson’s God’s Trombones', caption: 'A hand reaches down out of the light to make the first man.', credit: pd('Aaron Douglas'), scale: 1.35 }),
      img('/art/douglas/gt54.jpg', 1014, 1400, { title: 'Noah Built the Ark', date: '1927', medium: 'Illustration for God’s Trombones', caption: 'Animals file into the ark under bolts of lightning.', credit: pd('Aaron Douglas') }),
      img('/art/douglas/gt82.jpg', 1061, 1400, { title: 'The Judgment Day', date: '1927', medium: 'Illustration for God’s Trombones', caption: 'Gabriel sounds the trumpet over a world in turmoil.', credit: pd('Aaron Douglas') }),
      img('/art/douglas/stars.jpg', 961, 1400, { title: '“An’ the stars began to fall.”', date: '1925', medium: 'Illustration', caption: 'Made in 1925, his first year in Harlem.', credit: pd('Aaron Douglas') }),
      img('/art/douglas/fire.jpg', 892, 1400, { title: 'Drawing from Fire!!', date: '1926', medium: 'Illustration for Fire!!, a quarterly “devoted to younger Negro artists”', caption: 'Douglas designed the single issue of Fire!! with Langston Hughes, Zora Neale Hurston and others.', credit: pd('Aaron Douglas') }),
      img('/art/douglas/harleston.jpg', 1182, 1400, { title: 'Portrait of Aaron Douglas', date: '1930', medium: 'Oil on canvas · by Edwin Harleston', caption: 'Painted by his friend, the Charleston artist Edwin Harleston.', credit: pd('Edwin Harleston') }),
      img('/art/douglas/portrait.jpg', 954, 1400, { title: 'Portrait of Aaron Douglas', date: 'Mid-20th century', medium: 'Oil on canvas · by Betsy Graves Reyneau', caption: 'From a series of portraits of distinguished African Americans.', credit: 'Betsy Graves Reyneau. Public domain (U.S. National Archives), via Wikimedia Commons.' }),
    ],
  },
  bessie: {
    id: 'bessie',
    theme: T.lounge,
    works: [
      img('/art/bessie/portrait.jpg', 1095, 1400, { title: 'Bessie Smith', date: '1936', medium: 'Photograph by Carl Van Vechten', caption: 'Photographed in New York, the year before her death.', credit: pd('Carl Van Vechten'), scale: 1.3 }),
      img('/art/bessie/sheet.jpg', 1017, 1400, { title: '“Down Hearted Blues” sheet music', date: '1922', medium: 'Sheet music cover', caption: 'The song by Alberta Hunter and Lovie Austin that Bessie Smith made a hit in 1923.', credit: pd('Unknown designer') }),
    ],
    records: ['downhearted', 'stlouis'],
  },
  hughes: {
    id: 'hughes',
    theme: T.study,
    works: [
      img('/art/hughes/portrait1936.jpg', 969, 1400, { title: 'Langston Hughes', date: '1936', medium: 'Photograph', caption: 'Ten years after his first book, The Weary Blues.', credit: pd('Unknown photographer'), scale: 1.3 }),
      img('/art/hughes/portrait1922.jpg', 910, 1400, { title: 'Langston Hughes, aged about 21', date: 'c. 1922', medium: 'Photograph', caption: 'The year after “The Negro Speaks of Rivers” appeared in The Crisis.', credit: pd('Unknown photographer') }),
    ],
    readings: [
      {
        title: 'The Negro Speaks of Rivers',
        source: 'First published in The Crisis, 1921; text from The Weary Blues (1926)',
        credit: 'Langston Hughes. Public domain in the United States, via Wikisource.',
        verse: true,
        lines: [
          'I’ve known rivers:',
          'I’ve known rivers ancient as the world and older than the flow of human blood in human veins.',
          '',
          'My soul has grown deep like the rivers.',
          '',
          'I bathed in the Euphrates when dawns were young.',
          'I built my hut near the Congo and it lulled me to sleep.',
          'I looked upon the Nile and raised the pyramids above it.',
          'I heard the singing of the Mississippi when Abe Lincoln went down to New Orleans, and I’ve seen its muddy bosom turn all golden in the sunset.',
          '',
          'I’ve known rivers:',
          'Ancient, dusky rivers.',
          '',
          'My soul has grown deep like the rivers.',
        ],
      },
      {
        title: 'Mother to Son',
        source: 'First published in The Crisis, 1922; text from The Weary Blues (1926)',
        credit: 'Langston Hughes. Public domain in the United States, via Wikisource.',
        verse: true,
        lines: [
          'Well, son, I’ll tell you:',
          'Life for me ain’t been no crystal stair.',
          'It’s had tacks in it,',
          'And splinters,',
          'And boards torn up,',
          'And places with no carpet on the floor—',
          'Bare.',
          'But all the time',
          'I’se been a-climbin’ on,',
          'And reachin’ landin’s,',
          'And turnin’ corners,',
          'And sometimes goin’ in the dark',
          'Where there ain’t been no light.',
          'So boy, don’t you turn back.',
          'Don’t you set down on the steps',
          '’Cause you finds it’s kinder hard.',
          'Don’t you fall now—',
          'For I’se still goin’, honey,',
          'I’se still climbin’,',
          'And life for me ain’t been no crystal stair.',
        ],
      },
      {
        title: 'Dream Variation',
        source: 'Text from The Weary Blues (1926)',
        credit: 'Langston Hughes. Public domain in the United States, via Wikisource.',
        verse: true,
        lines: [
          'To fling my arms wide',
          'In some place of the sun,',
          'To whirl and to dance',
          'Till the white day is done.',
          'Then rest at cool evening',
          'Beneath a tall tree',
          'While night comes on gently,',
          'Dark like me,—',
          'That is my dream!',
          '',
          'To fling my arms wide',
          'In the face of the sun,',
          'Dance! whirl! whirl!',
          'Till the quick day is done.',
          'Rest at pale evening. . . .',
          'A tall, slim tree. . . .',
          'Night coming tenderly',
          'Black like me.',
        ],
      },
      {
        title: 'I, Too',
        source: 'Published as “Epilogue” in The Weary Blues (1926); text from Caroling Dusk (1927)',
        credit: 'Langston Hughes. Public domain in the United States, via Wikisource.',
        verse: true,
        lines: [
          'I, too, sing America.',
          '',
          'I am the darker brother.',
          'They send me to eat in the kitchen',
          'When company comes,',
          'But I laugh,',
          'And eat well,',
          'And grow strong.',
          '',
          'Tomorrow,',
          'I’ll sit at the table',
          'When company comes.',
          'Nobody’ll dare',
          'Say to me,',
          '“Eat in the kitchen,”',
          'Then.',
          '',
          'Besides,',
          'They’ll see how beautiful I am',
          'And be ashamed,—',
          '',
          'I, too, am America.',
        ],
      },
    ],
  },
  frost: {
    id: 'frost',
    theme: T.woods,
    works: [
      img('/art/frost/portrait.jpg', 1074, 1400, { title: 'Robert Frost', date: '1941', medium: 'Photograph · New York World-Telegram & Sun collection, Library of Congress', caption: 'At 66, between his third and fourth Pulitzer Prizes.', credit: pd('New York World-Telegram & Sun'), scale: 1.3 }),
      img('/art/frost/nh8.jpg', 1034, 1400, { title: 'Woodcut from New Hampshire', date: '1923', medium: 'Woodcut by J. J. Lankes for Frost’s New Hampshire', caption: 'Frost’s fourth book, which won his first Pulitzer Prize.', credit: pd('J. J. Lankes') }),
      img('/art/frost/nh32.jpg', 1016, 1400, { title: 'Woodcut from New Hampshire', date: '1923', medium: 'Woodcut by J. J. Lankes', caption: 'Lankes’s woodcuts decorate the first edition.', credit: pd('J. J. Lankes') }),
      img('/art/frost/nh90.jpg', 1054, 1400, { title: 'Woodcut from New Hampshire', date: '1923', medium: 'Woodcut by J. J. Lankes', caption: 'The book in which “Stopping by Woods on a Snowy Evening” and “Fire and Ice” appeared.', credit: pd('J. J. Lankes') }),
    ],
    readings: [
      {
        title: 'The Road Not Taken',
        source: 'Mountain Interval (1916)',
        credit: 'Robert Frost. Public domain in the United States, via Wikisource.',
        verse: true,
        lines: [
          'Two roads diverged in a yellow wood,',
          'And sorry I could not travel both',
          'And be one traveler, long I stood',
          'And looked down one as far as I could',
          'To where it bent in the undergrowth;',
          '',
          'Then took the other, as just as fair,',
          'And having perhaps the better claim,',
          'Because it was grassy and wanted wear;',
          'Though as for that the passing there',
          'Had worn them really about the same,',
          '',
          'And both that morning equally lay',
          'In leaves no step had trodden black.',
          'Oh, I kept the first for another day!',
          'Yet knowing how way leads on to way,',
          'I doubted if I should ever come back.',
          '',
          'I shall be telling this with a sigh',
          'Somewhere ages and ages hence:',
          'Two roads diverged in a wood, and I—',
          'I took the one less travelled by,',
          'And that has made all the difference.',
        ],
      },
      {
        title: 'Stopping by Woods on a Snowy Evening',
        source: 'New Hampshire (1923)',
        credit: 'Robert Frost. Public domain in the United States, via Wikisource.',
        verse: true,
        lines: [
          'Whose woods these are I think I know.',
          'His house is in the village though;',
          'He will not see me stopping here',
          'To watch his woods fill up with snow.',
          '',
          'My little horse must think it queer',
          'To stop without a farmhouse near',
          'Between the woods and frozen lake',
          'The darkest evening of the year.',
          '',
          'He gives his harness bells a shake',
          'To ask if there is some mistake.',
          'The only other sound’s the sweep',
          'Of easy wind and downy flake.',
          '',
          'The woods are lovely, dark and deep.',
          'But I have promises to keep,',
          'And miles to go before I sleep,',
          'And miles to go before I sleep.',
        ],
      },
      {
        title: 'Fire and Ice',
        source: 'First published in Harper’s Magazine, 1920; text from New Hampshire (1923)',
        credit: 'Robert Frost. Public domain in the United States, via Wikisource.',
        verse: true,
        lines: [
          'Some say the world will end in fire,',
          'Some say in ice.',
          'From what I’ve tasted of desire',
          'I hold with those who favor fire.',
          'But if it had to perish twice,',
          'I think I know enough of hate',
          'To say that for destruction ice',
          'Is also great',
          'And would suffice.',
        ],
      },
    ],
  },
  voltaire: {
    id: 'voltaire',
    theme: T.library,
    works: [
      img('/art/voltaire/largilliere.jpg', 1126, 1400, { title: 'Portrait of Voltaire', date: 'c. 1718–1724', medium: 'Oil on canvas · workshop of Nicolas de Largillière · Musée Carnavalet, Paris', caption: 'Voltaire in his twenties, soon after he took his pen name.', credit: 'Musée Carnavalet, CC0, via Wikimedia Commons.', scale: 1.3 }),
      img('/art/voltaire/houdon.jpg', 1120, 1400, { title: 'Voltaire', date: '1778', medium: 'Marble bust by Jean-Antoine Houdon · National Gallery of Art, Washington (photograph)', caption: 'Modelled in the last months of his life, on his return to Paris.', credit: 'National Gallery of Art, CC0, via Wikimedia Commons.' }),
      img('/art/voltaire/candide-1759.jpg', 1400, 1148, { title: 'Candide, ou l’Optimisme', date: '1759', medium: 'First edition, title page · Skokloster Castle, Sweden', caption: '“Translated from the German of Doctor Ralph”: Voltaire hid behind a made-up author.', credit: pd('Skokloster Castle (photograph)') }),
    ],
    readings: [
      {
        title: 'Candide, Chapter XXX: Conclusion',
        source: 'Candide (1759), translated by Tobias Smollett (1762), revised by James Thornton',
        credit: 'Voltaire. Text via Wikisource.',
        verse: false,
        lines: [
          'Pangloss sometimes said to Candide:',
          '“There is a concatenation of all events in the best of possible worlds; for, in short, had you not been kicked out of a fine castle by the backside for the love of Miss Cunegund, had you not been put into the Inquisition, had you not travelled over America on foot, had you not run the Baron through the body, and had you not lost all your sheep which you brought from the good country of El Dorado, you would not have been here to eat preserved citrons and pistachio-nuts.”',
          '“Excellently observed,” answered Candide; “but let us take care of our garden.”',
          'In Voltaire’s French: « Cela est bien dit, répondit Candide, mais il faut cultiver notre jardin. »',
        ],
      },
    ],
  },
  chekhov: {
    id: 'chekhov',
    theme: T.dacha,
    works: [
      img('/art/chekhov/reads-seagull.jpg', 1400, 894, { title: 'Chekhov reads The Seagull to the Moscow Art Theatre', date: '1898', medium: 'Photograph', caption: 'Konstantin Stanislavski sits at his right, surrounded by the company.', credit: pd('Unknown photographer'), scale: 1.9 }),
      img('/art/chekhov/braz.jpg', 1091, 1400, { title: 'Portrait of Anton Chekhov', date: '1898', medium: 'Oil on canvas · by Osip Braz · State Tretyakov Gallery, Moscow', caption: 'Commissioned by the collector Pavel Tretyakov.', credit: pd('Osip Braz') }),
      img('/art/chekhov/seagull-1898.jpg', 1400, 961, { title: 'The Seagull at the Moscow Art Theatre', date: '1898', medium: 'Photograph of the production', caption: 'The production that rescued the play after its failure in St Petersburg.', credit: pd('Unknown photographer') }),
      img('/art/chekhov/portrait1889.jpg', 1011, 1400, { title: 'Anton Chekhov', date: '1889', medium: 'Photograph', caption: 'At 29, a practising doctor and an increasingly famous writer.', credit: pd('Unknown photographer') }),
    ],
    readings: [
      {
        title: 'The Sea-Gull, Act I (opening)',
        source: 'The Seagull (1896), translated by Marian Fell (1912)',
        credit: 'Anton Chekhov. Public domain, via Wikisource.',
        verse: false,
        lines: [
          'The scene is laid in the park on Sorin’s estate. The sun has just set. Masha and Medviedenko come in from the left, returning from a walk.',
          'MEDVIEDENKO. Why do you always wear mourning?',
          'MASHA. I dress in black to match my life. I am unhappy.',
          '…',
          'MASHA. Happiness does not depend on riches; poor men are often happy.',
        ],
      },
      {
        title: 'The Sea-Gull, Act IV: Nina',
        source: 'The Seagull (1896), translated by Marian Fell (1912)',
        credit: 'Anton Chekhov. Public domain, via Wikisource.',
        verse: false,
        lines: [
          'NINA. I know now, I understand at last, Constantine, that for us, whether we write or act, it is not the honour and glory of which I have dreamt that is important, it is the strength to endure. One must know how to bear one’s cross, and one must have faith. I believe, and so do not suffer so much, and when I think of my calling I do not fear life.',
        ],
      },
      {
        title: 'The Lady with the Dog (opening)',
        source: '“The Lady with the Dog” (1899), translated by Constance Garnett (1917)',
        credit: 'Anton Chekhov. Public domain, via Wikisource.',
        verse: false,
        lines: [
          'It was said that a new person had appeared on the sea-front: a lady with a little dog. Dmitri Dmitritch Gurov, who had by then been a fortnight at Yalta, and so was fairly at home there, had begun to take an interest in new arrivals. Sitting in Verney’s pavilion, he saw, walking on the sea-front, a fair-haired young lady of medium height, wearing a beret; a white Pomeranian dog was running behind her.',
          'And afterwards he met her in the public gardens and in the square several times a day. She was walking alone, always wearing the same beret, and always with the same white dog; no one knew who she was, and every one called her simply “the lady with the dog.”',
        ],
      },
    ],
  },
  dostoevsky: {
    id: 'dostoevsky',
    theme: T.petersburg,
    works: [
      img('/art/dostoevsky/perov.jpg', 1120, 1400, { title: 'Portrait of Fyodor Dostoevsky', date: '1872', medium: 'Oil on canvas · by Vasily Perov · State Tretyakov Gallery, Moscow', caption: 'Painted while he was writing Demons.', credit: pd('Vasily Perov'), scale: 1.35 }),
      img('/art/dostoevsky/crime-first-edition.jpg', 1007, 1400, { title: 'Crime and Punishment, first edition', date: '1867', medium: 'Book cover', caption: 'First serialised in the magazine The Russian Messenger in 1866.', credit: pd('Unknown designer') }),
    ],
    readings: [
      {
        title: 'Crime and Punishment, Part I, Chapter I (opening)',
        source: 'Crime and Punishment (1866), translated by Constance Garnett (1914)',
        credit: 'Fyodor Dostoevsky. Public domain, via Wikisource.',
        verse: false,
        lines: [
          'On an exceptionally hot evening early in July a young man came out of the garret in which he lodged in S. Place and walked slowly, as though in hesitation, towards K. bridge.',
          'He had successfully avoided meeting his landlady on the staircase. His garret was under the roof of a high, five-storied house and was more like a cupboard than a room. The landlady who provided him with garret, dinners, and attendance, lived on the floor below, and every time he went out he was obliged to pass her kitchen, the door of which invariably stood open. And each time he passed, the young man had a sick, frightened feeling, which made him scowl and feel ashamed. He was hopelessly in debt to his landlady, and was afraid of meeting her.',
        ],
      },
      {
        title: 'Notes from Underground (opening)',
        source: 'Notes from Underground (1864), translated by Constance Garnett (1918)',
        credit: 'Fyodor Dostoevsky. Public domain, via Wikisource.',
        verse: false,
        lines: [
          'I am a sick man. . . . I am a spiteful man. I am an unattractive man. I believe my liver is diseased. However, I know nothing at all about my disease, and do not know for certain what ails me. I don’t consult a doctor for it, and never have, though I have a respect for medicine and doctors.',
          'No, I refuse to consult a doctor from spite. That you probably will not understand. Well, I understand it, though.',
        ],
      },
    ],
  },
};

/** The two wall texts every gallery room has, written from the artist data (one source of truth). */
export function wallTexts(id: ArtistId): GalleryWork[] {
  const a = ARTIST_BY_ID[id];
  return [
    { id: `${id}-life`, kind: 'text', title: a.name, date: a.lifespan, caption: a.tagline, text: [a.biography], medium: 'Wall text', credit: 'Text written for this museum.' },
    { id: `${id}-legacy`, kind: 'text', title: `Why ${a.shortName} matters`, date: a.discipline, caption: a.interestingFact, text: [a.significance, a.interestingFact], medium: 'Wall text', credit: 'Text written for this museum.' },
  ];
}

/** Every gallery work as a collection item (for the close-up view and the credits). */
export const GALLERY_ITEMS: CollectionItem[] = Object.values(GALLERIES).flatMap((g) =>
  [...g!.works, ...wallTexts(g!.id)].map((w) => ({ ...w, artist: g!.id, side: 1 as const, slot: 0 as const })),
);
