import { prisma } from './prisma';

export interface RawLineInput {
  description?: unknown;
  quantity?: unknown;
  unitPrice?: unknown;
  taxRate?: unknown;
  productId?: unknown;
}

export interface ComputedLine {
  position: number;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  productId: string | null;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeDocumentLines(rawLines: unknown): {
  lines: ComputedLine[];
  subtotal: number;
  taxAmount: number;
  total: number;
} {
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    throw new Error('Debe añadir al menos una línea de producto');
  }

  const lines: ComputedLine[] = [];
  let docSubtotal = 0;
  let docTaxAmount = 0;
  let docTotal = 0;

  rawLines.forEach((raw: RawLineInput, idx: number) => {
    const description =
      typeof raw.description === 'string' ? raw.description.trim() : '';
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unitPrice);
    const taxRate =
      raw.taxRate !== undefined && raw.taxRate !== null && raw.taxRate !== ''
        ? Number(raw.taxRate)
        : 21;

    if (!description) {
      throw new Error(`La línea ${idx + 1} requiere una descripción del producto`);
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`La cantidad de la línea ${idx + 1} debe ser mayor que 0`);
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new Error(`El precio unitario de la línea ${idx + 1} no es válido`);
    }
    if (!Number.isFinite(taxRate) || taxRate < 0) {
      throw new Error(`El impuesto de la línea ${idx + 1} no es válido`);
    }

    const subtotal = round2(quantity * unitPrice);
    const taxAmount = round2(subtotal * (taxRate / 100));
    const total = round2(subtotal + taxAmount);

    docSubtotal = round2(docSubtotal + subtotal);
    docTaxAmount = round2(docTaxAmount + taxAmount);
    docTotal = round2(docTotal + total);

    lines.push({
      position: idx,
      description,
      quantity: round2(quantity),
      unitPrice: round2(unitPrice),
      taxRate: round2(taxRate),
      subtotal,
      taxAmount,
      total,
      productId:
        typeof raw.productId === 'string' && raw.productId.trim()
          ? raw.productId.trim()
          : null,
    });
  });

  return {
    lines,
    subtotal: docSubtotal,
    taxAmount: docTaxAmount,
    total: docTotal,
  };
}

export async function rememberProductsFromLines(lines: ComputedLine[]) {
  for (const line of lines) {
    await prisma.product.upsert({
      where: { name: line.description },
      update: {},
      create: {
        name: line.description,
        unitPrice: line.unitPrice,
        taxRate: line.taxRate,
      },
    });
  }
}

export function formatAddressSnapshot(addr: {
  street: string;
  postalCode?: string | null;
  city?: string | null;
  province?: string | null;
  country?: string | null;
}): string {
  const locality = [addr.postalCode, addr.city].filter(Boolean).join(' ');
  return [addr.street, locality, addr.province, addr.country]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(', ');
}

export async function resolveClientBillingAddress(
  clientId: string,
  requestedAddressId?: unknown
): Promise<{ addressId: string | null; snapshot: string }> {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      addresses: {
        include: { addressType: true },
        orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });

  if (!client) {
    throw new Error('Cliente no encontrado');
  }

  const billingAddresses = client.addresses.filter(
    (a) =>
      a.addressType.isDefault ||
      a.addressType.name.toLowerCase().includes('factur') ||
      a.addressType.name.toLowerCase().includes('billing')
  );

  const reqId =
    typeof requestedAddressId === 'string' && requestedAddressId.trim()
      ? requestedAddressId.trim()
      : null;

  if (reqId) {
    const chosen = client.addresses.find((a) => a.id === reqId);
    if (!chosen) {
      throw new Error('La dirección seleccionada no pertenece a este cliente');
    }
    return {
      addressId: chosen.id,
      snapshot: formatAddressSnapshot(chosen),
    };
  }

  if (billingAddresses.length > 1) {
    throw new Error(
      'Este cliente tiene varias direcciones de facturación; debes seleccionar una.'
    );
  }

  if (billingAddresses.length === 1) {
    return {
      addressId: billingAddresses[0].id,
      snapshot: formatAddressSnapshot(billingAddresses[0]),
    };
  }

  if (client.addresses.length === 1) {
    return {
      addressId: client.addresses[0].id,
      snapshot: formatAddressSnapshot(client.addresses[0]),
    };
  }

  if (client.addresses.length > 1) {
    throw new Error('Debes seleccionar una dirección para este cliente.');
  }

  if (client.address && client.address.trim()) {
    return { addressId: null, snapshot: client.address.trim() };
  }

  throw new Error(
    'El cliente no tiene ninguna dirección de facturación. Añade una antes de continuar.'
  );
}
