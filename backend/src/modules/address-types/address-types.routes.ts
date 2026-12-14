import { Router } from 'express';
import { prisma } from '../../core/prisma';
import { computeBalancedWeights } from '../../core/ordering';
import {
  ensureDefaultAddressTypes,
  rebalanceAddressTypes,
} from './address-types.service';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    await ensureDefaultAddressTypes();
    const types = await prisma.addressType.findMany({
      include: {
        _count: { select: { addresses: true } },
      },
      orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
    });
    res.json(types);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar los tipos de dirección' });
  }
});

router.put('/reorder', async (req, res) => {
  try {
    const orderedIds = Array.isArray(req.body.orderedIds)
      ? req.body.orderedIds.map(String)
      : [];

    if (orderedIds.length === 0) {
      res.status(400).json({ error: 'Lista de orden no válida' });
      return;
    }

    const weights = computeBalancedWeights(orderedIds.length);
    await prisma.$transaction(
      orderedIds.map((id: string, idx: number) =>
        prisma.addressType.update({
          where: { id },
          data: { weight: weights[idx] },
        })
      )
    );

    const updated = await prisma.addressType.findMany({
      include: { _count: { select: { addresses: true } } },
      orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al reordenar los tipos de dirección' });
  }
});

router.post('/', async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del tipo de dirección es obligatorio' });
      return;
    }

    const existing = await prisma.addressType.findUnique({ where: { name } });
    if (existing) {
      res.status(400).json({ error: 'Ya existe un tipo de dirección con ese nombre' });
      return;
    }

    const actorEmail = req.user?.email || null;
    const created = await prisma.addressType.create({
      data: {
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        name,
        weight: 1001,
        isProtected: false,
        isDefault: false,
      },
    });

    await rebalanceAddressTypes();

    const refreshed = await prisma.addressType.findUnique({
      where: { id: created.id },
      include: { _count: { select: { addresses: true } } },
    });

    res.status(201).json(refreshed);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el tipo de dirección' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.addressType.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Tipo de dirección no encontrado' });
      return;
    }

    const name =
      typeof req.body.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : existing.name;

    const duplicate = await prisma.addressType.findFirst({
      where: { name, NOT: { id } },
    });
    if (duplicate) {
      res.status(400).json({ error: 'Ya existe otro tipo de dirección con ese nombre' });
      return;
    }

    const updated = await prisma.addressType.update({
      where: { id },
      data: { name, updatedByEmail: req.user?.email || null },
      include: { _count: { select: { addresses: true } } },
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el tipo de dirección' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.addressType.findUnique({
      where: { id },
      include: { _count: { select: { addresses: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Tipo de dirección no encontrado' });
      return;
    }

    if (existing.isProtected) {
      res.status(400).json({
        code: 'CANNOT_DELETE_PROTECTED',
        error: 'Los tipos Facturación y Entrega no se pueden eliminar',
      });
      return;
    }

    if (existing._count.addresses > 0) {
      res.status(400).json({
        code: 'TYPE_IN_USE',
        error: 'No se puede eliminar un tipo asignado a direcciones existentes',
      });
      return;
    }

    await prisma.addressType.delete({ where: { id } });
    await rebalanceAddressTypes();
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el tipo de dirección' });
  }
});

export default router;
