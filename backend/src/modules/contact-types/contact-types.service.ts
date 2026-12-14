import { prisma } from '../../core/prisma';
import { computeBalancedWeights } from '../../core/ordering';

const DEFAULT_TYPES = [
  { name: 'Por defecto', weight: 0, isDefault: true },
  { name: 'Principal', weight: 250, isDefault: false },
  { name: 'Facturación', weight: 500, isDefault: false },
  { name: 'Contabilidad', weight: 750, isDefault: false },
  { name: 'Oficial', weight: 1000, isDefault: false },
];

export async function rebalanceContactTypes() {
  const all = await prisma.contactType.findMany({
    orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
  });
  const weights = computeBalancedWeights(all.length);
  await prisma.$transaction(
    all.map((item, idx) =>
      prisma.contactType.update({
        where: { id: item.id },
        data: { weight: weights[idx] },
      })
    )
  );
}

export async function ensureDefaultContactTypes() {
  const count = await prisma.contactType.count();
  if (count === 0) {
    for (const item of DEFAULT_TYPES) {
      await prisma.contactType.create({ data: item });
    }
    return;
  }

  const hasBilling = await prisma.contactType.findUnique({
    where: { name: 'Facturación' },
  });
  if (!hasBilling) {
    await prisma.contactType.create({
      data: { name: 'Facturación', weight: 500, isDefault: false },
    });
    await rebalanceContactTypes();
  }

  const hasDefault = await prisma.contactType.findFirst({
    where: { isDefault: true },
  });

  if (!hasDefault) {
    const existingByName = await prisma.contactType.findUnique({
      where: { name: 'Por defecto' },
    });
    if (existingByName) {
      await prisma.contactType.update({
        where: { id: existingByName.id },
        data: { isDefault: true },
      });
    } else {
      await prisma.contactType.create({
        data: { name: 'Por defecto', weight: 0, isDefault: true },
      });
    }
    await rebalanceContactTypes();
  }
}

export async function getDefaultContactType() {
  await ensureDefaultContactTypes();
  const def = await prisma.contactType.findFirst({
    where: { isDefault: true },
    orderBy: { weight: 'asc' },
  });
  if (!def) {
    throw new Error('No se encontró el tipo de contacto por defecto');
  }
  return def;
}
