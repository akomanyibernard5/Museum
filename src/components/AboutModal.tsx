import Box from '@cloudscape-design/components/box';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import KeyValuePairs from '@cloudscape-design/components/key-value-pairs';
import Modal from '@cloudscape-design/components/modal';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Table from '@cloudscape-design/components/table';
import Tabs from '@cloudscape-design/components/tabs';
import TextContent from '@cloudscape-design/components/text-content';
import { useMemo } from 'react';
import { ARTISTS, FIELDS, type Field } from '../data/artists';
import { ALL_WORKS, RECORDINGS } from '../data/collection';

/**
 * "More info": what the site is, how to visit, what's inside, how it is
 * built, and the credits for every work and asset.
 */
export default function AboutModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} onDismiss={onClose} size="large" header="About House of Makers">
      <Tabs
        tabs={[
          { id: 'about', label: 'About the site', content: <AboutTab /> },
          { id: 'visit', label: 'How to visit', content: <VisitTab /> },
          { id: 'features', label: 'What’s inside', content: <FeaturesTab /> },
          { id: 'tech', label: 'Technology', content: <TechTab /> },
          { id: 'credits', label: 'Credits', content: <CreditsTab /> },
        ]}
      />
    </Modal>
  );
}

function AboutTab() {
  return (
    <SpaceBetween size="l">
      <TextContent>
        <p>
          <strong>House of Makers</strong> is a virtual museum you walk through in your browser. From the Grand Hall, fifteen doorways open
          into galleries for painters, musicians and writers who changed how we see, hear and think.
        </p>
        <p>
          Everything on show is real: paintings, photographs, manuscripts and first editions from public collections; Chopin’s and Bessie
          Smith’s music in historical and public-domain recordings; and poems, plays and novels quoted word for word from public-domain
          editions. Each work has its date, where it is today, and its source and licence.
        </p>
      </TextContent>
      <ColumnLayout columns={3} variant="text-grid">
        {(Object.keys(FIELDS) as Field[]).map((f) => (
          <div key={f}>
            <Box variant="awsui-key-label">{FIELDS[f]}</Box>
            <Box variant="p">
              {ARTISTS.filter((a) => a.field === f)
                .map((a) => a.name)
                .join(', ')}
            </Box>
          </div>
        ))}
      </ColumnLayout>
      <Box variant="small" color="text-body-secondary">
        A Creative Arts and Computer Science project. Works still under copyright (for example Picasso’s paintings) are described in wall texts
        rather than reproduced.
      </Box>
    </SpaceBetween>
  );
}

function VisitTab() {
  return (
    <KeyValuePairs
      columns={2}
      items={[
        { label: 'Walk', value: 'W A S D or the arrow keys; hold Shift to run' },
        { label: 'Look around', value: 'Drag with the mouse or a finger; scroll to move the camera closer' },
        { label: 'Walk to a place', value: 'Move the mouse over the minimap (no click needed), click the floor, or use “Walk to a gallery…”' },
        { label: 'Enter a gallery', value: 'Walk through its doorway, or press E (or Enter) in front of it' },
        { label: 'Look closer', value: 'Stand in front of a work, a desk, the piano or the stage and press E' },
        { label: 'Step back', value: 'Escape closes a panel; walk out of a gallery’s door to return to the hall' },
        { label: 'Take a photo', value: 'Press P, or the camera button at the top' },
        { label: 'Settings', value: 'Volume, music, sound effects, time of day, other visitors, reduced motion, performance mode' },
      ]}
    />
  );
}

