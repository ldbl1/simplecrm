import { Router } from 'express';
import { prisma } from '../../core/prisma';
import { computeBalancedWeights } from '../../core/ordering';
import { getDefaultContactType } from '../contact-types/contact-types.service';
import { getDefaultBillingAddressType } from '../address-types/address-types.service';

const router = Router();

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

async function rebalanceClientContacts(clientId: string) {
  const contacts = await prisma.clientContact.findMany({
    where: { clientId },
    orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
  });
  const weights = computeBalancedWeights(contacts.length);
  await prisma.$transaction(
    contacts.map((c, idx) =>
      prisma.clientContact.update({
        where: { id: c.id },
        data: { weight: weights[idx] },
      })
    )
  );
}

async function rebalanceClientAddresses(clientId: string) {
  const addresses = await prisma.clientAddress.findMany({
    where: { clientId },
    orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
  });
  const weights = computeBalancedWeights(addresses.length);
  await prisma.$transaction(
    addresses.map((a, idx) =>
      prisma.clientAddress.update({
        where: { id: a.id },
        data: { weight: weights[idx] },
      })
    )
  );
}

const clientInclude = {
  contacts: {
    include: { contactType: true },
    orderBy: [{ weight: 'asc' as const }, { createdAt: 'asc' as const }],
  },
  addresses: {
    include: { addressType: true },
    orderBy: [{ weight: 'asc' as const }, { createdAt: 'asc' as const }],
  },
  _count: {
    select: { invoices: true, contacts: true, addresses: true },
  },
};

// Listar clientes
router.get('/', async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const clients = await prisma.client.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { taxId: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              {
                contacts: {
                  some: {
                    OR: [
                      { name: { contains: search, mode: 'insensitive' } },
                      { email: { contains: search, mode: 'insensitive' } },
                      { phone: { contains: search, mode: 'insensitive' } },
                    ],
                  },
                },
              },
              {
                addresses: {
                  some: {
                    OR: [
                      { label: { contains: search, mode: 'insensitive' } },
                      { street: { contains: search, mode: 'insensitive' } },
                      { city: { contains: search, mode: 'insensitive' } },
                      { postalCode: { contains: search, mode: 'insensitive' } },
                      { province: { contains: search, mode: 'insensitive' } },
                    ],
                  },
                },
              },
            ],
          }
        : undefined,
      include: clientInclude,
      orderBy: { createdAt: 'desc' },
    });

    res.json(clients);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar clientes' });
  }
});

// Obtener cliente por ID
router.get('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        ...clientInclude,
        invoices: {
          orderBy: { issueDate: 'desc' },
          take: 10,
        },
      },
    });

    if (!client) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }

    res.json(client);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el cliente' });
  }
});

// Crear cliente + contacto "Por defecto" + dirección inicial de "Facturación" (si se indica)
router.post('/', async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del cliente es obligatorio' });
      return;
    }

    const email = cleanOptional(req.body.email);
    const phonePrefix = cleanPrefix(req.body.phonePrefix);
    const phone = cleanOptional(req.body.phone);
    const defaultContactType = await getDefaultContactType();

    const initialStreet = cleanOptional(req.body.street) || cleanOptional(req.body.address);
    const billingAddressType = initialStreet ? await getDefaultBillingAddressType() : null;

    const actorEmail = req.user?.email || null;
    const client = await prisma.client.create({
      data: {
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        name,
        taxId: cleanOptional(req.body.taxId),
        email,
        phonePrefix,
        phone,
        notes: cleanOptional(req.body.notes),
        contacts: {
          create: {
            createdByEmail: actorEmail,
            updatedByEmail: actorEmail,
            contactTypeId: defaultContactType.id,
            name,
            email,
            phonePrefix,
            phone,
            weight: 0,
          },
        },
        ...(initialStreet && billingAddressType
          ? {
              addresses: {
                create: {
                  createdByEmail: actorEmail,
                  updatedByEmail: actorEmail,
                  addressTypeId: billingAddressType.id,
                  street: initialStreet,
                  postalCode: cleanOptional(req.body.postalCode),
                  city: cleanOptional(req.body.city),
                  province: cleanOptional(req.body.province),
                  country: cleanOptional(req.body.country) || 'España',
                  weight: 0,
                },
              },
            }
          : {}),
      },
      include: clientInclude,
    });

    res.status(201).json(client);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el cliente' });
  }
});

