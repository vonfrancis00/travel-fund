const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function validMonth(key) {
  return typeof key === 'string' && /^(20[0-9]{2}|2100)-(0[1-9]|1[0-2])$/.test(key);
}
function monthHeader(key) {
  if (!validMonth(key)) throw new Error('Invalid month.');
  const [year, month] = key.split('-');
  return MONTHS[Number(month)-1] + ' ' + year;
}
function keyFromHeader(header) {
  const match = /^([A-Za-z]+) (20[0-9]{2}|2100)$/.exec(String(header));
  const index = match ? MONTHS.indexOf(match[1]) : -1;
  if (index < 0) throw new Error('Invalid ledger column: ' + header);
  return match[2] + '-' + String(index+1).padStart(2, '0');
}
function normalizeRows(input) {
  if (!input.length) return [['Family Name']];
  const rows = input.map(row => row.slice());
  if (rows[0][0] !== 'Family Name') throw new Error('Ledger must start with Family Name in A1.');
  const columns = rows[0].slice(1).map(keyFromHeader);
  if (new Set(columns).size !== columns.length) throw new Error('Duplicate month headers in Ledger.');
  const names = new Set();
  for (const row of rows.slice(1)) {
    if (typeof row[0] !== 'string' || !row[0].trim()) throw new Error('Ledger contains a blank or invalid family name.');
    const name = row[0].toLowerCase();
    if (names.has(name)) throw new Error('Duplicate family names in Ledger.');
    names.add(name);
    for (let col = 1; col < rows[0].length; col++) {
      const value = row[col];
      if (value !== '' && value != null && (typeof value !== 'number' || !Number.isSafeInteger(Math.round(value*100)) || value < 0 || Math.abs(value*100-Math.round(value*100)) > 0.0001)) {
        throw new Error('Ledger amounts must be nonnegative numbers with up to 2 decimal places.');
      }
    }
  }
  return rows.map(row => Array.from({length:rows[0].length}, (_, i) => row[i] ?? ''));
}
function snapshot(rows) {
  const months = rows[0].slice(1).map(keyFromHeader);
  return {
    months,
    families: rows.slice(1).map(row => ({
      name: row[0],
      savings: Object.fromEntries(months.map((month,i) => [month, Math.round(Number(row[i+1] || 0)*100)]))
    }))
  };
}
function applyAction(input, action, data = {}) {
  const rows = normalizeRows(input);
  if (action === 'list') return { rows, ledger: snapshot(rows) };
  if (action === 'addFamily') {
    const name = typeof data.name === 'string' ? data.name.trim().replace(/\s+/g,' ') : '';
    if (!name || name.length > 100 || /^[=+\-@']/.test(name) || /[\x00-\x1f]/.test(name)) throw new Error('Enter a valid family name (1–100 characters).');
    if (rows.slice(1).some(row => row[0].toLowerCase() === name.toLowerCase())) throw new Error('This family already exists.');
    rows.push([name, ...Array(rows[0].length-1).fill('')]);
    return {rows, ledger:snapshot(rows)};
  }
  if (action !== 'deposit') throw new Error('Unknown ledger action.');
  const row = rows.slice(1).findIndex(r => r[0] === data.family) + 1;
  if (row === 0) throw new Error('Select an existing family.');
  const amount = data.amountCents;
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100000000000) throw new Error('Enter a valid positive amount up to ₱1,000,000,000.');
  if (amount < 50000) throw new Error('Enter a total contribution of at least ₱500.00.');
  if (!Array.isArray(data.months) || !data.months.length || data.months.length > 12 ||
      data.months.some(m => !validMonth(m)) || new Set(data.months).size !== data.months.length ||
      new Set(data.months.map(m => m.slice(0,4))).size !== 1) throw new Error('Select one or more unique months from the same year.');
  const paidMonths = data.months.map(monthHeader).filter(header => rows[row][rows[0].indexOf(header)] > 0);
  if (paidMonths.length) throw new Error('Already paid for this family: ' + paidMonths.join(', ') + '.');
  const base = Math.floor(amount/data.months.length);
  const remainder = amount % data.months.length;
  const allocations = data.months.map((key,i) => {
    const header = monthHeader(key);
    let col = rows[0].indexOf(header);
    if (col < 0) {
      col = rows[0].length;
      rows[0].push(header);
      for (const r of rows.slice(1)) r.push('');
    }
    const cents = base + (i<remainder ? 1 : 0);
    rows[row][col] = cents/100;
    return {month:key, cents};
  });
  return {rows, ledger:snapshot(rows), allocations};
}


// Run from the Apps Script editor as the account that deploys the web app.
function authorizeProofUploads() {
  ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, ['https://www.googleapis.com/auth/drive']);
  const props = PropertiesService.getScriptProperties();
  const folder = proofFolder_(props);
  console.log('Proof upload folder: ' + folder.getName());
}

