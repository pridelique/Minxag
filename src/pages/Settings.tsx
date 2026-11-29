import { useRef, useState } from 'react';
import { useAuth, useCurrentProfile } from '../store/auth';
import { snapshot, useData, useSync } from '../store/data';
import { cloud } from '../lib/supabase';
import { loadImage, putImage } from '../lib/images';
import { PageHead } from '../components/ui';
import { dayKey } from '../lib/date';
import type { UserData } from '../store/types';
import { Slots } from '../v3/slots';

function imageIds(d: UserData): string[] {
  return [...Object.values(d.photos), ...d.vision.map((b) => b.imageId).filter((x): x is string => !!x)];
}

export default function Settings() {
  const profile = useCurrentProfile();
  const { signOut, changePassword, deleteProfile, importLocalProfile } = useAuth.getState();
  const localProfiles = useAuth((s) => s.profiles);
  const sync = useSync();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const exportData = async () => {
    const data = snapshot();
    const images: Record<string, string> = {};
    for (const id of imageIds(data)) {
      const v = await loadImage(id);
      if (v) images[id] = v;
    }
    const blob = new Blob([JSON.stringify({ app: 'minxag', version: 1, exportedAt: new Date().toISOString(), data, images })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `minxag-backup-${dayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = async (file?: File) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      if (json.app !== 'minxag' || !json.data) throw new Error('This file is not a minxag backup.');
      if (!confirm('Importing will replace all current data in this profile. Continue?')) return;
      for (const [id, v] of Object.entries(json.images ?? {})) await putImage(id, v as string);
      useData.getState().replaceAll(json.data);
      setMsg('The backup has been restored.');
    } catch (e) {
      setMsg((e as Error).message || 'The file could not be read.');
    }
  };

  return (
    <div className="page">
      <PageHead title="Settings" />

      <div className="card">
        <div className="card-title"><h2>Profile</h2></div>
        <div className="row between">
          <span>Signed in as <strong>{profile?.name}</strong>{profile?.email && <span className="muted small"> ({profile.email})</span>}</span>
          <button className="btn" onClick={signOut}>Sign out</button>
        </div>
        {cloud && (
          <p className="small muted" style={{ marginTop: 10 }}>
            {sync.status === 'saving' ? 'Saving to your account…'
              : sync.status === 'offline' ? 'Offline: changes are kept on this device and will be saved when the connection returns.'
              : sync.status === 'error' ? `Not saved to your account yet: ${sync.message ?? 'unknown error'}. Changes are kept on this device and it keeps trying on its own.`
              : 'All changes are saved to your account.'}
          </p>
        )}
      </div>

      {cloud && localProfiles.length > 0 && (
        <div className="card mt">
          <div className="card-title"><h2>Profiles on this device</h2></div>
          <p className="muted small" style={{ marginBottom: 12 }}>
            These profiles were made before accounts were added. Copying one replaces the data in this account with that profile’s data.
          </p>
          {localProfiles.map((p) => (
            <div key={p.id} className="row between" style={{ marginTop: 8 }}>
              <span>{p.name}</span>
              <button className="btn sm" onClick={async () => {
                if (!confirm(`Copy all data from “${p.name}” into this account? The current data in this account will be replaced.`)) return;
                const err = await importLocalProfile(p.id);
                setMsg(err ?? `The data from “${p.name}” has been copied into this account.`);
              }}>Copy into this account</button>
            </div>
          ))}
        </div>
      )}

      {Slots.settingsExtra && <Slots.settingsExtra />}

      <form className="card mt" onSubmit={async (e) => { e.preventDefault(); const err = await changePassword(cur, next); setMsg(err ?? 'The password has been changed.'); if (!err) { setCur(''); setNext(''); } }}>
        <div className="card-title"><h2>Change password</h2></div>
        <div className="grid grid-2">
          <input className="input" type="password" placeholder="Current password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
          <input className="input" type="password" placeholder="New password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <button className="btn mt">Update password</button>
      </form>

      <div className="card mt">
        <div className="card-title"><h2>Data</h2></div>
        <p className="muted small" style={{ marginBottom: 12 }}>
          {cloud
            ? 'Your data, photos and settings are saved to your account. You can also export a backup file to keep a copy.'
            : 'All data is stored in this browser. Export a backup regularly to avoid losing it, or to move it to another device.'}
        </p>
        <div className="row wrap">
          <button className="btn" onClick={exportData}>Export backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Import backup</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { importData(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </div>

      {msg && <p className="small mt">{msg}</p>}

      <div className="card mt">
        <div className="card-title"><h2>{cloud ? 'Delete my data' : 'Delete profile'}</h2></div>
        <p className="muted small" style={{ marginBottom: 12 }}>
          {cloud ? 'Permanently deletes all of this account’s data and photos, from your account and from this device, and signs you out.' : 'Permanently removes this profile and all of its data from this device.'}
        </p>
        <button className="btn danger" onClick={() => confirm(cloud ? 'Delete all of this account’s data? This cannot be undone.' : 'Delete this profile and all of its data? This cannot be undone.') && deleteProfile()}>{cloud ? 'Delete my data' : 'Delete profile'}</button>
      </div>
    </div>
  );
}
