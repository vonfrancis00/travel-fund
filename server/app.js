import express from 'express';

const app = express();
app.disable('x-powered-by');
// A 5 MB file expands to about 6.67 MB in base64, plus JSON metadata.
app.use('/api/deposits', express.json({limit:'7mb'}));
app.use(express.json({limit:'16kb'}));
async function execute(action, data) {
  if (action === 'deposit' && data.paymentType !== undefined && !['cash', 'gotyme'].includes(data.paymentType)) {
    throw new Error('Select Cash or GoTyme.');
  }
  if (action === 'deposit' && data.paymentType !== 'cash' && !data.proof?.base64) {
    throw new Error('Upload proof of payment before saving.');
  }
  if (action === 'deposit' && Number.isSafeInteger(data.amountCents) && data.amountCents < 50000) {
    throw new Error('Enter a total contribution of at least ₱500.00.');
  }
  const url = process.env.GOOGLE_SCRIPT_URL?.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || '')) {
    throw new Error('Set GOOGLE_SCRIPT_URL to the Apps Script web app URL ending in /exec.');
  }
  const scriptAction = action === 'deposit'
    ? (data.paymentType === 'cash' ? 'submitCash' : 'depositWithProof')
    : action;
  const signal = AbortSignal.timeout(action === 'list' ? 20000 : 45000);
  let response, result;
  try {
    response = await fetch(url, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:scriptAction,data}), redirect:'follow', signal
    });
    if (response.ok) result = await response.json();
  } catch (error) {
    if (signal.aborted) throw new Error('Google Sheets took too long to respond. Please try again.');
    if (error instanceof SyntaxError) {
      throw new Error('Google returned an invalid response. Check web app deployment permissions and /exec URL.');
    }
    throw new Error('Unable to reach Google Sheets. Check the server’s internet connection and try again.');
  }
  if (!response.ok) throw new Error('Google Sheets request failed ('+response.status+').');
  if (!result?.ok) throw new Error(result?.error || 'Google Sheets rejected the request.');
  return result;
}
function handler(action) {
  return async (req,res) => {
    try {
      const result = await execute(action, req.body || {});
      res.json(result);
    } catch (error) {
      res.status(400).json({ok:false,error:error.message || 'Unable to access ledger.'});
    }
  };
}
app.get('/api/ledger', handler('list'));
app.post('/api/families', handler('addFamily'));
app.post('/api/deposits', handler('deposit'));
function requireDashboard(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const expected = process.env.DASHBOARD_USERNAME?.trim();
  if (!expected) return res.status(503).json({ok:false,error:'Set DASHBOARD_USERNAME on the server to enable dashboard access.'});
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  if (username !== expected) return res.status(403).json({ok:false,error:'Username did not match.'});
  next();
}
app.post('/api/dashboard-access', requireDashboard, (_, res) => res.json({ok:true}));
app.post('/api/cash-approvals', requireDashboard, async (req, res) => {
  try {
    const {id} = req.body;
    const username = process.env.DASHBOARD_USERNAME.trim();
    const action = id === undefined ? 'listCash' : 'approveCash';
    res.json(await execute(action, {id, username}));
  } catch (error) {
    res.status(400).json({ok:false,error:error.message || 'Unable to access cash approvals.'});
  }
});
app.use('/api', (_,res) => res.status(404).json({ok:false,error:'Unknown endpoint.'}));
app.use((error,req,res,next) => res.status(400).json({ok:false,error:'Invalid request.'}));

export default app;
