import { Router } from 'express';
import { prisma } from '../../core/prisma';
import {
  ADMIN_PERMISSIONS,
  ensureDefaultRoles,
  normalizePermissions,
  requirePermission,
} from '../../core/auth';

const router = Router();

// Listar roles
router.get('/', requirePermission('users', 'view'), async (_req, res) => {
  try {
    await ensureDefaultRoles();
    const roles = await prisma.role.findMany({
      include: { _count: { select: { users: true } } },
      orderBy: [{ isSystemAdmin: 'desc' }, { isSystemOperator: 'desc' }, { name: 'asc' }],
    });

    res.json(
      roles.map((r) => ({
        ...r,
        permissions: r.isSystemAdmin
          ? ADMIN_PERMISSIONS
          : normalizePermissions(r.permissions),
      }))
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar roles' });
  }
});

// Crear nuevo rol con matriz de permisos seleccionables
router.post('/', requirePermission('users', 'edit'), async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del rol es obligatorio' });
      return;
    }

    const existing = await prisma.role.findUnique({ where: { name } });
    if (existing) {
      res.status(400).json({ error: 'Ya existe un rol con ese nombre' });
      return;
    }

    const permissions = normalizePermissions(req.body.permissions);
    const actorEmail = req.user?.email || null;

    const created = await prisma.role.create({
      data: {
        name,
        description:
          typeof req.body.description === 'string' && req.body.description.trim()
            ? req.body.description.trim()
            : null,
        isSystemAdmin: false,
        isSystemOperator: false,
        permissions,
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
      },
      include: { _count: { select: { users: true } } },
    });

    res.status(201).json({
      ...created,
      permissions: normalizePermissions(created.permissions),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el rol' });
  }
});

// Actualizar rol y sus permisos
router.put('/:id', requirePermission('users', 'edit'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.role.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Rol no encontrado' });
      return;
    }

    if (existing.isSystemAdmin) {
      res.status(400).json({
        error: 'Los permisos del rol Administrador del sistema no se pueden restringir',
      });
      return;
    }

    const name =
      typeof req.body.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : existing.name;

    const duplicate = await prisma.role.findFirst({
      where: { name, NOT: { id } },
    });
    if (duplicate) {
      res.status(400).json({ error: 'Ya existe otro rol con ese nombre' });
      return;
    }

    const permissions =
      req.body.permissions !== undefined
        ? normalizePermissions(req.body.permissions)
        : normalizePermissions(existing.permissions);

    const updated = await prisma.role.update({
      where: { id },
      data: {
        name,
        description:
          req.body.description !== undefined
            ? typeof req.body.description === 'string' && req.body.description.trim()
              ? req.body.description.trim()
              : null
            : existing.description,
        permissions,
        updatedByEmail: req.user?.email || null,
      },
      include: { _count: { select: { users: true } } },
    });

    res.json({
      ...updated,
      permissions: normalizePermissions(updated.permissions),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el rol' });
  }
});

// Eliminar rol personalizado
router.delete('/:id', requirePermission('users', 'delete'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Rol no encontrado' });
      return;
    }

    if (existing.isSystemAdmin || existing.isSystemOperator) {
      res.status(400).json({
        error: 'Los roles base Administrador y Operario no se pueden eliminar',
      });
      return;
    }

    if (existing._count.users > 0) {
      res.status(400).json({
        error: 'No se puede eliminar un rol asignado a usuarios existentes',
      });
      return;
    }

    await prisma.role.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el rol' });
  }
});

export default router;