function proofFolder_(props) {
  const folderId = props.getProperty('PROOF_FOLDER_ID');
  if (!folderId) throw new Error('Set PROOF_FOLDER_ID to save contributions with proof of payment.');
  return DriveApp.getFolderById(folderId);
}

function saveProof_(props, data) {
  const formats = {
    'image/jpeg': {extension:'jpg', signature:[255,216,255]},
    'image/png': {extension:'png', signature:[137,80,78,71,13,10,26,10]},
    'application/pdf': {extension:'pdf', signature:[37,80,68,70,45]}
  };
  const proof = data.proof;
  const maxBytes = 5 * 1024 * 1024;
  const format = proof && Object.prototype.hasOwnProperty.call(formats, proof.type) && formats[proof.type];
  const invalidProof = 'Choose a JPG, PNG, or PDF file up to 5 MB.';
  if (!format || typeof proof.base64 !== 'string' || !proof.base64.length ||
      proof.base64.length > Math.ceil(maxBytes / 3) * 4 ||
      proof.base64.length % 4 || /[^A-Za-z0-9+/=]/.test(proof.base64)) {
    throw new Error(invalidProof);
  }
  const bytes = Utilities.base64Decode(proof.base64);
  if (bytes.length > maxBytes || bytes.length < format.signature.length ||
      !format.signature.every((byte, i) => (bytes[i] & 255) === byte)) {
    throw new Error(invalidProof);
  }
  const timestamp = new Date().toISOString();
  const filename = [data.family, data.months.join(', '), (data.amountCents / 100).toFixed(2) + ' PHP', timestamp]
    .join(' - ') + '.' + format.extension;
  proofFolder_(props).createFile(Utilities.newBlob(bytes, proof.type, filename));
}

const CASH_PREFIX = 'pendingCash:';

function pendingCash_(props) {
  return Object.entries(props.getProperties())
    .filter(([key]) => key.startsWith(CASH_PREFIX))
    .map(([key, value]) => ({...JSON.parse(value), id:key.slice(CASH_PREFIX.length)}))
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}

function checkPendingMonths_(props, data) {
  const overlaps = pendingCash_(props).some(payment => payment.family === data.family &&
    payment.months.some(month => data.months.includes(month)));
  if (overlaps) throw new Error('A cash contribution already awaits approval for one or more selected months.');
}

function recordedCash_(rows, payment) {
  const family = snapshot(rows).families.find(item => item.name === payment.family);
  const base = Math.floor(payment.amountCents / payment.months.length);
  const remainder = payment.amountCents % payment.months.length;
  return payment.months.every((month, index) => family?.savings[month] === base + (index < remainder ? 1 : 0));
}

