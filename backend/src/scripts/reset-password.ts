import { prisma } from '../core/prisma';
import { hashPassword } from '../core/auth';

async function main() {
  const [rawEmail, newPassword] = process.argv.slice(2);

  if (!rawEmail || !newPassword) {
    console.error('Uso: npm run reset-password -- <correo> <nueva_contraseña>');
    process.exit(1);
  }

  if (newPassword.length < 4) {
    console.error('Error: la contraseña debe tener al menos 4 caracteres.');
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: { role: true },
  });

  if (!user) {
    console.error(`Error: no existe ningún usuario con el correo "${email}".`);
    process.exit(1);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: hashPassword(newPassword),
      active: true,
      updatedByEmail: 'cli-reset',
    },
  });

  console.log(
    `Contraseña actualizada correctamente para ${user.email} (Rol: ${user.role.name}).`
  );
}

main()
  .catch((err) => {
    console.error('Error al restablecer la contraseña:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
