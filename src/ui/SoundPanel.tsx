import { applyVolumes, playPop } from '../lib/audio'
import { setEffectsVolume, useSoundPrefs } from '../lib/store'
import './SoundPanel.css'

export function SoundPanel() {
  const { effects } = useSoundPrefs()

  return (
    <div className="sound-panel">
      <label className="sound-row">
        Effects
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={effects}
          onChange={(e) => {
            setEffectsVolume(Number(e.target.value))
            applyVolumes()
          }}
          onPointerUp={playPop}
          onKeyUp={playPop}
        />
      </label>
    </div>
  )
}
