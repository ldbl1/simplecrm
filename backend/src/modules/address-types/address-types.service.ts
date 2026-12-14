import { prisma } from '../../core/prisma';
import { computeBalancedWeights } from '../../core/ordering';

const PROTECTED_ADDRESS_TYPES = [
  { name: 'Facturación', weight: 0, isProtected: true, isDefault: true },
  { name: 'Entrega', weight: 1000, isProtected: true, isDefault: false },
];

export async function rebalanceAddressTypes() {
  const all = await prisma.addressType.findMany({
    orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
  });
  const weights = computeBalancedWeights(all.length);
  await prisma.$transaction(
    all.map((item, idx) =>
      prisma.addressType.update({
        where: { id: item.id },
        data: { weight: weights[idx] },
      })
    )
  );
}

export async function ensureDefaultAddressTypes() {
  for (const item of PROTECTED_ADDRESS_TYPES) {
    const existing = await prisma.addressType.findUnique({
      where: { name: item.name },
    });
    if (!existing) {
      await prisma.addressType.create({ data: item });
    } else if (!existing.isProtected) {
      await prisma.addressType.update({
        where: { id: existing.id },
        data: { isProtected: true, isDefault: item.isDefault },
      });
    }
  }

  // Migrar direcciones legadas de Client.address a ClientAddress (Facturación) sin perder datos
  const billingType = await prisma.addressType.findFirst({
    where: { isDefault: true },
    orderBy: { weight: 'asc' },
  });

  if (billingType) {
    const clientsWithLegacyAddress = await prisma.client.findMany({
      where: {
        address: { not: null },
        addresses: { none: {} },
      },
    });

    for (const c of clientsWithLegacyAddress) {
      const legacy = c.address?.trim();
      if (legacy) {
        await prisma.clientAddress.create({
          data: {
            clientId: c.id,
            addressTypeId: billingType.id,
            street: legacy,
            country: 'España',
            weight: 0,
          },
        });
      }
    }
  }
}

export async function getDefaultBillingAddressType() {
  await ensureDefaultAddressTypes();
  const billing = await prisma.addressType.findFirst({
    where: { isDefault: true },
    orderBy: { weight: 'asc' },
  });
  if (!billing) {
    throw new Error('No se encontró el tipo de dirección de facturación');
  }
  return billing;
}
