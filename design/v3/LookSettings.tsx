// ver.3 Settings section: choose the cursor, its size, the click effect, and whether the little animals show.
import { useSyncExternalStore } from 'react';
import { CURSORS, SIZES, cursorSvg, getPrefs, setPrefs, subscribePrefs } from './cursors';
import { CLICK_EFFECTS, playClickEffect } from './clickEffect';
import { CRITTER_CHOICES } from './critters.js';
import { CLICK_SOUNDS, playClickSound } from './sounds';
import { COIN_ICONS } from './coinIcons';

export default function LookSettings() {
  const prefs = useSyncExternalStore(subscribePrefs, getPrefs);

  return (
    <div className="card mt look">
      <div className="card-title"><h2>Cursor, clicks, sound, coins and animals</h2></div>

      <div className="label" id="look-cursor">Cursor</div>
      <div className="look-cursors" role="radiogroup" aria-labelledby="look-cursor">
        {CURSORS.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={prefs.cursor === c.id}
            className={'look-option' + (prefs.cursor === c.id ? ' on' : '')} onClick={() => setPrefs({ cursor: c.id })}>
            <span className="look-pics" aria-hidden>
              <img src={cursorSvg(c.normal[0], 32)} alt="" width={28} height={28} />
              <img src={cursorSvg(c.hover[0], 32)} alt="" width={28} height={28} />
            </span>
            <span>{c.name}</span>
          </button>
        ))}
        <button type="button" role="radio" aria-checked={prefs.cursor === 'system'}
          className={'look-option' + (prefs.cursor === 'system' ? ' on' : '')} onClick={() => setPrefs({ cursor: 'system' })}>
          <span className="look-pics look-system" aria-hidden>Aa</span>
          <span>System default</span>
        </button>
      </div>
      <p className="small muted mt">The second picture is how it looks over buttons and links. Text fields keep the usual text cursor.</p>

      <div className="mt">
        <div className="label" id="look-size">Cursor size</div>
        <div className="tabs" role="radiogroup" aria-labelledby="look-size">
          {SIZES.map((s) => (
            <button key={s.px} type="button" role="radio" aria-checked={prefs.size === s.px} disabled={prefs.cursor === 'system'}
              className={'tab' + (prefs.size === s.px ? ' active' : '')} onClick={() => setPrefs({ size: s.px })}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-lg">
        <div className="label" id="look-fx">Click effect</div>
        <div className="look-cursors" role="radiogroup" aria-labelledby="look-fx">
          {CLICK_EFFECTS.map((fx) => (
            <button key={fx.id} type="button" role="radio" aria-checked={prefs.clickFx === fx.id} data-fx-option
              className={'look-option' + (prefs.clickFx === fx.id ? ' on' : '')}
              onClick={(e) => {
                setPrefs({ clickFx: fx.id });
                // Play the new choice where it was clicked (keyboard: in the middle of the button)
                const r = e.currentTarget.getBoundingClientRect();
                const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
                playClickEffect(fx.id, x, y);
              }}>
              <span className="look-pics" dangerouslySetInnerHTML={{ __html: fx.picture }} />
              <span>{fx.name}</span>
            </button>
          ))}
        </div>
        <p className="small muted mt">Click an option to see it. Random mix plays any of the five, a different one each click. Effects never play if your device is set to reduce motion.</p>
      </div>

      <div className="mt-lg">
        <div className="label" id="look-sound">Click sound</div>
        <div className="tabs" role="radiogroup" aria-labelledby="look-sound">
          {CLICK_SOUNDS.map((snd) => (
            <button key={snd.id} type="button" role="radio" aria-checked={prefs.clickSound === snd.id} data-sound-option
              className={'tab' + (prefs.clickSound === snd.id ? ' active' : '')}
              onClick={() => { setPrefs({ clickSound: snd.id }); playClickSound(snd.id); }}>
              {snd.name}
            </button>
          ))}
        </div>
        <p className="small muted mt">Click an option to hear it. Keycap (a clicky mechanical keyboard) also plays while you type. The little animals make their own happy sound unless this is off.</p>
      </div>

      <div className="mt-lg">
        <div className="label" id="look-coin">Coin picture</div>
        <div className="look-cursors" role="radiogroup" aria-labelledby="look-coin">
          {COIN_ICONS.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={prefs.coin === c.id}
              className={'look-option' + (prefs.coin === c.id ? ' on' : '')} onClick={() => setPrefs({ coin: c.id })}>
              <span className="look-pics" aria-hidden>
                <svg width={32} height={32} viewBox="0 0 32 32" style={{ overflow: 'visible' }} dangerouslySetInnerHTML={{ __html: c.svg }} />
              </span>
              <span>{c.name}</span>
            </button>
          ))}
        </div>
        <p className="small muted mt">Shown next to your coins on the Dashboard and in Rewards.</p>
      </div>

      <div className="mt-lg">
        <div className="label" id="look-critters">Little animals</div>
        <div className="tabs" role="radiogroup" aria-labelledby="look-critters">
          {[{ on: true, label: 'Show' }, { on: false, label: 'Hide' }].map((o) => (
            <button key={o.label} type="button" role="radio" aria-checked={prefs.critters === o.on}
              className={'tab' + (prefs.critters === o.on ? ' active' : '')} onClick={() => setPrefs({ critters: o.on })}>
              {o.label}
            </button>
          ))}
        </div>
        <div className="look-cursors mt" role="group" aria-label="Which animals come out">
          {CRITTER_CHOICES.map((c) => {
            const on = prefs.critterPick.includes(c.name);
            return (
              <button key={c.name} type="button" aria-pressed={on} disabled={!prefs.critters}
                className={'look-option look-critter' + (on ? ' on' : '')}
                onClick={() => { const cur = getPrefs().critterPick; setPrefs({ critterPick: cur.includes(c.name) ? cur.filter((n) => n !== c.name) : [...cur, c.name] }); }}>
                <span className="look-pics" dangerouslySetInnerHTML={{ __html: c.picture }} />
                <span>{c.name === 'Duckling' ? 'Duck' : c.name === 'Bumblebee' ? 'Bee' : c.name}</span>
              </button>
            );
          })}
        </div>
        <p className="small muted mt">Pick the ones you like; they wander along the bottom of the screen. Click one to make it happy.</p>
      </div>
    </div>
  );
}
