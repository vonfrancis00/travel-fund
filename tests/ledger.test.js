import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
const script = vm.createContext({});
vm.runInContext(readFileSync(new URL('../google-apps-script/Code.gs',import.meta.url),'utf8'),script);
const apply = (...args) => JSON.parse(JSON.stringify(script.applyAction(...args)));

test('Google Apps Script: split deposits and track paid months by family and year',()=>{
  let {rows} = apply([], 'addFamily',{name:'Garcia Family'});
  ({rows}=apply(rows,'addFamily',{name:'Dela Cruz Family'}));
  let result=apply(rows,'deposit',{family:'Garcia Family',amountCents:100000,months:['2027-02','2027-01','2027-03']});
  assert.deepEqual(result.rows[0],['Family Name','February 2027','January 2027','March 2027']);
  assert.deepEqual(result.allocations.map(x=>x.cents),[33334,33333,33333]);
  assert.deepEqual(result.rows[1],['Garcia Family',333.34,333.33,333.33]);
  assert.deepEqual(result.rows[2],['Dela Cruz Family','','','']);
  assert.throws(()=>apply(result.rows,'deposit',{family:'Garcia Family',amountCents:50000,months:['2027-04','2027-01']}), /Already paid for this family: January 2027/);
  result=apply(result.rows,'deposit',{family:'Dela Cruz Family',amountCents:50000,months:['2027-01']});
  assert.equal(result.rows[2][2],500);
  result=apply(result.rows,'deposit',{family:'Garcia Family',amountCents:50000,months:['2028-01']});
  assert.equal(result.rows[0][4],'January 2028');
  assert.equal(result.ledger.families[0].savings['2028-01'],50000);
});
test('Google Apps Script: rejects malformed or duplicate input',()=>{
  const {rows}=apply([],'addFamily',{name:'Garcia'});
  assert.throws(()=>apply(rows,'addFamily',{name:'garcia'}));
  assert.throws(()=>apply(rows,'addFamily',{name:'=malicious'}));
  assert.throws(()=>apply(rows,'deposit',{family:'Missing',amountCents:50000,months:['2027-01']}), /existing family/);
  assert.throws(()=>apply(rows,'deposit',{family:'Garcia',amountCents:50000,months:['2027-01','2027-01']}), /unique months/);
  assert.throws(()=>apply(rows,'deposit',{family:'Garcia',amountCents:49999,months:['2027-01']}), /at least ₱500/);
});

test('cash stays pending until dashboard approval and GoTyme records with proof', () => {
  let {rows} = apply([], 'addFamily', {name:'Garcia'});
  const properties = new Map([['SPREADSHEET_ID', 'ledger'], ['DASHBOARD_USERNAME', 'dashboard']]);
  const uploaded = [];
  const range = {
    getValues: () => rows, setValues: values => { rows = values; },
    setNumberFormat() {},
    setBackground: () => range, setFontColor: () => range, setFontWeight() {},
  };
  const sheet = {
    getLastRow: () => rows.length, getDataRange: () => range, getRange: () => range,
    getMaxColumns: () => 10, getMaxRows: () => 10,
    setFrozenRows() {}, setFrozenColumns() {}, setColumnWidth() {}, setColumnWidths() {},
  };
  const context = vm.createContext({
    PropertiesService: {getScriptProperties: () => ({
      getProperty: key => properties.get(key),
      getProperties: () => Object.fromEntries(properties),
      setProperty: (key, value) => properties.set(key, value),
      deleteProperty: key => properties.delete(key),
    })},
    SpreadsheetApp: {openById: () => ({getSheetByName: () => sheet}), flush() {}},
    LockService: {getScriptLock: () => ({waitLock() {}, hasLock: () => true, releaseLock() {}})},
    ContentService: {createTextOutput: text => ({setMimeType: () => text}), MimeType: {JSON:'json'}},
    Utilities: {getUuid: randomUUID, base64Decode: data => Buffer.from(data,'base64'), newBlob: (...args) => args},
    DriveApp: {getFolderById: () => ({createFile: file => uploaded.push(file)})},
  });
  vm.runInContext(readFileSync(new URL('../google-apps-script/Code.gs',import.meta.url),'utf8'),context);
  const post = (action, data) => JSON.parse(context.doPost({postData:{contents:JSON.stringify({action,data})}}));
  const cash = {family:'Garcia', amountCents:50001, months:['2027-01','2027-02']};
  assert.equal(post('submitCash', cash).pending, true);
  assert.deepEqual(post('list').ledger.months, []);
  assert.equal(post('list').pendingCash, undefined);
  assert.equal(post('listCash', {username:'wrong'}).ok, false);
  const {pendingCash:[payment]} = post('listCash', {username:'dashboard'});
  assert.equal(payment.amountCents, cash.amountCents);
  assert.equal(post('approveCash', {id:payment.id}).ok, false);
  assert.match(post('submitCash', cash).error, /already awaits approval/);
  const proof = {type:'application/pdf',base64:Buffer.from('%PDF-1.7').toString('base64')};
  assert.match(post('depositWithProof', {...cash, proof}).error, /already awaits approval/);

  const approval = post('approveCash', {id:payment.id, username:'dashboard'});
  assert.deepEqual(approval.pendingCash, []);
  assert.deepEqual(approval.ledger.families[0].savings, {'2027-01':25001,'2027-02':25000});
  assert.equal(post('approveCash', {id:payment.id, username:'dashboard'}).ok, false);
  assert.equal(uploaded.length, 0);

  properties.set('PROOF_FOLDER_ID', 'proofs');
  const goTyme = {...cash, months:['2027-03']};
  assert.match(post('depositWithProof', goTyme).error, /Upload proof/);
  assert.equal(post('depositWithProof', {...goTyme, proof}).ledger.families[0].savings['2027-03'], 50001);
  assert.equal(uploaded.length, 1);
});
