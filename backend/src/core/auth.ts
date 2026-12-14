import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { prisma } from './prisma';

export type ResourceKey =
  | 'clients'
  | 'contacts'
  | 'addresses'
  | 'products'
  | 'quotes'
  | 'invoices'
  | 'companies'
  | 'settings'
  | 'users';

export type ActionKey = 'view' | 'edit' | 'delete' | 'exportCsv';

export type ResourcePermission = Record<ActionKey, boolean>;
export type PermissionsMap = Record<ResourceKey, ResourcePermission>;

export const ALL_RESOURCES: ResourceKey[] = [
  'clients',
  'contacts',
  'addresses',
  'products',
  'quotes',
  'invoices',
  'companies',
  'settings',
  'users',
];

export const ADMIN_PERMISSIONS: PermissionsMap = {
  clients: { view: true, edit: true, delete: true, exportCsv: true },
  contacts: { view: true, edit: true, delete: true, exportCsv: true },
  addresses: { view: true, edit: true, delete: true, exportCsv: true },
  products: { view: true, edit: true, delete: true, exportCsv: true },
  quotes: { view: true, edit: true, delete: true, exportCsv: true },
  invoices: { view: true, edit: true, delete: true, exportCsv: true },
  companies: { view: true, edit: true, delete: true, exportCsv: true },
  settings: { view: true, edit: true, delete: true, exportCsv: true },
  users: { view: true, edit: true, delete: true, exportCsv: true },
};

export const OPERATOR_PERMISSIONS: PermissionsMap = {
  clients: { view: true, edit: true, delete: true, exportCsv: false },
  contacts: { view: true, edit: true, delete: true, exportCsv: false },
  addresses: { view: true, edit: true, delete: true, exportCsv: false },
  products: { view: true, edit: true, delete: true, exportCsv: false },
  quotes: { view: true, edit: true, delete: true, exportCsv: false },
  invoices: { view: true, edit: true, delete: false, exportCsv: false },
  companies: { view: true, edit: true, delete: true, exportCsv: false },
  settings: { view: true, edit: true, delete: true, exportCsv: false },
  users: { view: false, edit: false, delete: false, exportCsv: false },
};

export function normalizePermissions(raw: unknown): PermissionsMap {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const result = {} as PermissionsMap;

  for (const res of ALL_RESOURCES) {
    const r = (input[res] && typeof input[res] === 'object'
      ? input[res]
      : {}) as Record<string, unknown>;
    result[res] = {
      view: Boolean(r.view),
      edit: Boolean(r.edit),
      delete: Boolean(r.delete),
      exportCsv: Boolean(r.exportCsv),
    };
  }
  return result;
}

export async function ensureDefaultRoles() {
  const existingAdmin = await prisma.role.findFirst({
    where: { isSystemAdmin: true },
  });

  if (!existingAdmin) {
    await prisma.role.upsert({
      where: { name: 'Administrador' },
      update: {
        isSystemAdmin: true,
        permissions: ADMIN_PERMISSIONS,
      },
      create: {
        name: 'Administrador',
        description: 'Acceso total, gestión de usuarios, roles, borrado definitivo y auditoría.',
        isSystemAdmin: true,
        isSystemOperator: false,
        permissions: ADMIN_PERMISSIONS,
      },
    });
  }

  const existingOp = await prisma.role.findFirst({
    where: { isSystemOperator: true },
  });

  if (!existingOp) {
    await prisma.role.upsert({
      where: { name: 'Operario' },
      update: {
        isSystemOperator: true,
      },
      create: {
        name: 'Operario',
        description: 'Operativa diaria de clientes, productos, presupuestos y facturas.',
        isSystemAdmin: false,
        isSystemOperator: true,
        permissions: OPERATOR_PERMISSIONS,
      },
    });
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const keyBuffer = Buffer.from(key, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derived);
}

function getTokenSecret(): string {
  return process.env.JWT_SECRET || process.env.DATABASE_URL || 'simplecrm_local_secret_key';
}

export function signAuthToken(payload: { userId: string; email: string }): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14, // 14 días
    })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getTokenSecret())
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

export function verifyAuthToken(token: string): { userId: string; email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expected = crypto
    .createHmac('sha256', getTokenSecret())
    .update(`${header}.${body}`)
    .digest('base64url');

  if (signature !== expected) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!parsed.userId || !parsed.email) return null;
    return { userId: String(parsed.userId), email: String(parsed.email) };
  } catch {
    return null;
  }
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  isAdmin: boolean;
  role: {
    id: string;
    name: string;
    isSystemAdmin: boolean;
    isSystemOperator: boolean;
  };
  permissions: PermissionsMap;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Sesión no iniciada' });
    return;
  }

  const decoded = verifyAuthToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Sesión expirada o no válida' });
    return;
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: decoded.userId },
    include: { role: true },
  });

  if (!dbUser || !dbUser.active) {
    res.status(401).json({ error: 'Usuario inactivo o no encontrado' });
    return;
  }

  const isAdmin = Boolean(dbUser.role.isSystemAdmin);
  req.user = {
    id: dbUser.id,
    email: dbUser.email,
    isAdmin,
    role: {
      id: dbUser.role.id,
      name: dbUser.role.name,
      isSystemAdmin: dbUser.role.isSystemAdmin,
      isSystemOperator: dbUser.role.isSystemOperator,
    },
    permissions: isAdmin
      ? ADMIN_PERMISSIONS
      : normalizePermissions(dbUser.role.permissions),
  };

  next();
}

export function requirePermission(resource: ResourceKey, action: ActionKey) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'No autenticado' });
      return;
    }
    if (req.user.isAdmin || req.user.permissions[resource]?.[action]) {
      next();
      return;
    }
    res.status(403).json({
      code: 'FORBIDDEN',
      error: 'No tienes permisos para realizar esta acción',
    });
  };
}

/**
 * Elimina recursivamente los campos de auditoría (createdByEmail, updatedByEmail, updatedAt)
 * de cualquier respuesta JSON cuando el usuario autenticado NO es Administrador.
 */
export function sanitizeAuditResponse(req: Request, res: Response, next: NextFunction) {
  const originalJson = res.json.bind(res);
  res.json = (body: unknown) => {
    if (req.user?.isAdmin) {
      return originalJson(body);
    }
    return originalJson(stripAuditFields(body));
  };
  next();
}

function stripAuditFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripAuditFields);
  }
  if (value instanceof Date) {
    return value;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'createdByEmail' || k === 'updatedByEmail' || k === 'updatedAt') {
        continue;
      }
      clean[k] = stripAuditFields(v);
    }
    return clean;
  }
  return value;
}
