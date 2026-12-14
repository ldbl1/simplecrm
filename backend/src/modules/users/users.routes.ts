import { Router } from 'express';
import { prisma } from '../../core/prisma';
import { hashPassword, requirePermission } from '../../core/auth';

const router = Router();

// Listar usuarios
router.get('/', requirePermission('users', 'view'), async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        role: {
          select: {
            id: true,
            name: true,
            isSystemAdmin: true,
            isSystemOperator: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json(
      users.map(({ passwordHash: _pw, ...safeUser }) => safeUser)
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al listar usuarios' });
  }
});

// Crear usuario (solo correo, contraseña y rol; permite crear más administradores)
router.post('/', requirePermission('users', 'edit'), async (req, res) => {
  try {
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const roleId = typeof req.body.roleId === 'string' ? req.body.roleId.trim() : '';

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'El correo electrónico es obligatorio y debe ser válido' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
      return;
    }
    if (!roleId) {
      res.status(400).json({ error: 'Debes seleccionar un rol' });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(400).json({ error: 'Ya existe un usuario con ese correo electrónico' });
      return;
    }

    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      res.status(400).json({ error: 'El rol seleccionado no existe' });
      return;
    }

    const actorEmail = req.user?.email || null;
    const created = await prisma.user.create({
      data: {
        email,
        passwordHash: hashPassword(password),
        roleId: role.id,
        active: true,
        createdByEmail: actorEmail,
        updatedByEmail: actorEmail,
      },
      include: {
        role: {
          select: {
            id: true,
            name: true,
            isSystemAdmin: true,
            isSystemOperator: true,
          },
        },
      },
    });

    const { passwordHash: _pw, ...safeUser } = created;
    res.status(201).json(safeUser);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el usuario' });
  }
});

// Actualizar usuario (correo, contraseña opcional, rol, activo)
router.put('/:id', requirePermission('users', 'edit'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Usuario no encontrado' });
      return;
    }

    const email =
      typeof req.body.email === 'string' && req.body.email.trim()
        ? req.body.email.trim().toLowerCase()
        : existing.email;

    const duplicate = await prisma.user.findFirst({
      where: { email, NOT: { id } },
    });
    if (duplicate) {
      res.status(400).json({ error: 'Ya existe otro usuario con ese correo electrónico' });
      return;
    }

    const roleId =
      typeof req.body.roleId === 'string' && req.body.roleId.trim()
        ? req.body.roleId.trim()
        : existing.roleId;

    const nextActive =
      typeof req.body.active === 'boolean' ? req.body.active : existing.active;

    // Evitar dejar el sistema sin ningún administrador activo
    if (existing.role.isSystemAdmin) {
      const targetRole = await prisma.role.findUnique({ where: { id: roleId } });
      if (!targetRole?.isSystemAdmin || !nextActive) {
        const activeAdmins = await prisma.user.count({
          where: {
            active: true,
            role: { isSystemAdmin: true },
            NOT: { id },
          },
        });
        if (activeAdmins === 0) {
          res.status(400).json({
            error: 'Debe existir al menos un usuario Administrador activo',
          });
          return;
        }
      }
    }

    const password =
      typeof req.body.password === 'string' && req.body.password.length > 0
        ? req.body.password
        : null;

    if (password && password.length < 4) {
      res.status(400).json({ error: 'La nueva contraseña debe tener al menos 4 caracteres' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        email,
        roleId,
        active: nextActive,
        ...(password ? { passwordHash: hashPassword(password) } : {}),
        updatedByEmail: req.user?.email || null,
      },
      include: {
        role: {
          select: {
            id: true,
            name: true,
            isSystemAdmin: true,
            isSystemOperator: true,
          },
        },
      },
    });

    const { passwordHash: _pw, ...safeUser } = updated;
    res.json(safeUser);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el usuario' });
  }
});

// Eliminar usuario
router.delete('/:id', requirePermission('users', 'delete'), async (req, res) => {
  try {
    const id = String(req.params.id);
    if (req.user?.id === id) {
      res.status(400).json({ error: 'No puedes eliminar tu propio usuario en sesión' });
      return;
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Usuario no encontrado' });
      return;
    }

    if (existing.role.isSystemAdmin) {
      const otherAdmins = await prisma.user.count({
        where: {
          active: true,
          role: { isSystemAdmin: true },
          NOT: { id },
        },
      });
      if (otherAdmins === 0) {
        res.status(400).json({
          error: 'No se puede eliminar el último usuario Administrador',
        });
        return;
      }
    }

    await prisma.user.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar el usuario' });
  }
});

export default router;
