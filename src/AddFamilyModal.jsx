import React from 'react';
import {Plane, Plus, Users, X} from 'lucide-react';
import './AddFamilyModal.css';

export default function AddFamilyModal({
  dialogRef, newNameInput, newName, setNewName, busy, error, closeOnBackdrop, onSubmit,
}) {
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="modal-title"
      aria-describedby="family-modal-description"
      onClick={closeOnBackdrop}
      onCancel={event => { if (busy) event.preventDefault(); }}
      className="ledger-dialog family-modal"
    >
      <div className="family-modal-content">
        <div className="family-modal-sky" aria-hidden="true">
          <span className="family-modal-flight"><Plane /></span>
        </div>
        <div className="family-modal-shore" aria-hidden="true" />
        <div className="family-modal-luggage" aria-hidden="true">
          <span className="family-modal-roller" />
          <span className="family-modal-case" />
          <span className="family-modal-hat" />
        </div>
        <button
          type="button"
          aria-label="Close"
          className="family-modal-close"
          onClick={() => dialogRef.current.close()}
          disabled={busy}
        >
          <X aria-hidden="true" />
        </button>
        <header className="family-modal-header">
          <div className="family-modal-badge"><Users aria-hidden="true" /></div>
          <h2 id="modal-title">Add a Family</h2>
          <p id="family-modal-description">Register a family in your travel savings ledger.</p>
        </header>
        <form className="family-modal-form" onSubmit={onSubmit}>
          <label htmlFor="new-name"><Users aria-hidden="true" /> Family Name <span className="required-mark" aria-hidden="true">*</span></label>
          <input
            id="new-name"
            ref={newNameInput}
            maxLength={100}
            placeholder="e.g. Garcia Family"
            value={newName}
            onChange={event => setNewName(event.target.value)}
            required
            disabled={busy}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'family-modal-error' : undefined}
          />
          {error && <p id="family-modal-error" role="alert">{error}</p>}
          <div className="family-modal-actions">
            <button type="button" onClick={() => dialogRef.current.close()} disabled={busy}>Cancel</button>
            <button type="submit" disabled={busy || !newName.trim()}>
              <Plus aria-hidden="true" /> {busy ? 'Adding…' : 'Add Family'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
