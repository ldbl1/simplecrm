import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import fs from 'fs';
import { prisma } from '../../core/prisma';
import { ensureDefaultCompany, getCompanyLogoPath } from './companies.service';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos de imagen'));
    }
  },
});

function cleanOptional(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanPrefix(value: unknown): string {
  if (typeof value !== 'string') return '+34';
  const trimmed = value.trim();
  if (!trimmed) return '+34';
  return trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
}

function formatCompany(company: {
  id: string;
  name: string;
  taxId: string | null;
  email: string | null;
  phonePrefix: string;
  phone: string | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  province: string | null;
  country: string;
  legalInfo: string | null;
  quoteSeries: string;
  invoiceSeries: string;
  hasLogo: boolean;
  isDefault: boolean;
  updatedAt: Date;
  _count?: { quotes: number; invoices: number };
}) {
  const version = company.updatedAt.getTime();
  return {
    ...company,
    logoUrl: company.hasLogo ? `/api/companies/${company.id}/logo?v=${version}` : null,
  };
}

// Listar empresas
router.get('/', async (_req, res) => {
  try {
    await ensureDefaultCompany();
    const companies = await prisma.company.findMany({
      include: {
        _count: { select: { quotes: true, invoices: true } },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    res.json(companies.map(formatCompany));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar las empresas' });
  }
});

// Crear empresa
router.post('/', upload.single('logo'), async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre o razón social es obligatorio' });
      return;
    }

    const isDefault = req.body.isDefault === 'true';
    if (isDefault) {
      await prisma.company.updateMany({ data: { isDefault: false } });
    }

    const actorEmail = req.user?.email || null;
    const created = await prisma.company.create({
      data: {
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        name,
        taxId: cleanOptional(req.body.taxId),
        email: cleanOptional(req.body.email),
        phonePrefix: cleanPrefix(req.body.phonePrefix),
        phone: cleanOptional(req.body.phone),
        address: cleanOptional(req.body.address),
        postalCode: cleanOptional(req.body.postalCode),
        city: cleanOptional(req.body.city),
        province: cleanOptional(req.body.province),
        country: cleanOptional(req.body.country) || 'España',
        legalInfo: cleanOptional(req.body.legalInfo),
        quoteSeries: cleanOptional(req.body.quoteSeries) || 'P-2026',
        invoiceSeries: cleanOptional(req.body.invoiceSeries) || 'F-2026',
        isDefault,
        hasLogo: false,
      },
    });

    if (req.file) {
      await sharp(req.file.buffer)
        .resize({ height: 140, withoutEnlargement: true })
        .png()
        .toFile(getCompanyLogoPath(created.id));

      await prisma.company.update({
        where: { id: created.id },
        data: { hasLogo: true },
      });
    }

    await ensureDefaultCompany();

    const refreshed = await prisma.company.findUnique({
      where: { id: created.id },
      include: { _count: { select: { quotes: true, invoices: true } } },
    });

    res.status(201).json(refreshed ? formatCompany(refreshed) : null);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear la empresa' });
  }
});

// Actualizar empresa
router.put('/:id', upload.single('logo'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.company.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Empresa no encontrada' });
      return;
    }

    const name =
      typeof req.body.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : existing.name;

    const isDefault =
      req.body.isDefault === 'true'
        ? true
        : req.body.isDefault === 'false'
          ? false
          : existing.isDefault;

    if (isDefault) {
      await prisma.company.updateMany({
        where: { NOT: { id } },
        data: { isDefault: false },
      });
    }

    let hasLogo = existing.hasLogo;

    if (req.file) {
      await sharp(req.file.buffer)
        .resize({ height: 140, withoutEnlargement: true })
        .png()
        .toFile(getCompanyLogoPath(id));
      hasLogo = true;
    }

    if (req.body.removeLogo === 'true') {
      const p = getCompanyLogoPath(id);
      if (fs.existsSync(p)) fs.unlinkSync(p);
      hasLogo = false;
    }

    const updated = await prisma.company.update({
      where: { id },
      data: {
        updatedByEmail: req.user?.email || null,
        name,
        taxId: req.body.taxId !== undefined ? cleanOptional(req.body.taxId) : existing.taxId,
        email: req.body.email !== undefined ? cleanOptional(req.body.email) : existing.email,
        phonePrefix:
          req.body.phonePrefix !== undefined
            ? cleanPrefix(req.body.phonePrefix)
            : existing.phonePrefix,
        phone: req.body.phone !== undefined ? cleanOptional(req.body.phone) : existing.phone,
        address:
          req.body.address !== undefined ? cleanOptional(req.body.address) : existing.address,
        postalCode:
          req.body.postalCode !== undefined
            ? cleanOptional(req.body.postalCode)
            : existing.postalCode,
        city: req.body.city !== undefined ? cleanOptional(req.body.city) : existing.city,
        province:
          req.body.province !== undefined
            ? cleanOptional(req.body.province)
            : existing.province,
        country:
          req.body.country !== undefined
            ? cleanOptional(req.body.country) || 'España'
            : existing.country,
        legalInfo:
          req.body.legalInfo !== undefined
            ? cleanOptional(req.body.legalInfo)
            : existing.legalInfo,
        quoteSeries:
          req.body.quoteSeries !== undefined
            ? cleanOptional(req.body.quoteSeries) || existing.quoteSeries
            : existing.quoteSeries,
        invoiceSeries:
          req.body.invoiceSeries !== undefined
            ? cleanOptional(req.body.invoiceSeries) || existing.invoiceSeries
            : existing.invoiceSeries,
        isDefault,
        hasLogo,
      },
      include: { _count: { select: { quotes: true, invoices: true } } },
    });

    await ensureDefaultCompany();
    res.json(formatCompany(updated));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar la empresa' });
  }
});

// Servir logo de empresa
router.get('/:id/logo', (req, res) => {
  const id = String(req.params.id);
  const logoPath = getCompanyLogoPath(id);
  if (!fs.existsSync(logoPath)) {
    res.status(404).end();
    return;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(logoPath);
});

// Eliminar empresa (si no tiene presupuestos ni facturas)
router.delete('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.company.findUnique({
      where: { id },
      include: { _count: { select: { quotes: true, invoices: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Empresa no encontrada' });
      return;
    }

    if (existing._count.quotes > 0 || existing._count.invoices > 0) {
      res.status(400).json({
        code: 'COMPANY_IN_USE',
        error: 'No se puede eliminar una empresa con presupuestos o facturas emitidas',
      });
      return;
    }

    const totalCompanies = await prisma.company.count();
    if (totalCompanies <= 1) {
      res.status(400).json({
        code: 'LAST_COMPANY',
        error: 'Debe existir al menos una empresa emisora',
      });
      return;
    }

    const p = getCompanyLogoPath(id);
    if (fs.existsSync(p)) fs.unlinkSync(p);

    await prisma.company.delete({ where: { id } });
    await ensureDefaultCompany();
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar la empresa' });
  }
});

export default router;
