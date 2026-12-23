import React from 'react';
import {
  ArrowRight, Calculator, CalendarDays, Coins, Info, Plane, Plus, Save,
  Paperclip, QrCode, SquareCheck, Users, Wallet, X,
} from 'lucide-react';
import './AddFamilyModal.css';
import './ContributionModal.css';

const monthIcons = ['❄️', '💗', '🍃', '🌱', '🌸', '🏖️', '☀️', '🌻', '🍂', '🎃', '🍁', '🎄'];

const paymentQr = import.meta.env.BASE_URL + 'qr.jpg';
const proofTypes = ['image/jpeg', 'image/png', 'application/pdf'];

export default function ContributionModal({
  dialogRef, busy, loading, connected, families, family, setFamily, amount, setAmount,
  year, selected, setSelected, toggle, isPaid, allocations, cents, monthNames, monthName,
  currency, amountError, error, openFamily, closeOnBackdrop, onReset, onSubmit,
}) {
  const [choosingMonths, setChoosingMonths] = React.useState(false);
  const [paymentType, setPaymentType] = React.useState('');
  const [detailsError, setDetailsError] = React.useState('');
  const stepHeading = React.useRef(null);
  const monthKeys = monthNames.map((_, index) => year + '-' + String(index + 1).padStart(2, '0'));
  const unpaidMonths = monthKeys.filter(key => !isPaid(key));
  const allSelected = unpaidMonths.length > 0 && selected.length === unpaidMonths.length;

  React.useLayoutEffect(() => {
    if (!dialogRef.current.open) return;
    dialogRef.current.scrollTop = 0;
    stepHeading.current.focus({preventScroll: true});
  }, [choosingMonths, dialogRef]);

  function submitStep(event) {
    event.preventDefault();
    if (busy || loading || !connected) return;
    if (choosingMonths) {
      onSubmit(event, paymentType);
      return;
    }
    if (!cents || amountError) {
      setDetailsError(amountError ? '' : 'Enter a valid total amount.');
      event.currentTarget.elements.namedItem('amount').focus();
      return;
    }
    const proof = event.currentTarget.elements.namedItem('proof');
    const file = proof?.files[0];
    if (file && (!proofTypes.includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)) {
      setDetailsError('Choose a JPG, PNG, or PDF file up to 5 MB.');
      proof.focus();
      return;
    }
    setDetailsError('');
    setChoosingMonths(true);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="contribution-title"
      aria-describedby="contribution-description"
      onClick={closeOnBackdrop}
      onCancel={event => { if (busy) event.preventDefault(); }}
      onClose={event => {
        if (event.target === event.currentTarget && !event.currentTarget.open) {
          setPaymentType('');
          event.currentTarget.scrollTop = 0;
          setChoosingMonths(false);
          setDetailsError('');
        }
        onReset(event);
      }}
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
      <form className="contribution-form" onSubmit={submitStep}>
        <h3 ref={stepHeading} tabIndex={-1} className="contribution-step-heading">
          {choosingMonths ? 'Step 2 of 2 · Select months' : 'Step 1 of 2 · Payment details'}
        </h3>
        <div className="contribution-step" hidden={choosingMonths} onChange={() => setDetailsError('')}>
          <div>
            <label htmlFor="family" className="contribution-label"><Users aria-hidden="true" /> Family Name <span className="required-mark" aria-hidden="true">*</span></label>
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
            <label htmlFor="amount" className="contribution-label"><Coins aria-hidden="true" /> Total Amount <span className="required-mark" aria-hidden="true">*</span></label>
            <div className="contribution-amount">
              <span aria-hidden="true">₱</span>
              <input id="amount" className="field" value={amount} onChange={event => setAmount(event.target.value)} placeholder="0.00" inputMode="decimal" aria-invalid={!!amountError} aria-describedby={amountError ? 'contribution-amount-help contribution-amount-error' : 'contribution-amount-help'} required disabled={busy} />
            </div>
            <p id="contribution-amount-help" className="contribution-help"><Info aria-hidden="true" /> This total will be divided among selected months.</p>
            {amountError && <p id="contribution-amount-error" className="text-sm text-red-700">{amountError}</p>}
          </div>
          <div>
            <label htmlFor="contribution-payment-type" className="contribution-label"><Wallet aria-hidden="true" /> Payment Type <span className="required-mark" aria-hidden="true">*</span></label>
            <select id="contribution-payment-type" className="field w-full" required disabled={busy}
              value={paymentType} onChange={event => setPaymentType(event.target.value)}>
              <option value="">Select payment type</option>
              <option value="cash">Cash</option>
              <option value="gotyme">GoTyme</option>
            </select>
            {paymentType === 'cash' && <p className="contribution-help">Cash contributions are recorded after dashboard approval.</p>}
          </div>
          {paymentType === 'gotyme' && <>
          <section className="contribution-payment" aria-labelledby="contribution-payment-heading">
            <h4 id="contribution-payment-heading" className="contribution-label"><QrCode aria-hidden="true" /> E-Money Payment QR</h4>
            <p className="contribution-help">Scan this QR code in your e-money app to send your contribution.</p>
            <a href={paymentQr} download="qr.jpg">
              <img className="contribution-payment-qr" src={paymentQr} alt="Family travel fund e-money payment QR code" />
              <span>Download QR code</span>
            </a>
          </section>
          <div>
            <label htmlFor="contribution-proof" className="contribution-label"><Paperclip aria-hidden="true" /> Proof of Payment <span className="required-mark" aria-hidden="true">*</span></label>
            <input id="contribution-proof" name="proof" type="file" accept="image/jpeg,image/png,application/pdf" className="field w-full" aria-describedby="contribution-proof-help" required disabled={busy} />
            <p id="contribution-proof-help" className="contribution-help">Upload a JPG, PNG, or PDF up to 5 MB.</p>
          </div>
          </>}
          {detailsError && <p role="alert" className="text-sm text-red-700">{detailsError}</p>}
          {error && !choosingMonths && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {!choosingMonths && <button type="submit" disabled={busy || loading || !connected} className="primary-button contribution-save">
            Next <ArrowRight size={18} aria-hidden="true" />
          </button>}
        </div>
        <div className="contribution-step" hidden={!choosingMonths}>
          <fieldset disabled={busy}>
            <legend className="sr-only">Select at least one month · {year}</legend>
            <div className="contribution-month-heading">
              <span className="contribution-label" aria-hidden="true"><CalendarDays /> Select Months · {year} <span className="required-mark">*</span></span>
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
            {!unpaidMonths.length && <p className="contribution-help">All months are paid for {family} in {year}.</p>}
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
          {error && choosingMonths && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="contribution-step-actions">
            <button type="button" disabled={busy} className="secondary-button" onClick={() => setChoosingMonths(false)}>Back</button>
            {choosingMonths && <button type="submit" disabled={busy || loading || !connected || !family || !allocations.length} className="primary-button contribution-save">
              <Save size={17} aria-hidden="true" /> {busy ? 'Saving…' : 'Save Contribution'}
            </button>}
          </div>
        </div>
        <div className="family-modal-shore" aria-hidden="true" />
      </form>
    </dialog>
  );
}
