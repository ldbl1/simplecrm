import { Router } from 'express';
import { prisma } from '../../core/prisma';
import {
  ADMIN_PERMISSIONS,
  ensureDefaultRoles,
  hashPassword,
  normalizePermissions,
  requireAuth,
  signAuthToken,
  verifyPassword,
} from '../../core/auth';

const router = Router();

// Comprueba si ya existe algún usuario (para mostrar pantalla de alta inicial o login)
router.get('/status', async (_req, res) => {
  try {
    await ensureDefaultRoles();
    const count = await prisma.user.count();
    res.json({ hasUsers: count > 0 });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error comprobando el estado de autenticación' });
  }
});

// Alta del primer Administrador cuando aún no hay ningún usuario en el sistema
router.post('/setup', async (req, res) => {
  try {
    await ensureDefaultRoles();
    const count = await prisma.user.count();
    if (count > 0) {
      res.status(400).json({ error: 'Ya existen usuarios configurados' });
      return;
    }

    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Introduce un correo electrónico válido' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
      return;
    }

    const adminRole = await prisma.role.findFirstOrThrow({
      where: { isSystemAdmin: true },
    });

    const created = await prisma.user.create({
      data: {
        email,
        passwordHash: hashPassword(password),
        roleId: adminRole.id,
        createdByEmail: email,
        updatedByEmail: email,
      },
      include: { role: true },
    });

    const token = signAuthToken({ userId: created.id, email: created.email });

    res.status(201).json({
      token,
      user: {
        id: created.id,
        email: created.email,
        isAdmin: true,
        role: {
          id: created.role.id,
          name: created.role.name,
          isSystemAdmin: created.role.isSystemAdmin,
          isSystemOperator: created.role.isSystemOperator,
        },
        permissions: ADMIN_PERMISSIONS,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear el administrador inicial' });
  }
});

// Iniciar sesión con correo y contraseña
router.post('/login', async (req, res) => {
  try {
    await ensureDefaultRoles();
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Introduce correo y contraseña' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Correo o contraseña incorrectos' });
      return;
    }

    const isAdmin = Boolean(user.role.isSystemAdmin);
    const token = signAuthToken({ userId: user.id, email: user.email });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        isAdmin,
        role: {
          id: user.role.id,
          name: user.role.name,
          isSystemAdmin: user.role.isSystemAdmin,
          isSystemOperator: user.role.isSystemOperator,
        },
        permissions: isAdmin
          ? ADMIN_PERMISSIONS
          : normalizePermissions(user.role.permissions),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

// Obtener perfil y permisos del usuario autenticado
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
