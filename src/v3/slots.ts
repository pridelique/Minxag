// Extra pieces a preview version can plug into shared pages.
// Only the ver.3 entry (design/v3) fills these; the normal app leaves them empty.
import type { ComponentType } from 'react';

export const Slots: { settingsExtra: ComponentType | null; coinIcon: ComponentType<{ size?: number }> | null } = { settingsExtra: null, coinIcon: null };
