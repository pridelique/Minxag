// minxag ver.3: the same app as a chocolate & chartreuse scrapbook (a different paper per
// feature, cut-out stickers). It loads only its own stylesheet and click effect.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './v3.css';
import App from '../../src/App';
import { installV3ClickEffect } from './clickEffect';
import { installLookPrefs } from './cursors';
import { installCritters } from './critters.js';
import { installClickSounds } from './sounds';
import { installPageLoaders } from './pageLoaders.js';
import LookSettings from './LookSettings';
import V3CoinIcon from './CoinIcon';
import SearchButton from './Search';
import { installChatBot } from './ChatBot';
import { useData } from '../../src/store/data';
import { syncNoteIndex } from '../../src/lib/notesSearch';
import { Slots } from '../../src/v3/slots';

document.documentElement.classList.add('v3');
installLookPrefs();
installV3ClickEffect();
installCritters();
installClickSounds();
installPageLoaders();
Slots.settingsExtra = LookSettings;
Slots.coinIcon = V3CoinIcon;
Slots.navExtra = SearchButton;
installChatBot();

// Keep "Ask my notes" up to date: re-index a few seconds after notes change (quietly skipped until it is set up)
let noteTimer: number | undefined;
useData.subscribe((s, prev) => {
  if (s.notes === prev.notes) return;
  clearTimeout(noteTimer);
  noteTimer = window.setTimeout(() => { syncNoteIndex().catch(() => undefined); }, 6000);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
