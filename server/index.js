import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import app from './app.js';
import express from 'express';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
app.use(express.static(dist));
app.get('/', (_, res) => res.sendFile(path.join(dist, 'index.html')));
app.listen(3000, '127.0.0.1', () => console.log('Travel Fund API: http://127.0.0.1:3000 [Google Sheets]'));
