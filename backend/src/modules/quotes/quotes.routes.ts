import { Router } from 'express';
import { prisma } from '../../core/prisma';
import { requirePermission } from '../../core/auth';
import {
  computeDocumentLines,
  formatAddressSnapshot,
  rememberProductsFromLines,
  resolveClientBillingAddress,
} from '../../core/billing';

const router = Router();

function formatCompanyWithLogo<T extends { id: string; hasLogo: boolean; updatedAt: Date }>(
  company: T
) {
  return {
    ...company,
    logoUrl: company.hasLogo
      ? `/api/companies/${company.id}/logo?v=${company.updatedAt.getTime()}`
      : null,
  };
}

function isQuoteExpired(validUntil: Date): boolean {
  const endOfValidDay = new Date(validUntil);
  endOfValidDay.setHours(23, 59, 59, 999);
  return new Date() > endOfValidDay;
}

function buildCompanySnapshot(company: {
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
}) {
  const phone = company.phone?.trim()
    ? `${company.phonePrefix || '+34'} ${company.phone.trim()}`
    : null;
  const fullAddress = formatAddressSnapshot({
    street: company.address || '',
    postalCode: company.postalCode,
    city: company.city,
    province: company.province,
    country: company.country,
  });

  return {
    companyNameSnapshot: company.name,
    companyTaxIdSnapshot: company.taxId,
    companyEmailSnapshot: company.email,
    companyPhoneSnapshot: phone,
    companyAddressSnapshot: fullAddress || null,
    companyLegalInfoSnapshot: company.legalInfo,
  };
}

function buildClientSnapshot(client: {
  name: string;
  taxId: string | null;
  email: string | null;
  phonePrefix: string;
  phone: string | null;
}) {
  const phone = client.phone?.trim()
    ? `${client.phonePrefix || '+34'} ${client.phone.trim()}`
    : null;

  return {
    clientNameSnapshot: client.name,
    clientTaxIdSnapshot: client.taxId,
    clientEmailSnapshot: client.email,
    clientPhoneSnapshot: phone,
  };
}

const quoteInclude = {
  company: true,
  client: true,
  lines: { orderBy: { position: 'asc' as const } },
  invoice: { select: { id: true, series: true, number: true, status: true } },
};

