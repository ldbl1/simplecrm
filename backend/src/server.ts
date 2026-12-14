import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { ensureStorageDirs, BRANDING_DIR } from './core/paths';
import { ensureDefaultContactTypes } from './modules/contact-types/contact-types.service';
import { ensureDefaultAddressTypes } from './modules/address-types/address-types.service';
import { ensureDefaultCompany } from './modules/companies/companies.service';
import settingsRoutes from './modules/settings/settings.routes';
import companiesRoutes from './modules/companies/companies.routes';
import productsRoutes from './modules/products/products.routes';
import clientsRoutes from './modules/clients/clients.routes';
import contactTypesRoutes from './modules/contact-types/contact-types.routes';
import addressTypesRoutes from './modules/address-types/address-types.routes';
import quotesRoutes from './modules/quotes/quotes.routes';
import invoicesRoutes from './modules/invoices/invoices.routes';

dotenv.config();
ensureStorageDirs();

const app = express();
const PORT = Number(process.env.PORT) || 3005;

app.use(cors());
app.use(express.json());

// Rutas de API
app.use('/api/settings', settingsRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/contact-types', contactTypesRoutes);
app.use('/api/address-types', addressTypesRoutes);
app.use('/api/quotes', quotesRoutes);
app.use('/api/invoices', invoicesRoutes);

// Favicon dinámico
app.get('/favicon.ico', (_req, res) => {
  const customFavicon = path.join(BRANDING_DIR, 'favicon.png');
  if (fs.existsSync(customFavicon)) {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(customFavicon);
    return;
  }

  const defaultSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="8" fill="#3b82f6"/>
    <text x="16" y="22" font-family="sans-serif" font-size="18" font-weight="bold" fill="#ffffff" text-anchor="middle">S</text>
  </svg>`;
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(defaultSvg);
});

// Servir Frontend compilado en producción
const publicDir = path.resolve(process.cwd(), 'public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

Promise.all([
  ensureDefaultContactTypes(),
  ensureDefaultAddressTypes(),
  ensureDefaultCompany(),
])
  .catch((err) => console.error('Error inicializando catálogos:', err))
  .finally(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`simplecrm corriendo en http://localhost:${PORT}`);
    });
  });
