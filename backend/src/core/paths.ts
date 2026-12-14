import path from 'path';
import fs from 'fs';

export const STORAGE_DIR = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : path.resolve(process.cwd(), '../storage');

export const BRANDING_DIR = path.join(STORAGE_DIR, 'branding');
export const INVOICES_DIR = path.join(STORAGE_DIR, 'invoices');

export function ensureStorageDirs() {
  fs.mkdirSync(BRANDING_DIR, { recursive: true });
  fs.mkdirSync(INVOICES_DIR, { recursive: true });
}