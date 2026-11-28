import { useState, type FormEvent } from 'react';
import { useAuth } from '../store/auth';
import { cloud } from '../lib/supabase';
import { LOGIN_SCENE } from '../scenes/scenes';
import { sceneSvg } from '../scenes/illustrations';

export default function Login() {
  const hasProfiles = useAuth((s) => s.profiles.length > 0);
  const [mode, setMode] = useState<'in' | 'up'>(cloud || hasProfiles ? 'in' : 'up');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'up' && password !== confirm) return setError('The passwords do not match.');
    setBusy(true);
    const { signIn, signUp } = useAuth.getState();
    const err = mode === 'in' ? await signIn(cloud ? email : name, password) : await signUp(name, password, email);
    setBusy(false);
    if (err) setError(err);
  };

  const showName = !cloud || mode === 'up';

  return (
    <div className="auth">
      <div className="auth-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: sceneSvg(LOGIN_SCENE) }} />
      <form className="card" onSubmit={submit}>
        <h1 style={{ fontSize: 28, marginBottom: 2 }}>minxag</h1>
        <p className="muted" style={{ marginBottom: 24 }}>
          {mode === 'in' ? 'Sign in to continue.' : cloud ? 'Create an account to get started.' : 'Create a profile to get started.'}
        </p>
        {showName && (
          <div className="field">
            <label className="label" htmlFor="name">Name</label>
            <input id="name" className="input" autoComplete={cloud ? 'nickname' : 'username'} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
        )}
        {cloud && (
          <div className="field">
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus={mode === 'in'} />
          </div>
        )}
        <div className="field">
          <label className="label" htmlFor="pw">Password</label>
          <input id="pw" type="password" className="input" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {mode === 'up' && (
          <div className="field">
            <label className="label" htmlFor="pw2">Confirm password</label>
            <input id="pw2" type="password" className="input" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
        )}
        {error && <p className="error" style={{ marginBottom: 12 }}>{error}</p>}
        <button className="btn primary" style={{ width: '100%' }} disabled={busy}>
          {busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : cloud ? 'Create account' : 'Create profile'}
        </button>
        <p className="small muted" style={{ marginTop: 16, textAlign: 'center' }}>
          {mode === 'in' ? 'New here? ' : `Already have ${cloud ? 'an account' : 'a profile'}? `}
          <button type="button" className="btn ghost sm" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(null); }}>
            {mode === 'in' ? (cloud ? 'Create an account' : 'Create a profile') : 'Sign in'}
          </button>
        </p>
        <p className="small faint" style={{ marginTop: 8, textAlign: 'center' }}>
          {cloud ? 'Your data is saved to your account, so it is there on every device.' : 'All data is stored privately on this device.'}
        </p>
      </form>
    </div>
  );
}
