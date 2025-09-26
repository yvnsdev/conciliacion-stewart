import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import accountsRoutes from './routes/accounts.routes.js';
import uploadsRoutes from './routes/uploads.routes.js';
import conciliationRoutes from './routes/conciliation.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import { sbAdmin } from './supabase.js';

const app = express();

app.use(cors({
  origin: 'http://127.0.0.1:5500',  // o una lista si necesitas varias
  methods: ['GET','HEAD','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','Range'],
  exposedHeaders: ['Content-Length','Content-Range'],
  credentials: false // pon true solo si usas cookies/Authorization entre orígenes
}));

app.use(express.json({ limit: '10mb' }));
app.locals.sb = sbAdmin;

app.get('/health', (_, res) => res.json({ ok: true }));

app.use('/accounts', accountsRoutes);
app.use('/uploads', uploadsRoutes);
app.use('/conciliation', conciliationRoutes);
app.use('/reports', reportsRoutes);

const port = process.env.PORT || 8080;
app.listen(port, () => console.log(`API listening on :${port}`));
