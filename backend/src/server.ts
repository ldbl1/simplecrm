import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { ensureStorageDirs, BRANDING_DIR } from './core/paths';
import {
  ensureDefaultRoles,
  requireAuth,
  requirePermission,
  sanitizeAuditResponse,
} from './core/auth';
import { ensureDefaultContactTypes } from './modules/contact-types/contact-types.service';
import { ensureDefaultAddressTypes } from './modules/address-types/address-types.service';
import { ensureDefaultCompany } from './modules/companies/companies.service';
import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import rolesRoutes from './modules/roles/roles.routes';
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

// Endpoints públicos para login, branding y carga directa de <img> sin cabecera Bearer
app.use('/api/auth', authRoutes);

app.use('/api/settings', (req, res, next) => {
  if (req.method === 'GET' && (req.path === '/' || req.path === '/logo')) {
    return settingsRoutes(req, res, next);
  }
  next();
});

app.use('/api/companies', (req, res, next) => {
  if (req.method === 'GET' && /^\/[^/]+\/logo$/.test(req.path)) {
    return companiesRoutes(req, res, next);
  }
  next();
});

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

// Middleware global de autenticación y ocultación de auditoría para no-administradores
app.use('/api', requireAuth, sanitizeAuditResponse);

// Rutas protegidas por permisos de rol
app.use('/api/users', usersRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/settings', requirePermission('settings', 'edit'), settingsRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/contact-types', contactTypesRoutes);
app.use('/api/address-types', addressTypesRoutes);
app.use('/api/quotes', quotesRoutes);
app.use('/api/invoices', invoicesRoutes);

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
  ensureDefaultRoles(),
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