function FeaturesTab() {
  const features: Array<[string, string]> = [
    ['A realistic visitor', 'A scanned-quality human (Microsoft Rocketbox) driven by motion capture: idle, look-around, walk and run blended by speed, with feet kept in step with the ground, blinking, eye movements and head turns towards the art.'],
    ['Light that follows your clock', 'The Grand Hall is a fourth-dimensional space: daylight through the oculus and skylights follows your local time, from cool morning light to golden sunset to a candlelit night, with visible shafts of light. You can also fix a time of day in the settings.'],
    ['Sound in 3D', 'Recordings play from the gramophone and the piano with head-related (HRTF) spatial audio: walk away and they fade, turn your head and they move from ear to ear. Footsteps change with the floor; the background music is composed live in the browser.'],
    ['Real materials and light', 'Physically based stone, plaster, timber, parquet, thatch and velvet (Poly Haven scans), reflections from a real museum interior (HDRI), soft shadows, ambient occlusion, bloom and filmic tone mapping.'],
    ['Fifteen walkable rooms', 'A Renaissance gallery, a moonlit salon, an Elizabethan playhouse modelled on the Globe, a Harlem study and more, each with its own walls, floor, light and sound.'],
    ['Other visitors', 'People exploring alongside you (Microsoft Rocketbox avatars with the same motion capture): they stand in front of the works, turn to the art and to each other, point at what caught their eye and talk with their hands. What they say appears in speech bubbles: small facts and reactions about the works in front of them. You can hide them in the settings.'],
    ['Things to do', 'Make a Cubist composition, play Chopin’s piano, watch scenes from Shakespeare in his words, read poems at a desk, play 1920s blues records.'],
    ['Find your way', 'A live minimap of the hall that works like a touch pad (move the mouse over it to walk), a gallery menu grouped by wing, and a photo mode to keep a picture of your visit.'],
    ['Accessible', 'Everything works with the keyboard; reduced-motion and performance modes; without 3D the museum switches to a 2D gallery mode with all the works.'],
  ];
  return (
    <SpaceBetween size="m">
      {features.map(([title, text]) => (
        <div key={title}>
          <Box variant="h4">{title}</Box>
          <Box variant="p" color="text-body-secondary">
            {text}
          </Box>
        </div>
      ))}
    </SpaceBetween>
  );
}

function TechTab() {
  const rows = [
    { lib: 'React 18 + TypeScript + Vite', use: 'The application, type-checked and bundled into lazily loaded pieces (each gallery downloads only when you approach it).' },
    { lib: 'Three.js', use: 'The 3D world: geometry, physically based materials, lights, shadows, skinned animation.' },
    { lib: 'React Three Fiber', use: 'Three.js written as React components, with a render loop per frame.' },
    { lib: 'Drei', use: 'Helpers: environment lighting from an HDRI, textures, stars, sparkles, volumetric spotlights.' },
    { lib: 'React Postprocessing (N8AO, Bloom, ToneMapping, Vignette)', use: 'Film-like finish: ambient occlusion, glow around bright lights, filmic colour.' },
    { lib: 'Three.js FBXLoader + AnimationMixer', use: 'Loads the Rocketbox avatar and blends four motion-capture clips by walking speed.' },
    { lib: 'Web Audio API (PannerNode HRTF, ConvolverNode)', use: 'Spatial audio for recordings, synthesised piano, music, footsteps and reverb.' },
    { lib: 'AWS Cloudscape Design System', use: 'The interface: menus, panels, modals, tabs, sliders, toggles.' },
    { lib: 'Framer Motion', use: 'Smooth transitions for panels and title cards.' },
  ];
  return (
    <Table
      variant="embedded"
      items={rows}
      columnDefinitions={[
        { id: 'lib', header: 'Library', cell: (r) => r.lib, width: 300 },
        { id: 'use', header: 'What it does here', cell: (r) => r.use },
      ]}
      wrapLines
    />
  );
}

function CreditsTab() {
  const rows = useMemo(
    () => [
      ...ALL_WORKS.filter((c) => c.image).map((c) => ({ what: `${c.title} (${c.date})`, credit: c.credit })),
      ...Object.values(RECORDINGS).map((r) => ({ what: `Recording: ${r.title}`, credit: r.credit })),
      { what: 'Texts by Shakespeare, Hughes, Frost, Voltaire, Chekhov and Dostoevsky', credit: 'Public-domain editions, via Wikisource (editions named at the reading desks).' },
      { what: 'Visitor and other visitors’ models, motion capture', credit: 'Microsoft Rocketbox avatar library (Male_Adult_08, Female_Adult_01/02/05/06, Male_Adult_03/04). MIT licence.' },
      { what: 'Textures and environment light', credit: 'Poly Haven (stone, plaster, wood, thatch, parquet, concrete, velvet; Museum of Ethnography HDRI). CC0.' },
      { what: 'Background music, sound effects, piano', credit: 'Synthesised live in the browser for this museum.' },
      { what: 'Wall texts', credit: 'Written for this museum.' },
    ],
    [],
  );
  return (
    <Table
      variant="embedded"
      items={rows}
      columnDefinitions={[
        { id: 'what', header: 'Work or asset', cell: (r) => r.what, width: 320 },
        { id: 'credit', header: 'Source and licence', cell: (r) => r.credit },
      ]}
      wrapLines
    />
  );
}
