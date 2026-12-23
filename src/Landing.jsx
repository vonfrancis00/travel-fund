import React, {useRef, useState} from 'react';
import {Banknote, ChevronDown, ChevronRight, ClipboardList, FileCheck, Gauge, UserRound, Users} from 'lucide-react';
import './Landing.css';

export default function Landing({
  onRecord, onUnlock, families, loading, connected, loadError, currency, monthName,
}) {
  const lookupDialog = useRef(null);
  const accessDialog = useRef(null);
  const [selectedFamily, setSelectedFamily] = useState('');
  const [showContributions, setShowContributions] = useState(false);
  const [username, setUsername] = useState('');
  const [checking, setChecking] = useState(false);
  const [accessError, setAccessError] = useState('');

  const savings = families.find(family => family.name === selectedFamily)?.savings;
  const contributions = Object.entries(savings ?? {}).filter(([, cents]) => cents > 0)
    .sort(([first], [second]) => first.localeCompare(second));
  const total = contributions.reduce((sum, [, cents]) => sum + cents, 0);

  async function unlock(event) {
    event.preventDefault();
    if (checking) return;
    const dialog = accessDialog.current;
    setChecking(true);
    setAccessError('');
    try {
      const response = await fetch('/api/dashboard-access', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username}),
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'Unable to open the dashboard.');
      if (dialog.open) {
        dialog.close();
        onUnlock(username.trim());
      }
    } catch (error) {
      if (dialog.open) setAccessError(error instanceof SyntaxError || error instanceof TypeError || error.name === 'TimeoutError'
        ? 'Unable to check the username. Please try again.'
        : error.message);
    } finally {
      setChecking(false);
    }
  }

  return <div className="fund-landing">
    <main className="fund-landing-main">
      <div className="fund-landing-heading">
        <h1>Casa A Family<br/>Travel Fund</h1>
        <p className="fund-landing-tagline">Our family travel savings for future adventures together.</p>
      </div>
      <div className="fund-landing-actions">
        <button type="button" className="primary-button" aria-haspopup="dialog" onClick={() => onRecord()}>
          <Banknote aria-hidden="true" size={21}/>
          <span className="fund-action-copy">
            <span>Record Contribution</span>
            <span className="fund-action-description">Add and track a family contribution</span>
          </span>
          <ChevronRight className="fund-action-arrow" aria-hidden="true"/>
        </button>
        <button type="button" className="secondary-button" aria-haspopup="dialog" onClick={() => {
          setSelectedFamily('');
          setShowContributions(false);
          lookupDialog.current.showModal();
        }}>
          <ClipboardList aria-hidden="true" size={21}/>
          <span className="fund-action-copy">
            <span>Show My Contribution</span>
            <span className="fund-action-description">View your recorded contributions</span>
          </span>
          <ChevronRight className="fund-action-arrow" aria-hidden="true"/>
        </button>
      </div>
    </main>
    <footer className="fund-landing-footer">
      <button type="button" className="fund-dashboard-trigger" aria-haspopup="dialog" aria-controls="dashboard-access"
        onClick={() => {
          setUsername('');
          setAccessError('');
          accessDialog.current.showModal();
        }}>
        © {new Date().getFullYear()} Casa A Family Travel Fund.<span className="fund-copyright"> All rights reserved.</span>
      </button>
    </footer>

    <dialog ref={lookupDialog} className="ledger-dialog fund-lookup" aria-labelledby="lookup-heading">
      <header className="fund-lookup-header">
        <h2 id="lookup-heading" className="sr-only">Show My Contribution</h2>
        <form method="dialog">
          <button className="fund-lookup-close" aria-label="Close"/>
        </form>
      </header>
      <form className="fund-lookup-body" onSubmit={event => {
        event.preventDefault();
        setShowContributions(true);
      }}>
        <label htmlFor="lookup-family" className="fund-lookup-label">
          <span className="fund-lookup-label-icon"><Users aria-hidden="true"/></span>
          Family Name <span className="required-mark" aria-hidden="true">*</span>
        </label>
        <div className="fund-family-picker">
          <select id="lookup-family" className="field" required value={selectedFamily}
            disabled={loading || !connected || !families.length}
            onChange={event => {
              setSelectedFamily(event.target.value);
              setShowContributions(false);
            }}>
            <option value="" disabled>Select family</option>
            {families.map(({name}) => <option key={name} value={name}>{name}</option>)}
          </select>
          <ChevronDown aria-hidden="true"/>
        </div>
        {loading && <p role="status" className="mt-3 text-sm">Loading families…</p>}
        {!loading && !connected && <p role="alert" className="mt-3 text-sm text-red-700">{loadError || 'Unable to load families.'}</p>}
        {!loading && connected && !families.length && <p className="mt-3 text-sm">No families registered yet.</p>}
        <button type="submit" className="fund-lookup-submit" disabled={!savings || loading || !connected}>
          <FileCheck aria-hidden="true"/>
          <span>View Contribution</span>
          <ChevronRight aria-hidden="true"/>
        </button>
        <div aria-live="polite">
          {showContributions && savings && <div className="mt-5">
            {contributions.length ? <table className="w-full text-sm">
              <thead><tr className="text-left"><th scope="col">Month</th><th scope="col" className="text-right">Contribution</th></tr></thead>
              <tbody>
                {contributions.map(([month, cents]) => <tr key={month} className="border-t border-slate-200">
                  <td className="py-2">{monthName(month)} {month.slice(0, 4)}</td>
                  <td className="py-2 text-right tabular-nums">{currency(cents)}</td>
                </tr>)}
              </tbody>
            </table> : <p className="text-sm text-slate-600">No contributions recorded.</p>}
            <div className="fund-lookup-total mt-3 flex justify-between gap-3 rounded-lg bg-blue-50 px-3 py-3 font-bold text-blue-950">
              <span>Total Contribution</span><span className="tabular-nums">{currency(total)}</span>
            </div>
          </div>}
        </div>
      </form>
    </dialog>

    <dialog id="dashboard-access" ref={accessDialog} className="ledger-dialog fund-access" aria-labelledby="access-heading"
      onCancel={event => { if (checking) event.preventDefault(); }}>
      <header className="fund-access-header">
        <h2 id="access-heading" className="sr-only">Dashboard Access</h2>
        <form method="dialog">
          <button className="fund-lookup-close" aria-label="Close" disabled={checking}/>
        </form>
      </header>
      <form className="fund-access-body" onSubmit={unlock}>
        <label htmlFor="dashboard-username" className="fund-lookup-label">
          <span className="fund-lookup-label-icon"><UserRound aria-hidden="true"/></span>
          Access Key <span className="required-mark" aria-hidden="true">*</span>
        </label>
        <div className="fund-access-input">
          <UserRound aria-hidden="true"/>
          <input id="dashboard-username" className="field" autoFocus autoComplete="username" required
            placeholder="Enter your access key" maxLength={100} value={username}
            aria-invalid={Boolean(accessError)} aria-describedby={accessError ? 'dashboard-access-error' : undefined}
            onChange={event => {
              setUsername(event.target.value);
              setAccessError('');
            }}/>
        </div>
        {accessError && <p id="dashboard-access-error" role="alert" className="mt-3 text-sm text-red-700">{accessError}</p>}
        <button type="submit" className="fund-lookup-submit" disabled={checking || !username.trim()}>
          <Gauge aria-hidden="true"/>
          <span>{checking ? 'Checking…' : 'Open Dashboard'}</span>
          <ChevronRight aria-hidden="true"/>
        </button>
      </form>
    </dialog>
  </div>;
}
