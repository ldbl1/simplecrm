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

router.get('/', requirePermission('invoices', 'view'), async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const invoices = await prisma.invoice.findMany({
      where: search
        ? {
            OR: [
              { series: { contains: search, mode: 'insensitive' } },
              { accountingEntry: { contains: search, mode: 'insensitive' } },
              { clientNameSnapshot: { contains: search, mode: 'insensitive' } },
              { companyNameSnapshot: { contains: search, mode: 'insensitive' } },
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

router.get('/:id', requirePermission('invoices', 'view'), async (req, res) => {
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

router.post('/', requirePermission('invoices', 'edit'), async (req, res) => {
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
    const actorEmail = req.user?.email || null;

    const created = await prisma.invoice.create({
      data: {
        series,
        number: nextNumber,
        companyId,
        ...buildCompanySnapshot(company),
        clientId,
        ...buildClientSnapshot(client),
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
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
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

router.post('/:id/pay', requirePermission('invoices', 'edit'), async (req, res) => {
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
          updatedByEmail: req.user?.email || null,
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

router.post('/:id/cancel', requirePermission('invoices', 'edit'), async (req, res) => {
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
        updatedByEmail: req.user?.email || null,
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

router.post('/:id/duplicate-quote', requirePermission('quotes', 'edit'), async (req, res) => {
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
    const actorEmail = req.user?.email || null;

    const newQuote = await prisma.quote.create({
      data: {
        series,
        number: nextNumber,
        companyId: invoice.companyId,
        companyNameSnapshot: invoice.companyNameSnapshot || invoice.company.name,
        companyTaxIdSnapshot: invoice.companyTaxIdSnapshot,
        companyEmailSnapshot: invoice.companyEmailSnapshot,
        companyPhoneSnapshot: invoice.companyPhoneSnapshot,
        companyAddressSnapshot: invoice.companyAddressSnapshot,
        companyLegalInfoSnapshot: invoice.companyLegalInfoSnapshot,
        clientId: invoice.clientId,
        clientNameSnapshot: invoice.clientNameSnapshot,
        clientTaxIdSnapshot: invoice.clientTaxIdSnapshot,
        clientEmailSnapshot: invoice.clientEmailSnapshot,
        clientPhoneSnapshot: invoice.clientPhoneSnapshot,
        billingAddressId: invoice.billingAddressId,
        billingAddressSnapshot: invoice.billingAddressSnapshot,
        issueDate: now,
        validUntil,
        status: 'SENT',
        subtotal: invoice.subtotal,
        taxAmount: invoice.taxAmount,
        total: invoice.total,
        notes: invoice.notes,
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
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

// Eliminación definitiva de factura (solo Administrador o roles con permiso invoices.delete)
router.delete('/:id', requirePermission('invoices', 'delete'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.invoice.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }

    await prisma.invoice.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar la factura' });
  }
});

export default router;
