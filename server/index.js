import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const app = express();
app.disable('x-powered-by');
app.use(express.json({limit:'16kb'}));
async function execute(action, data) {
  const url = process.env.GOOGLE_SCRIPT_URL?.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || '')) {
    throw new Error('Set GOOGLE_SCRIPT_URL in .env to the Apps Script web app URL ending in /exec.');
  }
  const signal = AbortSignal.timeout(action === 'list' ? 20000 : 45000);
  let response, result;
  try {
    response = await fetch(url, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,data}), redirect:'follow', signal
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
app.use('/api', (_,res) => res.status(404).json({ok:false,error:'Unknown endpoint.'}));
app.use(express.static(path.join(root,'dist')));
app.get('/', (_,res) => res.sendFile(path.join(root,'dist','index.html')));
app.use((error,req,res,next) => res.status(400).json({ok:false,error:'Invalid request.'}));
app.listen(3000,'127.0.0.1',()=>console.log('Travel Fund API: http://127.0.0.1:3000 [Google Sheets]'));
