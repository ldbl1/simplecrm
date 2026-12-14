import { Router } from 'express';
import { prisma } from '../../core/prisma';
import { computeBalancedWeights } from '../../core/ordering';
import {
  ensureDefaultContactTypes,
  rebalanceContactTypes,
} from './contact-types.service';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    await ensureDefaultContactTypes();
    const types = await prisma.contactType.findMany({
      include: {
        _count: { select: { contacts: true } },
      },
      orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
    });
    res.json(types);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar los tipos de contacto' });
  }
});

// Reordenar tipos y recalcular pesos de 0 a 1000 en todos los elementos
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
        prisma.contactType.update({
          where: { id },
          data: { weight: weights[idx] },
        })
      )
    );

    const updated = await prisma.contactType.findMany({
      include: { _count: { select: { contacts: true } } },
      orderBy: [{ weight: 'asc' }, { createdAt: 'asc' }],
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al reordenar los tipos de contacto' });
  }
});

router.post('/', async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del tipo de contacto es obligatorio' });
      return;
    }

    const existing = await prisma.contactType.findUnique({ where: { name } });
    if (existing) {
      res.status(400).json({ error: 'Ya existe un tipo de contacto con ese nombre' });
      return;
    }

    const actorEmail = req.user?.email || null;
    const created = await prisma.contactType.create({
      data: {
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
        name,
        weight: 1001,
        isDefault: false,
      },
    });

    await rebalanceContactTypes();

    const refreshed = await prisma.contactType.findUnique({
      where: { id: created.id },
      include: { _count: { select: { contacts: true } } },
    });

    res.status(201).json(refreshed);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el tipo de contacto' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.contactType.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Tipo de contacto no encontrado' });
      return;
    }

    const name =
      typeof req.body.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : existing.name;

    const duplicate = await prisma.contactType.findFirst({
      where: { name, NOT: { id } },
    });
    if (duplicate) {
      res.status(400).json({ error: 'Ya existe otro tipo de contacto con ese nombre' });
      return;
    }

    const updated = await prisma.contactType.update({
      where: { id },
      data: { name, updatedByEmail: req.user?.email || null },
      include: { _count: { select: { contacts: true } } },
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el tipo de contacto' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.contactType.findUnique({
      where: { id },
      include: { _count: { select: { contacts: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Tipo de contacto no encontrado' });
      return;
    }

    if (existing.isDefault) {
      res.status(400).json({
        code: 'CANNOT_DELETE_DEFAULT',
        error: 'No se puede eliminar el tipo de contacto por defecto',
      });
      return;
    }

    if (existing._count.contacts > 0) {
      res.status(400).json({
        code: 'TYPE_IN_USE',
        error: 'No se puede eliminar un tipo asignado a contactos existentes',
      });
      return;
    }

    await prisma.contactType.delete({ where: { id } });
    await rebalanceContactTypes();
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el tipo de contacto' });
  }
});

export default router;
