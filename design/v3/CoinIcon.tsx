// ver.3 coin: the picture next to coin amounts. Which one is chosen in Settings
// (see coinIcons.ts); drawn a size up from the plain app's coin.
import { useSyncExternalStore } from 'react';
import { getPrefs, subscribePrefs } from './cursors';
import { coinSvg } from './coinIcons';

export default function V3CoinIcon({ size = 14 }: { size?: number }) {
  const prefs = useSyncExternalStore(subscribePrefs, getPrefs);
  const px = size >= 20 ? 32 : 20; // the app asks for 20 (big numbers) or 14 (prices)
  return (
    <svg className="v3-coin" width={px} height={px} viewBox="0 0 32 32" aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: '-0.28em', flexShrink: 0, overflow: 'visible' }}
      dangerouslySetInnerHTML={{ __html: coinSvg(prefs.coin) }} />
  );
}
