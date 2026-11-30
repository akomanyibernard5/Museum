/**
 * Tonight's repertoire in the Shakespeare gallery: key scenes from three of
 * his plays. Every spoken line is Shakespeare's own (modern spelling, as in
 * most current editions); stage directions in italics summarise the plot.
 *
 * Each play is a small graph of real scenes: a node holds the lines of one
 * scene, and choices point to the scenes that can be watched next. The last
 * scene of each play is marked as its ending.
 */

export type StoryId = 'love' | 'ambition' | 'betrayal';

export interface StoryLine {
  speaker?: string; // omitted = stage direction
  text: string;
}

export interface StoryChoice {
  label: string;
  next: string;
}

export interface StoryEnding {
  name: string;
  tone: 'hopeful' | 'tragic' | 'bittersweet';
}

export interface StoryNode {
  /** Act and scene, as printed in editions of the play. */
  heading: string;
  /** Where the scene takes place. */
  place: string;
  lines: StoryLine[];
  choices?: StoryChoice[];
  ending?: StoryEnding;
}

export interface Story {
  id: StoryId;
  theme: string;
  title: string;
  /** Approximate date of writing. */
  written: string;
  logline: string;
  start: string;
  nodes: Record<string, StoryNode>;
}

export const STORIES: Record<StoryId, Story> = {
  love: {
    id: 'love',
    theme: 'Love',
    title: 'Romeo and Juliet',
    written: 'c. 1595',
    logline: 'In Verona, the children of two feuding families fall in love.',
    start: 'prologue',
    nodes: {
      prologue: {
        heading: 'Prologue',
        place: 'Verona',
        lines: [
          { text: 'The Chorus steps forward to tell the audience how the story will end.' },
          { speaker: 'Chorus', text: 'Two households, both alike in dignity, / In fair Verona, where we lay our scene, / From ancient grudge break to new mutiny, / Where civil blood makes civil hands unclean.' },
          { speaker: 'Chorus', text: 'From forth the fatal loins of these two foes / A pair of star-cross’d lovers take their life.' },
        ],
        choices: [{ label: 'Act 1, Scene 5: the Capulets’ feast', next: 'feast' }],
      },
      feast: {
        heading: 'Act 1, Scene 5',
        place: 'A hall in Capulet’s house',
        lines: [
          { text: 'Romeo, a Montague, slips masked into the Capulets’ feast, and sees Juliet for the first time.' },
          { speaker: 'Romeo', text: 'O, she doth teach the torches to burn bright!' },
          { speaker: 'Romeo', text: 'Did my heart love till now? Forswear it, sight! / For I ne’er saw true beauty till this night.' },
          { text: 'They speak and kiss. Only afterwards does Juliet learn who he is.' },
          { speaker: 'Juliet', text: 'My only love sprung from my only hate! / Too early seen unknown, and known too late!' },
        ],
        choices: [{ label: 'Act 2, Scene 2: the orchard, below Juliet’s window', next: 'balcony' }],
      },
      balcony: {
        heading: 'Act 2, Scene 2',
        place: 'Capulet’s orchard',
        lines: [
          { text: 'Romeo climbs into the Capulets’ orchard. Juliet appears at her window above.' },
          { speaker: 'Romeo', text: 'But, soft! what light through yonder window breaks? / It is the east, and Juliet is the sun.' },
          { speaker: 'Juliet', text: 'O Romeo, Romeo! wherefore art thou Romeo? / Deny thy father and refuse thy name.' },
          { speaker: 'Juliet', text: 'What’s in a name? that which we call a rose / By any other name would smell as sweet.' },
          { text: 'They promise to marry in secret the next day.' },
          { speaker: 'Juliet', text: 'Good night, good night! parting is such sweet sorrow, / That I shall say good night till it be morrow.' },
        ],
        choices: [
          { label: 'Act 3, Scene 1: a duel in the street', next: 'fight' },
          { label: 'Act 2, Scene 6: the secret wedding', next: 'wedding' },
        ],
      },
      wedding: {
        heading: 'Act 2, Scene 6',
        place: 'Friar Laurence’s cell',
        lines: [
          { text: 'Friar Laurence agrees to marry them, hoping the match will end the feud.' },
          { speaker: 'Friar Laurence', text: 'These violent delights have violent ends / And in their triumph die.' },
          { speaker: 'Friar Laurence', text: 'Wisely and slow; they stumble that run fast.' },
        ],
        choices: [{ label: 'Act 3, Scene 1: a duel in the street', next: 'fight' }],
      },
      fight: {
        heading: 'Act 3, Scene 1',
        place: 'A public place',
        lines: [
          { text: 'Tybalt, Juliet’s cousin, challenges Romeo, who will not fight his new kinsman. Romeo’s friend Mercutio fights instead, and is fatally wounded.' },
          { speaker: 'Mercutio', text: 'A plague o’ both your houses!' },
          { text: 'In a rage, Romeo kills Tybalt. The Prince banishes him from Verona.' },
          { speaker: 'Romeo', text: 'O, I am fortune’s fool!' },
        ],
        choices: [{ label: 'Act 5, Scene 3: the Capulets’ tomb', next: 'tomb' }],
      },
      tomb: {
        heading: 'Act 5, Scene 3',
        place: 'The Capulets’ tomb',
        lines: [
          { text: 'To escape a forced marriage, Juliet takes the Friar’s sleeping potion. The message explaining the plan never reaches Romeo. Believing her dead, he comes to the tomb with poison.' },
          { speaker: 'Romeo', text: 'Here’s to my love! O true apothecary! / Thy drugs are quick. Thus with a kiss I die.' },
          { text: 'Juliet wakes, finds Romeo dead beside her, and takes his dagger.' },
          { speaker: 'Juliet', text: 'O happy dagger! / This is thy sheath; there rust, and let me die.' },
          { text: 'The two families meet over their children’s bodies, and are reconciled.' },
          { speaker: 'Prince', text: 'For never was a story of more woe / Than this of Juliet and her Romeo.' },
        ],
        ending: { name: 'A glooming peace', tone: 'tragic' },
      },
    },
  },

  ambition: {
    id: 'ambition',
    theme: 'Ambition',
    title: 'Macbeth',
    written: 'c. 1606',
    logline: 'Three witches tell a Scottish general that he will be king.',
    start: 'heath',
    nodes: {
      heath: {
        heading: 'Act 1, Scenes 1 and 3',
        place: 'A heath in Scotland',
        lines: [
          { text: 'Thunder and lightning. Three witches meet.' },
          { speaker: 'Witches', text: 'Fair is foul, and foul is fair: / Hover through the fog and filthy air.' },
          { text: 'Returning from battle, Macbeth and Banquo find the witches waiting for them.' },
          { speaker: 'First Witch', text: 'All hail, Macbeth! hail to thee, Thane of Glamis!' },
          { speaker: 'Second Witch', text: 'All hail, Macbeth, hail to thee, Thane of Cawdor!' },
          { speaker: 'Third Witch', text: 'All hail, Macbeth, that shalt be king hereafter!' },
        ],
        choices: [{ label: 'Act 1, Scene 5: Lady Macbeth reads his letter', next: 'letter' }],
      },
      letter: {
        heading: 'Act 1, Scene 5',
        place: 'Macbeth’s castle at Inverness',
        lines: [
          { text: 'Lady Macbeth reads her husband’s letter about the prophecy. King Duncan is coming to stay the night.' },
          { speaker: 'Lady Macbeth', text: 'Come, you spirits / That tend on mortal thoughts, unsex me here, / And fill me from the crown to the toe top-full / Of direst cruelty!' },
          { speaker: 'Lady Macbeth', text: 'Look like the innocent flower, / But be the serpent under’t.' },
        ],
        choices: [{ label: 'Act 2, Scene 1: a dagger in the dark', next: 'dagger' }],
      },
      dagger: {
        heading: 'Act 2, Scenes 1 and 2',
        place: 'Inverness, at night',
        lines: [
          { text: 'Alone, on his way to the sleeping king, Macbeth sees a vision.' },
          { speaker: 'Macbeth', text: 'Is this a dagger which I see before me, / The handle toward my hand? Come, let me clutch thee.' },
          { text: 'He murders Duncan, and returns with blood on his hands.' },
          { speaker: 'Macbeth', text: 'Will all great Neptune’s ocean wash this blood / Clean from my hand?' },
        ],
        choices: [
          { label: 'Act 5, Scene 1: the queen walks in her sleep', next: 'sleepwalk' },
          { label: 'Act 3, Scene 4: Banquo’s ghost at the feast', next: 'banquet' },
        ],
      },
      banquet: {
        heading: 'Act 3, Scene 4',
        place: 'A banqueting hall in the palace',
        lines: [
          { text: 'Now king, Macbeth has had Banquo murdered. At the royal feast, only he can see Banquo’s ghost sitting in his place.' },
          { speaker: 'Macbeth', text: 'Thou canst not say I did it: never shake / Thy gory locks at me.' },
          { speaker: 'Macbeth', text: 'I am in blood / Stepp’d in so far that, should I wade no more, / Returning were as tedious as go o’er.' },
        ],
        choices: [{ label: 'Act 5, Scene 1: the queen walks in her sleep', next: 'sleepwalk' }],
      },
      sleepwalk: {
        heading: 'Act 5, Scene 1',
        place: 'Dunsinane castle',
        lines: [
          { text: 'A doctor and a gentlewoman watch the queen walk in her sleep, rubbing her hands as if washing them.' },
          { speaker: 'Lady Macbeth', text: 'Out, damned spot! out, I say!' },
          { speaker: 'Lady Macbeth', text: 'Here’s the smell of the blood still: all the perfumes of Arabia will not sweeten this little hand.' },
        ],
        choices: [{ label: 'Act 5, Scene 5: “Tomorrow, and tomorrow…”', next: 'tomorrow' }],
      },
      tomorrow: {
        heading: 'Act 5, Scene 5',
        place: 'Dunsinane castle',
        lines: [
          { text: 'An army marches on the castle. A cry is heard: the queen is dead.' },
          { speaker: 'Macbeth', text: 'Tomorrow, and tomorrow, and tomorrow, / Creeps in this petty pace from day to day / To the last syllable of recorded time.' },
          { speaker: 'Macbeth', text: 'Life’s but a walking shadow, a poor player / That struts and frets his hour upon the stage / And then is heard no more: it is a tale / Told by an idiot, full of sound and fury, / Signifying nothing.' },
          { text: 'Macduff kills Macbeth in battle, and Duncan’s son Malcolm is proclaimed king.' },
        ],
        ending: { name: 'Signifying nothing', tone: 'tragic' },
      },
    },
  },

  betrayal: {
    id: 'betrayal',
    theme: 'Betrayal',
    title: 'Hamlet',
    written: 'c. 1600',
    logline: 'A prince learns that his uncle murdered his father to take the crown.',
    start: 'ghost',
    nodes: {
      ghost: {
        heading: 'Act 1, Scenes 4 and 5',
        place: 'The battlements of Elsinore',
        lines: [
          { text: 'At midnight, Prince Hamlet waits with the guards for the ghost of his dead father, the old King.' },
          { speaker: 'Marcellus', text: 'Something is rotten in the state of Denmark.' },
          { text: 'The Ghost speaks to Hamlet alone.' },
          { speaker: 'Ghost', text: 'Murder most foul, as in the best it is; / But this most foul, strange and unnatural.' },
          { speaker: 'Ghost', text: 'The serpent that did sting thy father’s life / Now wears his crown.' },
        ],
        choices: [
          { label: 'Act 3, Scene 1: “To be, or not to be”', next: 'tobe' },
          { label: 'Act 2, Scene 2: Hamlet makes a plan', next: 'plan' },
        ],
      },
      plan: {
        heading: 'Act 2, Scene 2',
        place: 'A room in the castle',
        lines: [
          { text: 'A company of travelling actors arrives at court. Hamlet asks them to perform a murder like his father’s before the new King, Claudius.' },
          { speaker: 'Hamlet', text: 'The play’s the thing / Wherein I’ll catch the conscience of the king.' },
        ],
        choices: [{ label: 'Act 3, Scene 1: “To be, or not to be”', next: 'tobe' }],
      },
      tobe: {
        heading: 'Act 3, Scene 1',
        place: 'A room in the castle',
        lines: [
          { text: 'Believing himself alone, Hamlet weighs life against death.' },
          { speaker: 'Hamlet', text: 'To be, or not to be: that is the question: / Whether ’tis nobler in the mind to suffer / The slings and arrows of outrageous fortune, / Or to take arms against a sea of troubles, / And by opposing end them?' },
        ],
        choices: [{ label: 'Act 3, Scene 2: the play within the play', next: 'mousetrap' }],
      },
      mousetrap: {
        heading: 'Act 3, Scene 2',
        place: 'A hall in the castle',
        lines: [
          { text: 'The actors perform a king poisoned in his garden. Claudius watches, then leaps to his feet.' },
          { speaker: 'Ophelia', text: 'The king rises.' },
          { speaker: 'King Claudius', text: 'Give me some light: away!' },
          { text: 'Hamlet is sure now. Claudius, afraid, plots to have him killed.' },
        ],
        choices: [{ label: 'Act 5, Scene 2: the duel', next: 'duel' }],
      },
      duel: {
        heading: 'Act 5, Scene 2',
        place: 'A hall in the castle',
        lines: [
          { text: 'Claudius arranges a fencing match between Hamlet and Laertes, with a poisoned blade, and a poisoned cup of wine in case the blade fails.' },
          { text: 'Queen Gertrude drinks from the cup.' },
          { speaker: 'Queen Gertrude', text: 'The drink, the drink! I am poison’d.' },
          { speaker: 'Laertes', text: 'The king, the king’s to blame.' },
          { text: 'Hamlet kills Claudius, and dies from the poisoned blade.' },
          { speaker: 'Hamlet', text: 'The rest is silence.' },
          { speaker: 'Horatio', text: 'Now cracks a noble heart. Good night, sweet prince; / And flights of angels sing thee to thy rest!' },
        ],
        ending: { name: 'The rest is silence', tone: 'tragic' },
      },
    },
  },
};

export const STORY_IDS: StoryId[] = ['love', 'ambition', 'betrayal'];

/** How many scenes a play has in this repertoire. */
export function countScenes(story: Story): number {
  return Object.keys(story.nodes).length;
}
