// Comparison preview: the same app with the very first minimal styles.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './minimal.css';
import App from '../../src/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App basename="/design/minimal" />
  </StrictMode>,
);
