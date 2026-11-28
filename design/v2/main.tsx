// minxag ver.2: the same app with playful extras switched on.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import './v2.css';
import App from '../../src/App';
import { installClickEffect } from '../../src/lib/clickEffects';
import { V2 } from '../../src/v2/flag';

const BASE = '/design/v2';
V2.on = true;
(window as unknown as { __MINXAG_BASE__?: string }).__MINXAG_BASE__ = BASE;
document.documentElement.classList.add('v2');
installClickEffect();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App basename={BASE} />
  </StrictMode>,
);
