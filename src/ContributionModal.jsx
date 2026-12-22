import React from 'react';
import {
  ArrowRight, Calculator, CalendarDays, Coins, Info, Plane, Plus, Save,
  SquareCheck, Users, Wallet, X,
} from 'lucide-react';
import './AddFamilyModal.css';
import './ContributionModal.css';

const monthIcons = ['❄️', '💗', '🍃', '🌱', '🌸', '🏖️', '☀️', '🌻', '🍂', '🎃', '🍁', '🎄'];

export default function ContributionModal({
  dialogRef, busy, loading, connected, families, family, setFamily, amount, setAmount,
  year, selected, setSelected, toggle, isPaid, allocations, cents, monthNames, monthName,
  currency, error, openFamily, closeOnBackdrop, onReset, onSubmit,
}) {
  const monthKeys = monthNames.map((_, index) => year + '-' + String(index + 1).padStart(2, '0'));
  const unpaidMonths = monthKeys.filter(key => !isPaid(key));
  const allSelected = unpaidMonths.length > 0 && selected.length === unpaidMonths.length;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="contribution-title"
      aria-describedby="contribution-description"
      onClick={closeOnBackdrop}
      onCancel={event => { if (busy) event.preventDefault(); }}
      onClose={onReset}
      className="ledger-dialog contribution-modal"
    >
      <header className="contribution-header">
        <div className="family-modal-sky" aria-hidden="true">
          <span className="family-modal-flight"><Plane /></span>
        </div>
        <div className="family-modal-luggage" aria-hidden="true">
          <span className="family-modal-roller" />
          <span className="family-modal-case" />
          <span className="family-modal-hat" />
        </div>
        <div className="contribution-badge"><Wallet aria-hidden="true" /></div>
        <div>
          <h2 id="contribution-title">Record Contribution</h2>
          <p id="contribution-description">Add a travel fund contribution for a family.</p>
        </div>
        <button
          type="button"
          aria-label="Close contribution form"
          className="family-modal-close"
          onClick={() => dialogRef.current.close()}
          disabled={busy}
        >
          <X aria-hidden="true" />
        </button>
      </header>
      <form className="contribution-form" onSubmit={onSubmit}>
        <div>
          <label htmlFor="family" className="contribution-label"><Users aria-hidden="true" /> Family Name</label>
          <div className="flex gap-2">
            <select id="family" value={family} onChange={event => setFamily(event.target.value)} disabled={busy || loading} className="field min-w-0 flex-1" required>
              <option value="">Select family</option>
              {families.map(item => <option key={item.name}>{item.name}</option>)}
            </select>
            <button type="button" aria-label="Add family" title="Add family" aria-haspopup="dialog" className="icon-button contribution-add" onClick={openFamily} disabled={busy || loading || !connected}>
              <Plus size={21} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="amount" className="contribution-label"><Coins aria-hidden="true" /> Total Amount</label>
          <div className="contribution-amount">
            <span aria-hidden="true">₱</span>
            <input id="amount" className="field" value={amount} onChange={event => setAmount(event.target.value)} placeholder="0.00" inputMode="decimal" aria-describedby="contribution-amount-help" required disabled={busy} />
          </div>
          <p id="contribution-amount-help" className="contribution-help"><Info aria-hidden="true" /> This total will be divided among selected months.</p>
        </div>
        <fieldset disabled={busy}>
          <legend className="sr-only">Select Months · {year}</legend>
          <div className="contribution-month-heading">
            <span className="contribution-label" aria-hidden="true"><CalendarDays /> Select Months · {year}</span>
            <button type="button" disabled={!unpaidMonths.length} onClick={() => setSelected(allSelected ? [] : unpaidMonths)}>
              <SquareCheck aria-hidden="true" /> {allSelected ? 'Clear All' : 'Select All'}
            </button>
          </div>
          <div className="contribution-months">
            {monthNames.map((month, index) => {
              const key = monthKeys[index];
              const paid = isPaid(key);
              const checked = paid || selected.includes(key);
              return (
                <label key={key} className={paid ? 'is-paid' : checked ? 'is-selected' : undefined}>
                  <input type="checkbox" checked={checked} disabled={paid} onChange={() => toggle(key)} />
                  <span className="contribution-month-icon" aria-hidden="true">{monthIcons[index]}</span>
                  {month}
                  {paid && <span className="contribution-paid">Paid</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
        <section className="contribution-allocation" aria-labelledby="allocation-title">
          <Calculator className="contribution-calculator" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="contribution-allocation-heading">
              <h3 id="allocation-title">Monthly Allocation</h3>
              <span>{selected.length} selected</span>
            </div>
            {allocations.length ? (
              <div className="mt-2 space-y-1 max-h-36 overflow-y-auto">
                {allocations.map(allocation => (
                  <div key={allocation.month} className="flex justify-between gap-2 text-xs">
                    <span>{monthName(allocation.month)}</span><strong>{currency(allocation.cents)}</strong>
                  </div>
                ))}
                <div className="border-t border-blue-200 pt-2 mt-2 flex justify-between gap-2 font-bold">
                  <span>Total</span><span>{currency(cents)}</span>
                </div>
              </div>
            ) : <p>Enter an amount and select months to view the breakdown.</p>}
          </div>
        </section>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy || loading || !connected || !family || !allocations.length} className="primary-button contribution-save">
          <Save size={17} aria-hidden="true" /> {busy ? 'Saving…' : 'Save Contribution'} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <div className="family-modal-shore" aria-hidden="true" />
      </form>
    </dialog>
  );
}
