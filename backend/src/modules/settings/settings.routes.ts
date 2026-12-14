import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { prisma } from '../../core/prisma';
import { BRANDING_DIR } from '../../core/paths';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos de imagen'));
    }
  },
});

async function getOrCreateSettings() {
  return prisma.appSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      appName: 'simplecrm',
      theme: 'dark',
      language: 'es',
      fullWidth: false,
      hasLogo: false,
    },
  });
}

function formatSettings(settings: {
  appName: string;
  theme: string;
  language: string;
  fullWidth: boolean;
  hasLogo: boolean;
  updatedAt: Date;
}) {
  const version = settings.updatedAt.getTime();
  return {
    appName: settings.appName,
    theme: settings.theme === 'light' ? 'light' : 'dark',
    language: settings.language === 'en' ? 'en' : 'es',
    fullWidth: Boolean(settings.fullWidth),
    hasLogo: settings.hasLogo,
    logoUrl: settings.hasLogo ? `/api/settings/logo?v=${version}` : null,
    faviconUrl: `/favicon.ico?v=${version}`,
  };
}

router.get('/', async (_req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json(formatSettings(settings));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener la configuración' });
  }
});

router.put('/', upload.single('logo'), async (req, res) => {
  try {
    const current = await getOrCreateSettings();

    const appName =
      typeof req.body.appName === 'string' && req.body.appName.trim()
        ? req.body.appName.trim()
        : current.appName;

    const theme =
      req.body.theme === 'light' || req.body.theme === 'dark'
        ? req.body.theme
        : current.theme;

    const language =
      req.body.language === 'es' || req.body.language === 'en'
        ? req.body.language
        : current.language;

    const fullWidth =
      req.body.fullWidth === 'true'
        ? true
        : req.body.fullWidth === 'false'
          ? false
          : current.fullWidth;

    let hasLogo = current.hasLogo;

    if (req.file) {
      const logoPath = path.join(BRANDING_DIR, 'logo.png');
      const faviconPath = path.join(BRANDING_DIR, 'favicon.png');

      await sharp(req.file.buffer)
        .resize({ height: 128, withoutEnlargement: true })
        .png()
        .toFile(logoPath);

      await sharp(req.file.buffer)
        .resize(64, 64, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toFile(faviconPath);

      hasLogo = true;
    }

    if (req.body.removeLogo === 'true') {
      const logoPath = path.join(BRANDING_DIR, 'logo.png');
      const faviconPath = path.join(BRANDING_DIR, 'favicon.png');
      if (fs.existsSync(logoPath)) fs.unlinkSync(logoPath);
      if (fs.existsSync(faviconPath)) fs.unlinkSync(faviconPath);
      hasLogo = false;
    }

    const updated = await prisma.appSettings.update({
      where: { id: 1 },
      data: { appName, theme, language, fullWidth, hasLogo },
    });

    res.json(formatSettings(updated));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al guardar la configuración' });
  }
});

router.get('/logo', (_req, res) => {
  const logoPath = path.join(BRANDING_DIR, 'logo.png');
  if (!fs.existsSync(logoPath)) {
    res.status(404).end();
    return;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(logoPath);
});

export default router;
