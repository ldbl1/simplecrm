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

const invoiceInclude = {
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
  quote: { select: { id: true, series: true, number: true } },
};

// Listar facturas (permite buscar también por código de asiento contable)
router.get('/', async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const invoices = await prisma.invoice.findMany({
      where: search
        ? {
            OR: [
              { series: { contains: search, mode: 'insensitive' } },
              { accountingEntry: { contains: search, mode: 'insensitive' } },
              { client: { name: { contains: search, mode: 'insensitive' } } },
              { company: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: invoiceInclude,
      orderBy: [{ issueDate: 'desc' }, { number: 'desc' }],
    });

    res.json(
      invoices.map((inv) => ({
        ...inv,
        company: formatCompanyWithLogo(inv.company),
      }))
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar facturas' });
  }
});

// Obtener detalle de factura
router.get('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: invoiceInclude,
    });

    if (!invoice) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }

    res.json({
      ...invoice,
      company: formatCompanyWithLogo(invoice.company),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener la factura' });
  }
});

// Emitir factura directa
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

    const { addressId, snapshot } = await resolveClientBillingAddress(
      clientId,
      req.body.billingAddressId
    );
    const computed = computeDocumentLines(req.body.lines);
    await rememberProductsFromLines(computed.lines);

    const series =
      typeof req.body.series === 'string' && req.body.series.trim()
        ? req.body.series.trim()
        : company.invoiceSeries || 'F-2026';

    const lastInvoice = await prisma.invoice.findFirst({
      where: { companyId, series },
      orderBy: { number: 'desc' },
    });
    const nextNumber = (lastInvoice?.number ?? 0) + 1;

    const created = await prisma.invoice.create({
      data: {
        series,
        number: nextNumber,
        companyId,
        clientId,
        billingAddressId: addressId,
        billingAddressSnapshot: snapshot,
        issueDate: req.body.issueDate ? new Date(req.body.issueDate) : new Date(),
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        status: 'ISSUED',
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
      include: invoiceInclude,
    });

    res.status(201).json({
      ...created,
      company: formatCompanyWithLogo(created.company),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Error al crear la factura';
    res.status(400).json({ error: msg });
  }
});

// Registrar o actualizar cobro de factura (fecha de cobro + código de asiento contable bancario)
router.post('/:id/pay', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.invoice.findUnique({ where: { id } });

    if (!existing) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }

    if (existing.status === 'CANCELLED') {
      res.status(400).json({ error: 'No se puede marcar como cobrada una factura anulada' });
      return;
    }

    const accountingEntry =
      typeof req.body.accountingEntry === 'string' ? req.body.accountingEntry.trim() : '';
    if (!accountingEntry) {
      res.status(400).json({ error: 'El código de asiento contable es obligatorio' });
      return;
    }

    if (!req.body.paidAt) {
      res.status(400).json({ error: 'La fecha de cobro es obligatoria' });
      return;
    }

    const paidAt = new Date(req.body.paidAt);
    if (Number.isNaN(paidAt.getTime())) {
      res.status(400).json({ error: 'Fecha de cobro no válida' });
      return;
    }

    const paidInvoice = await prisma.$transaction(async (tx) => {
      await tx.payment.deleteMany({ where: { invoiceId: id } });
      await tx.payment.create({
        data: {
          invoiceId: id,
          amount: existing.total,
          paidAt,
          method: 'BANK',
          bankTransactionId: accountingEntry,
        },
      });

      return tx.invoice.update({
        where: { id },
        data: {
          status: 'PAID',
          paidAt,
          accountingEntry,
        },
        include: invoiceInclude,
      });
    });

    res.json({
      ...paidInvoice,
      company: formatCompanyWithLogo(paidInvoice.company),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar el cobro de la factura' });
  }
});

// Anular factura
router.post('/:id/cancel', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.invoice.findUnique({ where: { id } });

    if (!existing) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }

    if (existing.status === 'CANCELLED') {
      res.status(400).json({ error: 'La factura ya está anulada' });
      return;
    }

    const cancelReason =
      typeof req.body.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : null;

    const cancelled = await prisma.invoice.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelReason,
      },
      include: invoiceInclude,
    });

    res.json({
      ...cancelled,
      company: formatCompanyWithLogo(cancelled.company),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al anular la factura' });
  }
});

// Duplicar factura anulada como nuevo presupuesto editable
router.post('/:id/duplicate-quote', async (req, res) => {
  try {
    const id = String(req.params.id);
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        company: true,
        lines: { orderBy: { position: 'asc' } },
      },
    });

    if (!invoice) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }

    if (invoice.status !== 'CANCELLED') {
      res.status(400).json({
        error: 'Solo se puede duplicar como presupuesto cuando la factura está anulada',
      });
      return;
    }

    const series = invoice.company.quoteSeries || 'P-2026';
    const lastQuote = await prisma.quote.findFirst({
      where: { companyId: invoice.companyId, series },
      orderBy: { number: 'desc' },
    });
    const nextNumber = (lastQuote?.number ?? 0) + 1;

    const now = new Date();
    const validUntil = new Date();
    validUntil.setDate(now.getDate() + 15);

    const newQuote = await prisma.quote.create({
      data: {
        series,
        number: nextNumber,
        companyId: invoice.companyId,
        clientId: invoice.clientId,
        billingAddressId: invoice.billingAddressId,
        billingAddressSnapshot: invoice.billingAddressSnapshot,
        issueDate: now,
        validUntil,
        status: 'SENT',
        subtotal: invoice.subtotal,
        taxAmount: invoice.taxAmount,
        total: invoice.total,
        notes: invoice.notes,
        lines: {
          create: invoice.lines.map((l) => ({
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
    });

    res.status(201).json(newQuote);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al duplicar como presupuesto' });
  }
});

export default router;
