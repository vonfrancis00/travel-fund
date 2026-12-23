import React, {useEffect,useMemo,useRef,useState} from 'react';
import {Coins, Menu, Users, CalendarDays, Plus, RefreshCw, Search, Check, CircleAlert, X, Banknote, Download, Luggage, Plane} from 'lucide-react';
import ContributionModal from './ContributionModal.jsx';
import AddFamilyModal from './AddFamilyModal.jsx';
import Sidebar from './Sidebar.jsx';
import Landing from './Landing.jsx';
import './styles.css';
import './MonthlyNotice.css';

const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const pesoFormatter = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'});
const currency = cents => pesoFormatter.format(cents/100);
const defaultYear = 2027;
const years = Array.from({length: 5}, (_, index) => defaultYear + index);
const monthlyMinimumCents = 50000;
const monthName = key => MONTHS[Number(key.slice(5))-1];
const emptyLedger={families:[],months:[]};
const proofTypes = ['image/jpeg', 'image/png', 'application/pdf'];
function readProof(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({type:file.type, base64:reader.result.split(',')[1]});
    reader.onerror = () => reject(new Error('Unable to read the proof of payment. Choose the file again.'));
    reader.readAsDataURL(file);
  });
}
function sectionFromHash(){
  const section=window.location.hash.slice(1);
  return section==='families' || section==='totals' ? section : 'overview';
}
function parseCents(value) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole,fraction=''] = value.trim().split('.');
  const cents = Number(whole)*100+Number(fraction.padEnd(2,'0'));
  return Number.isSafeInteger(cents) && cents>0 && cents<=100000000000 ? cents:null;
}
async function api(path,body) {
  const options = body === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  };
  let res;
  try {
    res = await fetch('/api/'+path, {...options, signal:AbortSignal.timeout(body === undefined ? 22000 : 50000)});
  } catch (error) {
    if (error.name === 'TimeoutError') throw new Error('The ledger request timed out. Please try again.');
    throw new Error('Unable to reach the ledger API. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!data) throw new Error(`The ledger API returned an unexpected response (HTTP ${res.status}). Check that the API is running.`);
  if (!res.ok || !data.ok) throw new Error(data.error || 'Unable to complete request.');
  if (!Array.isArray(data.ledger?.families) || !Array.isArray(data.ledger?.months)) {
    throw new Error('The ledger API returned incomplete data.');
  }
  return data;
}
function Stat({icon:Icon,label,value,detail,tone}) {
  return <article className={'stat-card stat-card--'+tone}>
    <span className="stat-icon"><Icon size={32} aria-hidden="true"/></span>
    <div><h2>{label}</h2><strong>{value}</strong><p>{detail}</p></div>
  </article>;
}
export default function App(){
  const [ledger,setLedger]=useState(emptyLedger), [connected,setConnected]=useState(false), [year,setYear]=useState(defaultYear);
  const [family,setFamily]=useState(''),[amount,setAmount]=useState(''),[selected,setSelected]=useState([]);
  const [query,setQuery]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[newName,setNewName]=useState(''),[modalError,setModalError]=useState('');
  const [menuOpen,setMenuOpen]=useState(true);
  const [activeSection,setActiveSection]=useState(sectionFromHash);
  const [contributionError,setContributionError]=useState('');
  const [dashboardUsername,setDashboardUsername]=useState('');
  const [pendingCash,setPendingCash]=useState([]);
  const [approvalError,setApprovalError]=useState('');
  const monthlyNoticeDialog = useRef(null);
  const successDialog = useRef(null);
  const contributionDialog=useRef(null), familyDialog=useRef(null), newNameInput=useRef(null);

  function openContribution(name){
    setFamily(name || '');
    setSelected([]);
    setContributionError('');
    contributionDialog.current.showModal();
  }
  function resetContribution(e){
    if(e.target!==e.currentTarget || e.currentTarget.open) return;
    setFamily('');
    setAmount('');
    setSelected([]);
    setContributionError('');
  }
  function openFamily(){
    if(busy) return;
    setModalError('');
    familyDialog.current.showModal();
    newNameInput.current.focus();
  }
  function closeOnBackdrop(e){
    if(!busy && e.target===e.currentTarget) e.currentTarget.close();
  }
  const applyResult = data => {setLedger(data.ledger);setConnected(true)};
  const refresh = async (username = dashboardUsername) => {
    setLoading(true);setError('');
    setApprovalError('');
    try {
      if (username) {
        try {
          const result = await api('cash-approvals', {username});
          applyResult(result);
          setPendingCash(result.pendingCash);
          return;
        } catch (err) {
          setApprovalError(err.message);
        }
      }
      applyResult(await api('ledger'));
    } catch (err) {
      setConnected(false);setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(()=>{refresh()},[]);
  useEffect(() => {
    const dialog = monthlyNoticeDialog.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    if (notice && !successDialog.current.open) successDialog.current.showModal();
  }, [notice]);
  useEffect(()=>{
    const updateSection=()=>setActiveSection(sectionFromHash());
    window.addEventListener('hashchange',updateSection);
    return ()=>window.removeEventListener('hashchange',updateSection);
  },[]);
  const isOverview=activeSection==='overview';
  const showSavings=activeSection!=='families';
  const {months,familyTotals,total} = useMemo(() => {
    const months = ledger.months.filter(key => key.startsWith(year+'-'));
    const familyTotals = new Map(ledger.families.map(family => [
      family, months.reduce((sum,key) => sum+(family.savings[key]||0),0)
    ]));
    const total = [...familyTotals.values()].reduce((sum,value) => sum+value,0);
    return {months,familyTotals,total};
  }, [ledger,year]);
  const visibleMonths=isOverview ? months : [];
  const columnCount=1+visibleMonths.length+Number(showSavings)+Number(isOverview);
  const totalFor = family => familyTotals.get(family);
  const search = query.toLowerCase().trim();
  const {filtered,monthlyTotals,filteredTotal} = useMemo(() => {
    const filtered = ledger.families.filter(family => family.name.toLowerCase().includes(search));
    const monthlyTotals = months.map(key => filtered.reduce((sum,family) => sum+(family.savings[key]||0),0));
    const filteredTotal = filtered.reduce((sum,family) => sum+familyTotals.get(family),0);
    return {filtered,monthlyTotals,filteredTotal};
  }, [ledger,months,familyTotals,search]);
  const cents=parseCents(amount);
  const familySavings=ledger.families.find(item=>item.name===family)?.savings;
  const isPaid=month=>(familySavings?.[month] || 0)>0;
  const sortedSelection=selected.filter(month=>!isPaid(month)).sort();
  const monthCount=sortedSelection.length;
  const amountBelowMinimum = cents !== null && cents < monthlyMinimumCents;
  const minimumAmountError = `Enter a total contribution of at least ${currency(monthlyMinimumCents)}.`;
  const allocations=cents && !amountBelowMinimum && monthCount? sortedSelection.map((month,i)=>({month,cents:Math.floor(cents/monthCount)+(i<cents%monthCount?1:0)})):[];
  function changeContributionFamily(name){setFamily(name);setSelected([])}
  const toggle = k => setSelected(old=>old.includes(k)?old.filter(m=>m!==k):[...old,k]);
  function changeYear(e){setYear(Number(e.target.value));setSelected([]);setNotice('')}
  async function deposit(e, paymentType){
    e.preventDefault(); if(busy||loading||!connected)return;
    if(amountBelowMinimum){setContributionError(minimumAmountError);return}
    if(!family || !allocations.length){setContributionError('Select a family, enter a valid total amount, and choose at least one month.');return}
    const isCash = paymentType === 'cash';
    const file = e.currentTarget.elements.namedItem('proof')?.files[0];
    if (!isCash && !file) {setContributionError('Upload proof of payment before saving.');return}
    if (file && (!proofTypes.includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)) {
      setContributionError('Choose a JPG, PNG, or PDF file up to 5 MB.');
      return;
    }
    setBusy(true);setError('');setContributionError('');setNotice('');
    try{
      const proof = isCash ? undefined : await readProof(file);
      const result=await api('deposits',{family,amountCents:cents,months:sortedSelection,paymentType,proof});
      applyResult(result);
      setNotice(isCash
        ? `${currency(cents)} in cash submitted for ${family}. It will be recorded after dashboard approval.`
        : currency(cents)+' saved for '+family+' across '+monthCount+' month'+(monthCount===1?'':'s')+'. Proof of payment attached.');
      contributionDialog.current.close();
      if (isCash && dashboardUsername) await refresh();
    }catch(err){setContributionError(err.message+' If a save may have reached Google Sheets, refresh before retrying.')}finally{setBusy(false)}
  }
  async function approveCash(payment) {
    if (busy || loading || !dashboardUsername) return;
    setBusy(true);setApprovalError('');
    try {
      const result = await api('cash-approvals', {username:dashboardUsername, id:payment.id});
      applyResult(result);
      setPendingCash(result.pendingCash);
      setNotice(`${currency(payment.amountCents)} in cash approved and recorded for ${payment.family}.`);
    } catch (err) {
      setApprovalError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function addFamily(e){
    e.preventDefault();if(busy||loading||!connected)return;
    setBusy(true);setModalError('');
    try{
      const result=await api('families',{name:newName});
      applyResult(result);changeContributionFamily(result.ledger.families.at(-1).name);familyDialog.current.close();setNewName('');setNotice('Family added successfully.');
    }catch(err){setModalError(err.message)}finally{setBusy(false)}
  }
  function exportCsv(){
    const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
    const rows=[['Family Name',...months.map(monthName),'Total'],...ledger.families.map(f=>[f.name,...months.map(k=>((f.savings[k]||0)/100).toFixed(2)),(totalFor(f)/100).toFixed(2)])];
    const csv='\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
    const a=document.createElement('a'); a.href=url;a.download='Travel-Fund-'+year+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <>
    {dashboardUsername ? <div className={'dashboard-shell'+(menuOpen?' navigation-open':'')}>
    <Sidebar active={activeSection} onNavigate={setActiveSection} onBackToLanding={() => {setDashboardUsername('');setPendingCash([])}}/>
    <div className="dashboard-main">
      <main>
        <section className="travel-hero">
          <div className="hero-heading">
            <button type="button" className="menu-button" onClick={() => setMenuOpen(open => !open)}
              aria-label="Toggle dashboard navigation" aria-expanded={menuOpen} aria-controls="dashboard-nav"><Menu size={25} aria-hidden="true"/></button>
            <div className="hero-copy">
              <p className="hero-eyebrow">Casa A Family Travel Fund</p>
              <h1>{isOverview ? 'Travel Fund Overview' : showSavings ? 'Totals' : 'Families'}</h1>
              {isOverview&&<p>Track contributions and build your next adventure together.</p>}
            </div>
          </div>
          {showSavings&&<label className="year-picker"><CalendarDays size={23}/><span>Year</span>
            <select aria-label="Ledger year" value={year} onChange={changeYear} disabled={busy}>
              {years.map(y => <option key={y}>{y}</option>)}
            </select>
          </label>}
        </section>
        <div className="dashboard-content">
          {isOverview&&<div className="summary-grid">
            <Stat icon={Coins} label="Total Savings" value={currency(total)} detail={'Contributions in '+year} tone="savings"/>
            <Stat icon={Users} label="Registered Families" value={ledger.families.length} detail="Families in the ledger" tone="families"/>
            <Stat icon={CalendarDays} label="Months Recorded" value={months.length+' / 12'} detail={'Active month columns in '+year} tone="months"/>
          </div>}

      {error&&<div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2 text-sm text-red-800"><CircleAlert size={18} className="shrink-0"/><span className="flex-1">{error}</span><button onClick={()=>setError('')} aria-label="Dismiss error"><X size={17}/></button></div>}
        {isOverview && <section className="ledger-panel mb-4" aria-labelledby="cash-approvals-heading">
          <div className="ledger-heading">
            <div className="ledger-title"><Banknote size={32} aria-hidden="true"/><h2 id="cash-approvals-heading">Pending Cash Approvals</h2></div>
          </div>
          {approvalError && <p role="alert" className="px-5 py-3 text-sm text-red-700">{approvalError}</p>}
          {pendingCash.length ? <ul className="divide-y divide-slate-100">
            {pendingCash.map(payment => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="font-semibold">{payment.family} · {currency(payment.amountCents)}</p>
                <p className="text-sm text-slate-600">{payment.months.map(key => `${monthName(key)} ${key.slice(0,4)}`).join(', ')}</p>
              </div>
              <button type="button" className="primary-button" disabled={busy || loading || !connected}
                onClick={() => approveCash(payment)}>Approve</button>
            </li>)}
          </ul> : !approvalError && <p className="px-5 py-3 text-sm text-slate-600">{loading ? 'Loading cash approvals…' : 'No cash contributions awaiting approval.'}</p>}
        </section>}
        <section className="ledger-panel" id="ledger" aria-labelledby="ledger-heading">
          <div className="ledger-heading"><div className="ledger-title"><Coins size={40} aria-hidden="true"/><div><h2 id="ledger-heading">{isOverview ? 'Savings Ledger' : showSavings ? 'Family Savings Totals' : 'Registered Families'}</h2>{showSavings&&<p>{year}{isOverview ? ' · Monthly contributions by family' : ''}</p>}</div></div><div className="flex flex-wrap gap-2"><button type="button" className="secondary-button flex items-center gap-2" onClick={openFamily} disabled={loading||!connected} aria-haspopup="dialog"><Plus size={18}/> Add Family</button><button type="button" className="primary-button flex items-center gap-2" onClick={()=>openContribution()} aria-haspopup="dialog"><Banknote size={18}/> Record Contribution</button></div></div>
          <div className="ledger-toolbar">
            <div className="relative min-w-0 flex-1 max-w-md"><Search className="absolute left-3 top-3 text-slate-400" size={17}/><input className="field w-full pl-9" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search family…" aria-label="Search family"/></div>
            <div className="flex gap-2"><button className="secondary-button flex items-center gap-2" onClick={()=>refresh()} disabled={busy||loading} aria-label="Refresh ledger"><RefreshCw size={16} className={loading?'animate-spin':''}/><span className="hidden sm:inline">Refresh</span></button><button className="secondary-button flex items-center gap-2" onClick={exportCsv} disabled={loading||!ledger.families.length} aria-label="Export CSV"><Download size={16}/><span className="hidden sm:inline">Export</span></button></div>
          </div>
          {isOverview&&months.length>0&&<p className="ledger-scroll-hint" id="ledger-scroll-hint">Swipe sideways to see more columns.</p>}
          <div className="ledger-table-wrap" tabIndex={0} role="region" aria-labelledby="ledger-heading"
            aria-describedby={isOverview&&months.length>0 ? 'ledger-scroll-hint' : undefined}>
            <table className="ledger-table">
              <thead><tr ><th className="sticky left-0 z-10  text-left px-5 py-3 font-bold min-w-[180px] border-r border-blue-200/25">Family Name</th>{visibleMonths.map(k=><th className="text-center px-5 py-3 font-bold min-w-[125px]" key={k}>{monthName(k)}</th>)}{showSavings&&<th className="text-center px-5 py-3 min-w-[135px] font-bold">Total Savings</th>}{isOverview&&<th scope="col" className="px-4 py-3">Actions</th>}</tr></thead>
              <tbody>{filtered.map(f=><tr key={f.name} className="group border-b border-slate-100 hover:bg-blue-50"><td className="sticky left-0 z-[1] family-cell px-5 py-4 font-semibold text-slate-800 border-r border-slate-100"><button type="button" onClick={()=>openContribution(f.name)} className="flex items-center gap-2 hover:text-blue-700 text-left"><span className="family-initials">{f.name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()}</span>{f.name}</button></td>{visibleMonths.map(k=><td key={k} className={'text-center px-5 py-4 tabular-nums '+(f.savings[k]?'text-slate-700':'text-slate-400')}>{f.savings[k]?currency(f.savings[k]):'—'}</td>)}{showSavings&&<td className="px-5 py-4 text-center font-bold tabular-nums"><span className={totalFor(f) ? "total-pill total-pill--saved" : "total-pill"}>{currency(totalFor(f))}</span></td>}{isOverview&&<td className="px-4 py-2 text-center"><button type="button" className="row-action" onClick={()=>openContribution(f.name)} aria-label={`Record contribution for ${f.name}`} title="Record contribution" aria-haspopup="dialog"><Banknote size={18}/></button></td>}</tr>)}
              {(!filtered.length)&&<tr><td colSpan={columnCount} className="px-4 py-12 text-center text-slate-500"><Users className="mx-auto mb-3 text-slate-400" size={32}/><p className="font-semibold text-slate-700">{loading?'Loading ledger…':!connected?'Google Sheets unavailable':query?'No matching families':'No families registered yet'}</p><p className="mt-1 text-xs">{connected&&!loading&&!query?'Add a family to begin recording savings.':''}</p></td></tr>}</tbody>
              {showSavings&&!!filtered.length&&<tfoot><tr className="font-bold"><td className="sticky left-0 px-5 py-3.5">Total {search?'(filtered)':''}</td>{visibleMonths.map((k,i)=><td className="text-center px-5 py-3.5 tabular-nums" key={k}>{currency(monthlyTotals[i])}</td>)}<td className="text-center px-5 py-3.5 tabular-nums">{currency(filteredTotal)}</td>{isOverview&&<td></td>}</tr></tfoot>}
            </table>
          </div>
          <div className="ledger-footer"><span>{filtered.length} of {ledger.families.length} families</span>{isOverview&&<span>{months.length?months.length+' month column'+(months.length===1?'':'s'):'Month columns appear after the first contribution.'}</span>}</div>
        </section>
        </div>
      </main>
    </div>
    </div> : <Landing
      onRecord={openContribution} onUnlock={username => {setDashboardUsername(username);refresh(username)}}
      families={ledger.families} loading={loading} connected={connected} loadError={error}
      currency={currency} monthName={monthName}
    />}
    <dialog
      ref={monthlyNoticeDialog}
      className="ledger-dialog monthly-notice"
      aria-labelledby="monthly-notice-title"
      aria-describedby="monthly-notice-intro"
    >
      <form method="dialog" className="monthly-notice-close">
        <button type="submit" aria-label="Close notice" autoFocus><X aria-hidden="true"/></button>
      </form>
      <header className="monthly-notice-header">
        <span className="monthly-notice-luggage" aria-hidden="true">
          <Luggage/><Plane/>
        </span>
        <h2 id="monthly-notice-title">
          <span className="monthly-notice-ribbon">Family Travel Fund</span>
          <span className="monthly-notice-title-word">Notice</span>
        </h2>
      </header>
      <div className="monthly-notice-content">
        <p id="monthly-notice-intro">Please be reminded that each family is required to contribute at least <strong>{currency(monthlyMinimumCents)} per month</strong> to our Family Travel Fund.</p>
        <p>Families may also pay in advance for multiple months for their convenience.</p>
        <dl className="monthly-notice-rates">
          <div>
            <CalendarDays aria-hidden="true"/>
            <dt>Monthly Contribution</dt>
            <dd><strong>{currency(monthlyMinimumCents)}</strong> per family</dd>
          </div>
          <div>
            <Coins aria-hidden="true"/>
            <dt>Annual Contribution</dt>
            <dd><strong>{currency(monthlyMinimumCents * MONTHS.length)}</strong> per family</dd>
          </div>
        </dl>
        <p className="monthly-notice-encouragement">We encourage everyone to contribute regularly to ensure sufficient funds for our upcoming family adventure.</p>
        <p className="monthly-notice-thanks">Thank you for your cooperation and commitment.</p>
        <p className="monthly-notice-ribbon monthly-notice-motto"><Plane aria-hidden="true"/> Together we save, Together we travel!</p>
      </div>
    </dialog>
    <dialog
      ref={successDialog}
      className="ledger-dialog p-6"
      aria-labelledby="success-title"
      aria-describedby="success-message"
      onClose={() => setNotice('')}
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="rounded-full bg-emerald-100 p-2 text-emerald-700">
          <Check size={20} aria-hidden="true"/>
        </span>
        <h2 id="success-title" className="text-lg font-semibold">Success</h2>
      </div>
      <p id="success-message" className="text-sm text-slate-600">{notice}</p>
      <form method="dialog" className="mt-5 flex justify-end">
        <button type="submit" className="primary-button">Done</button>
      </form>
    </dialog>
    <ContributionModal
      dialogRef={contributionDialog} busy={busy} loading={loading} connected={connected}
      families={ledger.families} family={family} setFamily={changeContributionFamily} amount={amount} setAmount={setAmount}
      year={year} selected={sortedSelection} setSelected={setSelected} toggle={toggle} isPaid={isPaid}
      allocations={allocations} cents={cents} monthNames={MONTHS} monthName={monthName} currency={currency}
      amountError={amountBelowMinimum ? minimumAmountError : ''}
      error={contributionError || (!connected ? error : '')} openFamily={openFamily} closeOnBackdrop={closeOnBackdrop}
      onReset={resetContribution} onSubmit={deposit}
    />
    <AddFamilyModal
      dialogRef={familyDialog} newNameInput={newNameInput} newName={newName} setNewName={setNewName}
      busy={busy} error={modalError} closeOnBackdrop={closeOnBackdrop} onSubmit={addFamily}
    />
  </>;
}

