import { Router } from 'express';
import { prisma } from '../../core/prisma';

const router = Router();

// Listar productos ordenados alfabéticamente
router.get('/', async (_req, res) => {
  try {
    const products = await prisma.product.findMany({
      orderBy: { name: 'asc' },
    });
    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar los productos' });
  }
});

// Crear producto
router.post('/', async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del producto es obligatorio' });
      return;
    }

    const unitPrice = Number(req.body.unitPrice);
    const taxRate =
      req.body.taxRate !== undefined && req.body.taxRate !== ''
        ? Number(req.body.taxRate)
        : 21;

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      res.status(400).json({ error: 'El precio unitario no es válido' });
      return;
    }
    if (!Number.isFinite(taxRate) || taxRate < 0) {
      res.status(400).json({ error: 'El impuesto por defecto no es válido' });
      return;
    }

    const existing = await prisma.product.findUnique({ where: { name } });
    if (existing) {
      res.status(400).json({ error: 'Ya existe un producto con ese nombre' });
      return;
    }

    const actorEmail = req.user?.email || null;
    const created = await prisma.product.create({
      data: { name, unitPrice, taxRate, createdByEmail: actorEmail, updatedByEmail: actorEmail },
    });

    res.status(201).json(created);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el producto' });
  }
});

// Actualizar producto (nombre, precio o impuesto por defecto)
router.put('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }

    const name =
      typeof req.body.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : existing.name;

    const unitPrice =
      req.body.unitPrice !== undefined && Number.isFinite(Number(req.body.unitPrice))
        ? Number(req.body.unitPrice)
        : Number(existing.unitPrice);

    const taxRate =
      req.body.taxRate !== undefined && Number.isFinite(Number(req.body.taxRate))
        ? Number(req.body.taxRate)
        : Number(existing.taxRate);

    const duplicate = await prisma.product.findFirst({
      where: { name, NOT: { id } },
    });
    if (duplicate) {
      res.status(400).json({ error: 'Ya existe otro producto con ese nombre' });
      return;
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { name, unitPrice, taxRate, updatedByEmail: req.user?.email || null },
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el producto' });
  }
});

// Eliminar producto
router.delete('/:id', async (req, res) => {
  try {
    const id = String(req.params.id);
    await prisma.product.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el producto' });
  }
});

export default router;