// Set SPREADSHEET_ID, PROOF_FOLDER_ID, and DASHBOARD_USERNAME in Script Properties.
function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  let lock;
  try {
    const request = JSON.parse(e.postData.contents);
    if (request.action === 'deposit' || (request.action === 'depositWithProof' && !request.data?.proof?.base64)) {
      throw new Error('Upload proof of payment before saving.');
    }
    const dashboardAction = request.action === 'listCash' || request.action === 'approveCash';
    if (dashboardAction) {
      const expected = props.getProperty('DASHBOARD_USERNAME')?.trim();
      if (!expected || request.data?.username !== expected) throw new Error('Cash approvals require dashboard access. Check the Apps Script DASHBOARD_USERNAME setting.');
    }
    if (!props.getProperty('SPREADSHEET_ID')) throw new Error('Set SPREADSHEET_ID in Script Properties.');
    lock = LockService.getScriptLock();
    lock.waitLock(30000);
    const book = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID'));
    let sheet = book.getSheetByName('Ledger');
    if (!sheet) sheet = book.insertSheet('Ledger');
    const previous = sheet.getLastRow() ? sheet.getDataRange().getValues() : [];
    const hasProof = request.action === 'depositWithProof';
    const data = request.data;
    if (request.action === 'listCash') {
      return json_({ok:true, ledger:snapshot(normalizeRows(previous)), pendingCash:pendingCash_(props)});
    }
    if (request.action === 'submitCash') {
      applyAction(previous, 'deposit', data);
      checkPendingMonths_(props, data);
      const payment = {family:data.family, amountCents:data.amountCents, months:data.months, submittedAt:new Date().toISOString()};
      props.setProperty(CASH_PREFIX + Utilities.getUuid(), JSON.stringify(payment));
      return json_({ok:true, ledger:snapshot(normalizeRows(previous)), pending:true});
    }
    let payment;
    let paymentKey;
    if (request.action === 'approveCash') {
      if (typeof data.id !== 'string' || !/^[\da-f-]{36}$/i.test(data.id)) throw new Error('Select a pending cash contribution.');
      paymentKey = CASH_PREFIX + data.id;
      const value = props.getProperty(paymentKey);
      if (!value) throw new Error('This cash contribution is no longer pending. Refresh the dashboard.');
      payment = JSON.parse(value);
      // A retry can finish clearing the queue if the ledger write already succeeded.
      if (payment.approving && recordedCash_(normalizeRows(previous), payment)) {
        props.deleteProperty(paymentKey);
        return json_({ok:true, ledger:snapshot(normalizeRows(previous)), pendingCash:pendingCash_(props)});
      }
    }
    const action = hasProof || payment ? 'deposit' : request.action;
    const result = applyAction(previous, action, payment || data);
    if (hasProof) checkPendingMonths_(props, data);
    if (action !== 'list' || !previous.length) {
      const height = result.rows.length;
      const width = result.rows[0].length;
      if (sheet.getMaxColumns() < width) sheet.insertColumnsAfter(sheet.getMaxColumns(), width-sheet.getMaxColumns());
      if (sheet.getMaxRows() < height) sheet.insertRowsAfter(sheet.getMaxRows(), height-sheet.getMaxRows());
      sheet.getRange(1,1,1,width).setNumberFormat("@");
      sheet.getRange(1,1,height,1).setNumberFormat("@");
      sheet.getRange(1,1,1,width).setBackground('#105b55').setFontColor('#ffffff').setFontWeight('bold');
      sheet.setFrozenRows(1);
      sheet.setFrozenColumns(1);
      sheet.setColumnWidth(1, 230);
      if (width > 1) {
        sheet.setColumnWidths(2,width-1,145);
        if (height > 1) sheet.getRange(2,2,height-1,width-1).setNumberFormat('"₱"#,##0.00');
      }
      const ledgerRange = sheet.getRange(1,1,height,width);
      if (hasProof) saveProof_(props, data);
      if (payment) props.setProperty(paymentKey, JSON.stringify({...payment, approving:true}));
      ledgerRange.setValues(result.rows);
      SpreadsheetApp.flush();
    }
    if (payment) {
      props.deleteProperty(paymentKey);
      return json_({ok:true, ledger:result.ledger, pendingCash:pendingCash_(props)});
    }
    return json_({ok:true, ledger:result.ledger, allocations:result.allocations || []});
  } catch (error) {
    return json_({ok:false,error:error.message || 'Unable to access ledger.'});
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}
function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
