import path from 'path';
import fs from 'fs';
import { prisma } from '../../core/prisma';
import { BRANDING_DIR } from '../../core/paths';

export function getCompanyLogoPath(companyId: string): string {
  return path.join(BRANDING_DIR, `company-${companyId}.png`);
}

export async function ensureDefaultCompany() {
  const count = await prisma.company.count();
  if (count === 0) {
    const settings = await prisma.appSettings.findUnique({ where: { id: 1 } });
    const initialName = settings?.appName?.trim() || 'Mi Empresa S.L.';

    const created = await prisma.company.create({
      data: {
        name: initialName,
        country: 'España',
        quoteSeries: 'P-2026',
        invoiceSeries: 'F-2026',
        isDefault: true,
        hasLogo: false,
      },
    });

    const appLogoPath = path.join(BRANDING_DIR, 'logo.png');
    if (settings?.hasLogo && fs.existsSync(appLogoPath)) {
      fs.copyFileSync(appLogoPath, getCompanyLogoPath(created.id));
      await prisma.company.update({
        where: { id: created.id },
        data: { hasLogo: true },
      });
    }
    return;
  }

  const hasDefault = await prisma.company.findFirst({
    where: { isDefault: true },
  });
  if (!hasDefault) {
    const first = await prisma.company.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (first) {
      await prisma.company.update({
        where: { id: first.id },
        data: { isDefault: true },
      });
    }
  }
}
