import { Router } from 'express';
import { prisma } from '../../core/prisma';
import {
  computeDocumentLines,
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

const quoteInclude = {
  company: true,
  client: {
    include: {
      contacts: {
        include: { contactType: true },
        orderBy: [{ weight: 'asc' as const }, { createdAt: 'asc' as const }],
      },
    },
  },
  lines: { orderBy: { position: 'asc' as const } },
  invoice: { select: { id: true, series: true, number: true, status: true } },
};

router.get('/', async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const quotes = await prisma.quote.findMany({
      where: search
        ? {
            OR: [
              { series: { contains: search, mode: 'insensitive' } },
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

router.get('/:id', async (req, res) => {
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

router.post('/', async (req, res) => {
  try {
    const companyId =
      typeof req.body.companyId === 'string' ? req.body.companyId.trim() : '';
    const clientId =
      typeof req.body.clientId === 'string' ? req.body.clientId.trim() : '';

    if (!companyId || !clientId) {
      res.status(400).json({ error: 'Debes seleccionar empresa emisora y cliente' });
      return;
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      res.status(400).json({ error: 'Empresa emisora no válida' });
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

    const created = await prisma.quote.create({
      data: {
        series,
        number: nextNumber,
        companyId,
        clientId,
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

router.put('/:id', async (req, res) => {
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

    const updated = await prisma.$transaction(async (tx) => {
      await tx.quoteLine.deleteMany({ where: { quoteId: id } });
      return tx.quote.update({
        where: { id },
        data: {
          companyId,
          clientId,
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

// Duplicar un presupuesto existente para editarlo desde cero
router.post('/:id/duplicate', async (req, res) => {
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

    const duplicated = await prisma.quote.create({
      data: {
        series,
        number: nextNumber,
        companyId: source.companyId,
        clientId: source.clientId,
        billingAddressId: source.billingAddressId,
        billingAddressSnapshot: source.billingAddressSnapshot,
        issueDate: now,
        validUntil,
        status: 'SENT',
        subtotal: source.subtotal,
        taxAmount: source.taxAmount,
        total: source.total,
        notes: source.notes,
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

router.post('/:id/convert', async (req, res) => {
  try {
    const id = String(req.params.id);
    const quote = await prisma.quote.findUnique({
      where: { id },
      include: {
        company: true,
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
          clientId: quote.clientId,
          billingAddressId: quote.billingAddressId,
          billingAddressSnapshot: quote.billingAddressSnapshot,
          quoteId: quote.id,
          issueDate: new Date(),
          status: 'ISSUED',
          subtotal: quote.subtotal,
          taxAmount: quote.taxAmount,
          total: quote.total,
          notes: quote.notes,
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
        data: { status: 'ACCEPTED' },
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

router.delete('/:id', async (req, res) => {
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
        error: 'No se puede eliminar un presupuesto que ya ha generado una factura',
      });
      return;
    }

    await prisma.quote.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el presupuesto' });
  }
});

export default router;