// Actualizar datos generales del cliente
router.put('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del cliente es obligatorio' });
      return;
    }

    const existing = await prisma.client.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }

    const updated = await prisma.client.update({
      where: { id },
      data: {
        updatedByEmail: req.user?.email || null,
        name,
        taxId: cleanOptional(req.body.taxId),
        email: cleanOptional(req.body.email),
        phonePrefix: cleanPrefix(req.body.phonePrefix),
        phone: cleanOptional(req.body.phone),
        notes: cleanOptional(req.body.notes),
      },
      include: clientInclude,
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el cliente' });
  }
});

// Eliminar datos personales del cliente (RGPD) conservando facturas y presupuestos para contabilidad
router.delete('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.client.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }

    await prisma.$transaction([
      prisma.quote.updateMany({
        where: { clientId: id },
        data: {
          clientId: null,
          clientNameSnapshot: 'Cliente eliminado (RGPD)',
          clientTaxIdSnapshot: null,
          clientEmailSnapshot: null,
          clientPhoneSnapshot: null,
          billingAddressId: null,
          billingAddressSnapshot: 'Datos personales suprimidos (RGPD)',
        },
      }),
      prisma.invoice.updateMany({
        where: { clientId: id },
        data: {
          clientId: null,
          clientNameSnapshot: 'Cliente eliminado (RGPD)',
          clientTaxIdSnapshot: null,
          clientEmailSnapshot: null,
          clientPhoneSnapshot: null,
          billingAddressId: null,
          billingAddressSnapshot: 'Datos personales suprimidos (RGPD)',
        },
      }),
      prisma.client.delete({ where: { id } }),
    ]);

    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar los datos del cliente' });
  }
});

// ================= CONTACTOS POR CLIENTE =================

router.put('/:id/contacts/reorder', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const orderedIds = Array.isArray(req.body.orderedIds)
      ? req.body.orderedIds.map(String)
      : [];

    if (orderedIds.length === 0) {
      res.status(400).json({ error: 'Lista de orden no válida' });
      return;
    }

    const weights = computeBalancedWeights(orderedIds.length);
    await prisma.$transaction(
      orderedIds.map((contactId: string, idx: number) =>
        prisma.clientContact.updateMany({
          where: { id: contactId, clientId },
          data: { weight: weights[idx] },
        })
      )
    );

    const contacts = await prisma.clientContact.findMany({
      where: { clientId },
      include: { contactType: true },
      orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
    });

    res.json(contacts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al reordenar contactos' });
  }
});

router.post('/:id/contacts', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }

    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const contactTypeId =
      typeof req.body.contactTypeId === 'string' ? req.body.contactTypeId.trim() : '';

    if (!name || !contactTypeId) {
      res.status(400).json({ error: 'El nombre y el tipo de contacto son obligatorios' });
      return;
    }

    const contactType = await prisma.contactType.findUnique({
      where: { id: contactTypeId },
    });
    if (!contactType) {
      res.status(400).json({ error: 'Tipo de contacto no válido' });
      return;
    }

    const actorEmail = req.user?.email || null;
    const created = await prisma.clientContact.create({
      data: {
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        clientId,
        contactTypeId: contactType.id,
        name,
        email: cleanOptional(req.body.email),
        phonePrefix: cleanPrefix(req.body.phonePrefix),
        phone: cleanOptional(req.body.phone),
        weight: contactType.weight,
        notes: cleanOptional(req.body.notes),
      },
    });

    await rebalanceClientContacts(clientId);

    const refreshed = await prisma.clientContact.findUnique({
      where: { id: created.id },
      include: { contactType: true },
    });

    res.status(201).json(refreshed);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el contacto' });
  }
});

