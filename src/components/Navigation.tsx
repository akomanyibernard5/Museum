import Button from '@cloudscape-design/components/button';
import ButtonDropdown from '@cloudscape-design/components/button-dropdown';
import FormField from '@cloudscape-design/components/form-field';
import Popover from '@cloudscape-design/components/popover';
import Select from '@cloudscape-design/components/select';
import Slider from '@cloudscape-design/components/slider';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Toggle from '@cloudscape-design/components/toggle';
import { ARTISTS, ARTIST_BY_ID, FIELDS, type ArtistId, type Field } from '../data/artists';
import { settingsStore, type TimeOfDay } from '../state/settings';
import { takePhoto } from '../utils/photo';
import { useStore } from '../utils/store';

interface NavigationProps {
  current: 'lobby' | ArtistId;
  onLobby: () => void;
  onArtist: (id: ArtistId) => void;
  onPrefetch?: (id: ArtistId) => void;
  onAbout: () => void;
}

const TIME_OPTIONS = [
  { value: 'live', label: 'Follow my clock', description: 'Daylight changes through the day' },
  { value: 'morning', label: 'Morning' },
  { value: 'noon', label: 'Midday' },
  { value: 'sunset', label: 'Golden hour' },
  { value: 'night', label: 'Night, by candlelight' },
];

const isArtist = (id: string): id is ArtistId => ARTISTS.some((a) => a.id === id);

/** The galleries grouped by wing, for the menus. */
function galleryMenu(current: 'lobby' | ArtistId) {
  return (Object.keys(FIELDS) as Field[]).map((f) => ({
    text: FIELDS[f],
    items: ARTISTS.filter((a) => a.field === f).map((a) => ({
      id: a.id,
      text: `${a.gallery} · ${a.name}`,
      secondaryText: a.exhibitTitle,
      disabled: current === a.id,
    })),
  }));
}

/** Top bar: museum mark, gallery switcher and visitor settings (Cloudscape). */
export default function Navigation({ current, onLobby, onArtist, onPrefetch, onAbout }: NavigationProps) {
  const volume = useStore(settingsStore, (s) => s.volume);
  const muted = useStore(settingsStore, (s) => s.muted);
  const reducedMotion = useStore(settingsStore, (s) => s.reducedMotion);
  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);
  const music = useStore(settingsStore, (s) => s.music);
  const timeOfDay = useStore(settingsStore, (s) => s.timeOfDay);
  const crowd = useStore(settingsStore, (s) => s.crowd);
  const effects = useStore(settingsStore, (s) => s.effects);

  const go = (id: string) => {
    if (id === 'lobby') onLobby();
    else if (isArtist(id)) onArtist(id);
  };
  const prefetchAll = () => ARTISTS.forEach((a) => onPrefetch?.(a.id));

  return (
    <header className="nav">
      <button className="nav-mark ui" onClick={onLobby} aria-label="House of Makers, return to the Grand Hall">
        <span className="nav-mark-title">HOUSE OF MAKERS</span>
        <span className="nav-mark-sub">A virtual museum</span>
      </button>

      <nav className="nav-links ui" aria-label="Galleries" onPointerEnter={prefetchAll}>
        <Button variant={current === 'lobby' ? 'primary' : 'normal'} iconName="location-pin" onClick={() => go('lobby')}>
          Grand Hall
        </Button>
        <ButtonDropdown
          expandToViewport
          onItemClick={({ detail }) => go(detail.id)}
          items={galleryMenu(current)}
        >
          {current === 'lobby' ? 'Galleries' : `Gallery ${ARTIST_BY_ID[current].gallery} · ${ARTIST_BY_ID[current].shortName}`}
        </ButtonDropdown>
      </nav>

      <div className="nav-actions ui">
        <Button variant="icon" iconName="status-info" ariaLabel="About this site" onClick={onAbout} />
        <Button variant="icon" iconName="video-camera-on" ariaLabel="Take a photo (P)" onClick={takePhoto} />
        <Button
          variant="icon"
          iconName={muted ? 'audio-off' : 'audio-full'}
          ariaLabel={muted ? 'Unmute sound' : 'Mute sound'}
          onClick={() => settingsStore.set({ muted: !muted })}
        />

        <Popover
          triggerType="custom"
          position="bottom"
          size="medium"
          header="Visitor settings"
          dismissAriaLabel="Close settings"
          content={
            <SpaceBetween size="m">
              <FormField label="Volume">
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round((muted ? 0 : volume) * 100)}
                  valueFormatter={(v) => `${v}%`}
                  ariaLabel="Volume"
                  onChange={({ detail }) => settingsStore.set({ volume: detail.value / 100, muted: false })}
                />
              </FormField>
              <FormField label="Time of day in the Grand Hall" description="The hall’s light follows your clock, or pick a moment.">
                <Select
                  selectedOption={TIME_OPTIONS.find((o) => o.value === timeOfDay) ?? TIME_OPTIONS[0]}
                  onChange={({ detail }) => settingsStore.set({ timeOfDay: detail.selectedOption.value as TimeOfDay })}
                  options={TIME_OPTIONS}
                />
              </FormField>
              <Toggle checked={crowd} onChange={({ detail }) => settingsStore.set({ crowd: detail.checked })}>
                Other visitors and what they say
              </Toggle>
              <Toggle checked={music} onChange={({ detail }) => settingsStore.set({ music: detail.checked })} description="Soft ambient music, composed for the museum.">
                Background music
              </Toggle>
              <Toggle checked={effects} onChange={({ detail }) => settingsStore.set({ effects: detail.checked })} description="Clicks, footsteps and transitions.">
                Sound effects
              </Toggle>
              <Toggle checked={reducedMotion} onChange={({ detail }) => settingsStore.set({ reducedMotion: detail.checked })}>
                Reduce motion
              </Toggle>
              <Toggle
                checked={lowQuality}
                onChange={({ detail }) => settingsStore.set({ lowQuality: detail.checked })}
                description="Turns off reflections and shadows. Switches on automatically if the frame rate drops."
              >
                Performance mode
              </Toggle>
            </SpaceBetween>
          }
        >
          <Button variant="icon" iconName="settings" ariaLabel="Visitor settings" />
        </Popover>

        <span className="nav-burger">
          <ButtonDropdown
            variant="icon"
            ariaLabel="Gallery menu"
            expandToViewport
            onItemClick={({ detail }) => go(detail.id)}
            items={[{ id: 'lobby', text: 'Grand Hall', disabled: current === 'lobby' }, ...galleryMenu(current)]}
          />
        </span>
      </div>
    </header>
  );
}
