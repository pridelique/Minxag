import { useMemo, useState, type FormEvent } from 'react';
import { useDraft } from '../lib/draft';
import { useData } from '../store/data';
import { balance, earnings } from '../store/selectors';
import { CoinIcon, PageHead } from '../components/ui';
import { RowMenu } from '../components/RowMenu';
import { formatDateTime, formatDay } from '../lib/date';

export function useBalance() {
  const sessions = useData((s) => s.sessions);
  const habits = useData((s) => s.habits);
  const settings = useData((s) => s.rewardSettings);
  const redemptions = useData((s) => s.redemptions);
  return useMemo(() => {
    const earned = earnings(sessions, habits, settings);
    return { earned, balance: balance(earned, redemptions), redemptions };
  }, [sessions, habits, settings, redemptions]);
}

export default function Rewards() {
  const rewards = useData((s) => s.rewards);
  const settings = useData((s) => s.rewardSettings);
  const { addReward, deleteReward, redeem, setRewardSettings, updateReward } = useData.getState();
  const { earned, balance: coins, redemptions } = useBalance();
  const [draft, setDraft, clearDraft] = useDraft('reward:add', { name: '', price: '10' });
  const { name, price } = draft;
  const setName = (name: string) => setDraft({ name });
  const setPrice = (price: string) => setDraft({ price });
  const [editId, setEditId] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = Math.round(Number(price));
    if (!name.trim() || !(p > 0)) return;
    addReward(name.trim(), p);
    clearDraft();
  };

  const history = [
    ...earned.map((e) => ({ key: `e-${e.date}-${e.reason}`, sort: `${e.date}T23:59`, when: formatDay(e.date, { day: 'numeric', month: 'short', year: 'numeric' }), text: e.reason, amount: e.amount })),
    ...redemptions.map((r) => ({ key: r.id, sort: r.at, when: formatDateTime(r.at), text: `Redeemed: ${r.name}`, amount: -r.price })),
  ].sort((a, b) => b.sort.localeCompare(a.sort));

  return (
    <div className="page">
      <PageHead title="Rewards" subtitle="Earn coins by focusing and completing habits, then trade them for rewards you define." />

      <div className="grid grid-3">
        <div className="card stat">
          <span className="label">Balance</span>
          <span className="value"><CoinIcon size={20} /> {coins}</span>
        </div>
        <div className="card stat">
          <span className="label">Total earned</span>
          <span className="value">{earned.reduce((a, e) => a + e.amount, 0)}</span>
        </div>
        <div className="card stat">
          <span className="label">Total spent</span>
          <span className="value">{redemptions.reduce((a, r) => a + r.price, 0)}</span>
        </div>
      </div>

      <div className="grid grid-2 mt" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-title"><h2>Reward menu</h2></div>
          <form className="row" onSubmit={submit}>
            <input className="input grow" placeholder="Reward, e.g. One episode of a series" value={name} onChange={(e) => setName(e.target.value)} />
            <input className="input" type="number" min={1} style={{ width: 80 }} value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price" />
            <button className="btn primary">Add</button>
          </form>
          <div className="mt">
            {rewards.length === 0 && <div className="empty">No rewards yet. Create one above.</div>}
            {rewards.map((r) => (
              <div key={r.id} className="list-item reward-row">
                {editId === r.id ? (
                  <>
                    <input className="input grow" defaultValue={r.name} onChange={(e) => e.target.value.trim() && updateReward(r.id, { name: e.target.value.trim() })} />
                    <input className="input" type="number" min={1} style={{ width: 80 }} defaultValue={r.price} onChange={(e) => Number(e.target.value) > 0 && updateReward(r.id, { price: Math.round(Number(e.target.value)) })} />
                    <button className="btn sm" onClick={() => setEditId(null)}>Done</button>
                  </>
                ) : (
                  <>
                    <span className="grow">{r.name}</span>
                    <span className="num"><CoinIcon /> {r.price}</span>
                    <RowMenu label={`Options for ${r.name}`}>
                      {(close) => (
                        <>
                          <button type="button" role="menuitem" className="row-menu-item" onClick={() => { close(); setEditId(r.id); }}>Edit</button>
                          <button type="button" role="menuitem" className="row-menu-item danger" onClick={() => { close(); if (confirm(`Remove “${r.name}” from the menu?`)) deleteReward(r.id); }}>Delete</button>
                        </>
                      )}
                    </RowMenu>
                    {/* Redeem always sits on its own line under the name */}
                    <div className="reward-redeem">
                      <button
                        className="btn sm primary"
                        disabled={coins < r.price}
                        onClick={() => confirm(`Redeem “${r.name}” for ${r.price} coins?`) && redeem(r.id)}
                      >
                        Redeem
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title"><h2>Earning rules</h2></div>
          <div className="stack">
            <label className="row between"><span>Minutes of focus per coin</span>
              <input className="input" type="number" min={1} style={{ width: 80 }} value={settings.minutesPerCoin} onChange={(e) => setRewardSettings({ minutesPerCoin: Math.max(1, Number(e.target.value) || 1) })} />
            </label>
            <label className="row between"><span>Coins per completed habit</span>
              <input className="input" type="number" min={0} style={{ width: 80 }} value={settings.coinsPerHabit} onChange={(e) => setRewardSettings({ coinsPerHabit: Math.max(0, Number(e.target.value) || 0) })} />
            </label>
            <label className="row between"><span>Bonus for reaching the daily focus goal</span>
              <input className="input" type="number" min={0} style={{ width: 80 }} value={settings.coinsForFocusGoal} onChange={(e) => setRewardSettings({ coinsForFocusGoal: Math.max(0, Number(e.target.value) || 0) })} />
            </label>
            <p className="small faint">Coins are recalculated from your focus log and habits, so edits there are reflected here.</p>
          </div>
        </div>
      </div>

      <div className="card mt">
        <div className="card-title"><h2>History</h2></div>
        {history.length === 0 && <div className="empty">No activity yet.</div>}
        {history.slice(0, 200).map((h) => (
          <div key={h.key} className="list-item">
            <span className="muted small" style={{ width: 150 }}>{h.when}</span>
            <span className="grow">{h.text}</span>
            <span className="num" style={{ fontWeight: 600 }}>{h.amount > 0 ? `+${h.amount}` : h.amount}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
