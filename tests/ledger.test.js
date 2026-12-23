import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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