router.get('/', requirePermission('quotes', 'view'), async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const quotes = await prisma.quote.findMany({
      where: search
        ? {
            OR: [
              { series: { contains: search, mode: 'insensitive' } },
              { clientNameSnapshot: { contains: search, mode: 'insensitive' } },
              { companyNameSnapshot: { contains: search, mode: 'insensitive' } },
              { client: { name: { contains: search, mode: 'insensitive' } } },
              { company: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: quoteInclude,
      orderBy: [{ issueDate: 'desc' }, { number: 'desc' }],
    });

    res.json(
      quotes.map((q) => ({
        ...q,
        company: formatCompanyWithLogo(q.company),
        isExpired: isQuoteExpired(q.validUntil),
      }))
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar presupuestos' });
  }
});

router.get('/:id', requirePermission('quotes', 'view'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const quote = await prisma.quote.findUnique({
      where: { id },
      include: quoteInclude,
    });

    if (!quote) {
      res.status(404).json({ error: 'Presupuesto no encontrado' });
      return;
    }

    res.json({
      ...quote,
      company: formatCompanyWithLogo(quote.company),
      isExpired: isQuoteExpired(quote.validUntil),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el presupuesto' });
  }
});

router.post('/', requirePermission('quotes', 'edit'), async (req, res) => {
  try {
    const companyId =
      typeof req.body.companyId === 'string' ? req.body.companyId.trim() : '';
    const clientId =
      typeof req.body.clientId === 'string' ? req.body.clientId.trim() : '';

    if (!companyId || !clientId) {
      res.status(400).json({ error: 'Debes seleccionar empresa emisora y cliente' });
      return;
    }

    const [company, client] = await Promise.all([
      prisma.company.findUnique({ where: { id: companyId } }),
      prisma.client.findUnique({ where: { id: clientId } }),
    ]);

    if (!company) {
      res.status(400).json({ error: 'Empresa emisora no válida' });
      return;
    }
    if (!client) {
      res.status(400).json({ error: 'Cliente no válido' });
      return;
    }

    if (!req.body.validUntil) {
      res.status(400).json({ error: 'La fecha de vencimiento es obligatoria' });
      return;
    }

    const validUntil = new Date(req.body.validUntil);
    if (Number.isNaN(validUntil.getTime())) {
      res.status(400).json({ error: 'Fecha de vencimiento no válida' });
      return;
    }

    const issueDate = req.body.issueDate ? new Date(req.body.issueDate) : new Date();

    const { addressId, snapshot } = await resolveClientBillingAddress(
      clientId,
      req.body.billingAddressId
    );
    const computed = computeDocumentLines(req.body.lines);
    await rememberProductsFromLines(computed.lines);

    const series =
      typeof req.body.series === 'string' && req.body.series.trim()
        ? req.body.series.trim()
        : company.quoteSeries;

    const lastQuote = await prisma.quote.findFirst({
      where: { companyId, series },
      orderBy: { number: 'desc' },
    });
    const nextNumber = (lastQuote?.number ?? 0) + 1;
    const actorEmail = req.user?.email || null;

    const created = await prisma.quote.create({
      data: {
        series,
        number: nextNumber,
        companyId,
        ...buildCompanySnapshot(company),
        clientId,
        ...buildClientSnapshot(client),
        billingAddressId: addressId,
        billingAddressSnapshot: snapshot,
        issueDate,
        validUntil,
        status: 'SENT',
        subtotal: computed.subtotal,
        taxAmount: computed.taxAmount,
        total: computed.total,
        notes:
          typeof req.body.notes === 'string' && req.body.notes.trim()
            ? req.body.notes.trim()
            : null,
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        lines: {
          create: computed.lines,
        },
      },
      include: quoteInclude,
    });

    res.status(201).json({
      ...created,
      company: formatCompanyWithLogo(created.company),
      isExpired: isQuoteExpired(created.validUntil),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Error al crear el presupuesto';
    res.status(400).json({ error: msg });
  }
});

router.put('/:id', requirePermission('quotes', 'edit'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.quote.findUnique({
      where: { id },
      include: { invoice: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Presupuesto no encontrado' });
      return;
    }

    if (existing.invoice) {
      res.status(400).json({
        error: 'Este presupuesto ya tiene una factura asociada y no puede modificarse',
      });
      return;
    }

    const companyId =
      typeof req.body.companyId === 'string' && req.body.companyId.trim()
        ? req.body.companyId.trim()
        : existing.companyId;
    const clientId =
      typeof req.body.clientId === 'string' && req.body.clientId.trim()
        ? req.body.clientId.trim()
        : existing.clientId;

    if (!clientId) {
      res.status(400).json({ error: 'Debes seleccionar un cliente activo para guardar el presupuesto' });
      return;
    }

    const validUntil = req.body.validUntil
      ? new Date(req.body.validUntil)
      : existing.validUntil;
    const issueDate = req.body.issueDate
      ? new Date(req.body.issueDate)
      : existing.issueDate;

    const { addressId, snapshot } = await resolveClientBillingAddress(
      clientId,
      req.body.billingAddressId ?? existing.billingAddressId
    );
    const computed = computeDocumentLines(req.body.lines);
    await rememberProductsFromLines(computed.lines);

    // Si cambió de cliente o de empresa, actualizamos su snapshot; si es el mismo cliente, conservamos el original
    let clientSnapshotUpdate = {};
    if (clientId !== existing.clientId || !existing.clientNameSnapshot) {
      const cli = await prisma.client.findUnique({ where: { id: clientId } });
      if (cli) clientSnapshotUpdate = buildClientSnapshot(cli);
    }

    let companySnapshotUpdate = {};
    if (companyId !== existing.companyId || !existing.companyNameSnapshot) {
      const comp = await prisma.company.findUnique({ where: { id: companyId } });
      if (comp) companySnapshotUpdate = buildCompanySnapshot(comp);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.quoteLine.deleteMany({ where: { quoteId: id } });
      return tx.quote.update({
        where: { id },
        data: {
          companyId,
          ...companySnapshotUpdate,
          clientId,
          ...clientSnapshotUpdate,
          billingAddressId: addressId,
          billingAddressSnapshot: snapshot,
          issueDate,
          validUntil,
          subtotal: computed.subtotal,
          taxAmount: computed.taxAmount,
          total: computed.total,
          notes:
            req.body.notes !== undefined
              ? typeof req.body.notes === 'string' && req.body.notes.trim()
                ? req.body.notes.trim()
                : null
              : existing.notes,
          updatedByEmail: req.user?.email || null,
          lines: {
            create: computed.lines,
          },
        },
        include: quoteInclude,
      });
    });

    res.json({
      ...updated,
      company: formatCompanyWithLogo(updated.company),
      isExpired: isQuoteExpired(updated.validUntil),
    });
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Error al actualizar el presupuesto';
    res.status(400).json({ error: msg });
  }
});

// Duplicar presupuesto conservando sus snapshots
router.post('/:id/duplicate', requirePermission('quotes', 'edit'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const source = await prisma.quote.findUnique({
      where: { id },
      include: {
        company: true,
        lines: { orderBy: { position: 'asc' } },
      },
    });

    if (!source) {
      res.status(404).json({ error: 'Presupuesto no encontrado' });
      return;
    }

    const series = source.company.quoteSeries || source.series;
    const lastQuote = await prisma.quote.findFirst({
      where: { companyId: source.companyId, series },
      orderBy: { number: 'desc' },
    });
    const nextNumber = (lastQuote?.number ?? 0) + 1;

    const now = new Date();
    const validUntil = new Date();
    validUntil.setDate(now.getDate() + 15);
    const actorEmail = req.user?.email || null;

    const duplicated = await prisma.quote.create({
      data: {
        series,
        number: nextNumber,
        companyId: source.companyId,
        companyNameSnapshot: source.companyNameSnapshot || source.company.name,
        companyTaxIdSnapshot: source.companyTaxIdSnapshot,
        companyEmailSnapshot: source.companyEmailSnapshot,
        companyPhoneSnapshot: source.companyPhoneSnapshot,
        companyAddressSnapshot: source.companyAddressSnapshot,
        companyLegalInfoSnapshot: source.companyLegalInfoSnapshot,
        clientId: source.clientId,
        clientNameSnapshot: source.clientNameSnapshot,
        clientTaxIdSnapshot: source.clientTaxIdSnapshot,
        clientEmailSnapshot: source.clientEmailSnapshot,
        clientPhoneSnapshot: source.clientPhoneSnapshot,
        billingAddressId: source.billingAddressId,
        billingAddressSnapshot: source.billingAddressSnapshot,
        issueDate: now,
        validUntil,
        status: 'SENT',
        subtotal: source.subtotal,
        taxAmount: source.taxAmount,
        total: source.total,
        notes: source.notes,
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        lines: {
          create: source.lines.map((l) => ({
            position: l.position,
            description: l.description,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            taxRate: l.taxRate,
            subtotal: l.subtotal,
            taxAmount: l.taxAmount,
            total: l.total,
            productId: l.productId,
          })),
        },
      },
      include: quoteInclude,
    });

    res.status(201).json({
      ...duplicated,
      company: formatCompanyWithLogo(duplicated.company),
      isExpired: isQuoteExpired(duplicated.validUntil),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al duplicar el presupuesto' });
  }
});

// Convertir presupuesto vigente en factura heredando los datos exactos del presupuesto sin modificar
router.post('/:id/convert', requirePermission('invoices', 'edit'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const quote = await prisma.quote.findUnique({
      where: { id },
      include: {
        company: true,
        client: true,
        lines: { orderBy: { position: 'asc' } },
        invoice: true,
      },
    });

    if (!quote) {
      res.status(404).json({ error: 'Presupuesto no encontrado' });
      return;
    }

    if (quote.invoice) {
      res.status(400).json({
        error: 'Este presupuesto ya fue convertido en factura',
        invoiceId: quote.invoice.id,
      });
      return;
    }

    if (isQuoteExpired(quote.validUntil)) {
      res.status(400).json({
        code: 'QUOTE_EXPIRED',
        error:
          'El presupuesto está fuera de su fecha de vencimiento y no puede facturarse',
      });
      return;
    }

    const actorEmail = req.user?.email || null;
    const fallbackClientSnap = quote.client ? buildClientSnapshot(quote.client) : null;
    const fallbackCompanySnap = buildCompanySnapshot(quote.company);

    const invoice = await prisma.$transaction(async (tx) => {
      const series = quote.company.invoiceSeries || 'F-2026';
      const lastInvoice = await tx.invoice.findFirst({
        where: { companyId: quote.companyId, series },
        orderBy: { number: 'desc' },
      });
      const nextNumber = (lastInvoice?.number ?? 0) + 1;

      const createdInvoice = await tx.invoice.create({
        data: {
          series,
          number: nextNumber,
          companyId: quote.companyId,
          companyNameSnapshot:
            quote.companyNameSnapshot || fallbackCompanySnap.companyNameSnapshot,
          companyTaxIdSnapshot:
            quote.companyTaxIdSnapshot ?? fallbackCompanySnap.companyTaxIdSnapshot,
          companyEmailSnapshot:
            quote.companyEmailSnapshot ?? fallbackCompanySnap.companyEmailSnapshot,
          companyPhoneSnapshot:
            quote.companyPhoneSnapshot ?? fallbackCompanySnap.companyPhoneSnapshot,
          companyAddressSnapshot:
            quote.companyAddressSnapshot ?? fallbackCompanySnap.companyAddressSnapshot,
          companyLegalInfoSnapshot:
            quote.companyLegalInfoSnapshot ??
            fallbackCompanySnap.companyLegalInfoSnapshot,
          clientId: quote.clientId,
          clientNameSnapshot:
            quote.clientNameSnapshot ||
            fallbackClientSnap?.clientNameSnapshot ||
            'Cliente eliminado (RGPD)',
          clientTaxIdSnapshot:
            quote.clientTaxIdSnapshot ?? fallbackClientSnap?.clientTaxIdSnapshot ?? null,
          clientEmailSnapshot:
            quote.clientEmailSnapshot ?? fallbackClientSnap?.clientEmailSnapshot ?? null,
          clientPhoneSnapshot:
            quote.clientPhoneSnapshot ?? fallbackClientSnap?.clientPhoneSnapshot ?? null,
          billingAddressId: quote.billingAddressId,
          billingAddressSnapshot: quote.billingAddressSnapshot,
          quoteId: quote.id,
          issueDate: new Date(),
          status: 'ISSUED',
          subtotal: quote.subtotal,
          taxAmount: quote.taxAmount,
          total: quote.total,
          notes: quote.notes,
          createdByEmail: actorEmail,
          updatedByEmail: actorEmail,
          lines: {
            create: quote.lines.map((l) => ({
              position: l.position,
              description: l.description,
              quantity: l.quantity,
              unitPrice: l.unitPrice,
              taxRate: l.taxRate,
              subtotal: l.subtotal,
              taxAmount: l.taxAmount,
              total: l.total,
              productId: l.productId,
            })),
          },
        },
        include: {
          company: true,
          client: true,
          lines: { orderBy: { position: 'asc' } },
          quote: { select: { id: true, series: true, number: true } },
        },
      });

      await tx.quote.update({
        where: { id: quote.id },
        data: { status: 'ACCEPTED', updatedByEmail: actorEmail },
      });

      return createdInvoice;
    });

    res.status(201).json({
      ...invoice,
      company: formatCompanyWithLogo(invoice.company),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al generar la factura desde el presupuesto' });
  }
});

// Eliminar presupuesto definitivamente (los administradores pueden borrar incluso si tenía factura desvinculada)
router.delete('/:id', requirePermission('quotes', 'delete'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.quote.findUnique({
      where: { id },
      include: { invoice: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Presupuesto no encontrado' });
      return;
    }

    if (existing.invoice && !req.user?.isAdmin) {
      res.status(400).json({
        error: 'No se puede eliminar un presupuesto que ya ha generado una factura',
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      if (existing.invoice) {
        await tx.invoice.update({
          where: { id: existing.invoice.id },
          data: { quoteId: null },
        });
      }
      await tx.quote.delete({ where: { id } });
    });

    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el presupuesto' });
  }
});

export default router;