router.put('/:id/contacts/:contactId', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const contactId = String(req.params.contactId);

    const existing = await prisma.clientContact.findFirst({
      where: { id: contactId, clientId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Contacto no encontrado' });
      return;
    }

    const name =
      typeof req.body.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : existing.name;

    const contactTypeId =
      typeof req.body.contactTypeId === 'string' && req.body.contactTypeId.trim()
        ? req.body.contactTypeId.trim()
        : existing.contactTypeId;

    const updated = await prisma.clientContact.update({
      where: { id: contactId },
      data: {
        updatedByEmail: req.user?.email || null,
        name,
        contactTypeId,
        email: req.body.email !== undefined ? cleanOptional(req.body.email) : existing.email,
        phonePrefix:
          req.body.phonePrefix !== undefined
            ? cleanPrefix(req.body.phonePrefix)
            : existing.phonePrefix,
        phone: req.body.phone !== undefined ? cleanOptional(req.body.phone) : existing.phone,
        notes: req.body.notes !== undefined ? cleanOptional(req.body.notes) : existing.notes,
      },
      include: { contactType: true },
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el contacto' });
  }
});

router.delete('/:id/contacts/:contactId', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const contactId = String(req.params.contactId);

    const existing = await prisma.clientContact.findFirst({
      where: { id: contactId, clientId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Contacto no encontrado' });
      return;
    }

    await prisma.clientContact.delete({ where: { id: contactId } });
    await rebalanceClientContacts(clientId);
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el contacto' });
  }
});

// ================= DIRECCIONES POR CLIENTE =================

router.put('/:id/addresses/reorder', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const orderedIds = Array.isArray(req.body.orderedIds)
      ? req.body.orderedIds.map(String)
      : [];

    if (orderedIds.length === 0) {
      res.status(400).json({ error: 'Lista de orden no válida' });
      return;
    }

    const weights = computeBalancedWeights(orderedIds.length);
    await prisma.$transaction(
      orderedIds.map((addressId: string, idx: number) =>
        prisma.clientAddress.updateMany({
          where: { id: addressId, clientId },
          data: { weight: weights[idx] },
        })
      )
    );

    const addresses = await prisma.clientAddress.findMany({
      where: { clientId },
      include: { addressType: true },
      orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
    });

    res.json(addresses);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al reordenar direcciones' });
  }
});

router.post('/:id/addresses', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }

    const street = typeof req.body.street === 'string' ? req.body.street.trim() : '';
    const addressTypeId =
      typeof req.body.addressTypeId === 'string' ? req.body.addressTypeId.trim() : '';

    if (!street || !addressTypeId) {
      res.status(400).json({ error: 'La dirección y el tipo son obligatorios' });
      return;
    }

    const addressType = await prisma.addressType.findUnique({
      where: { id: addressTypeId },
    });
    if (!addressType) {
      res.status(400).json({ error: 'Tipo de dirección no válido' });
      return;
    }

    const actorEmail = req.user?.email || null;
    const created = await prisma.clientAddress.create({
      data: {
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        clientId,
        addressTypeId: addressType.id,
        label: cleanOptional(req.body.label),
        street,
        postalCode: cleanOptional(req.body.postalCode),
        city: cleanOptional(req.body.city),
        province: cleanOptional(req.body.province),
        country: cleanOptional(req.body.country) || 'España',
        weight: addressType.weight,
        notes: cleanOptional(req.body.notes),
      },
    });

    await rebalanceClientAddresses(clientId);

    const refreshed = await prisma.clientAddress.findUnique({
      where: { id: created.id },
      include: { addressType: true },
    });

    res.status(201).json(refreshed);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear la dirección' });
  }
});

router.put('/:id/addresses/:addressId', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const addressId = String(req.params.addressId);

    const existing = await prisma.clientAddress.findFirst({
      where: { id: addressId, clientId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Dirección no encontrada' });
      return;
    }

    const street =
      typeof req.body.street === 'string' && req.body.street.trim()
        ? req.body.street.trim()
        : existing.street;

    const addressTypeId =
      typeof req.body.addressTypeId === 'string' && req.body.addressTypeId.trim()
        ? req.body.addressTypeId.trim()
        : existing.addressTypeId;

    const updated = await prisma.clientAddress.update({
      where: { id: addressId },
      data: {
        updatedByEmail: req.user?.email || null,
        addressTypeId,
        label: req.body.label !== undefined ? cleanOptional(req.body.label) : existing.label,
        street,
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
        notes: req.body.notes !== undefined ? cleanOptional(req.body.notes) : existing.notes,
      },
      include: { addressType: true },
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar la dirección' });
  }
});

router.delete('/:id/addresses/:addressId', async (req, res) => {
  try {
    const clientId = String(req.params.id);
    const addressId = String(req.params.addressId);

    const existing = await prisma.clientAddress.findFirst({
      where: { id: addressId, clientId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Dirección no encontrada' });
      return;
    }

    await prisma.clientAddress.delete({ where: { id: addressId } });
    await rebalanceClientAddresses(clientId);
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar la dirección' });
  }
});

export default router;
