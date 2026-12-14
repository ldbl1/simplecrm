export interface PhonePrefixOption {
  code: string;
  label: string;
}

export const PHONE_PREFIXES: PhonePrefixOption[] = [
  { code: '+34', label: '+34 (ES)' },
  { code: '+351', label: '+351 (PT)' },
  { code: '+33', label: '+33 (FR)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+49', label: '+49 (DE)' },
  { code: '+39', label: '+39 (IT)' },
  { code: '+31', label: '+31 (NL)' },
  { code: '+32', label: '+32 (BE)' },
  { code: '+41', label: '+41 (CH)' },
  { code: '+376', label: '+376 (AD)' },
  { code: '+1', label: '+1 (US/CA)' },
  { code: '+52', label: '+52 (MX)' },
  { code: '+54', label: '+54 (AR)' },
  { code: '+57', label: '+57 (CO)' },
  { code: '+56', label: '+56 (CL)' },
];

export function formatPhoneDisplay(prefix?: string | null, phone?: string | null): string | null {
  if (!phone || !phone.trim()) return null;
  const pfx = (prefix || '+34').trim();
  return `${pfx} ${phone.trim()}`;
}

export function buildTelHref(prefix?: string | null, phone?: string | null): string {
  const pfx = (prefix || '+34').trim();
  const digits = (phone || '').replace(/[^\d]/g, '');
  return `tel:${pfx}${digits}`;
}

export function buildMapsHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

export function buildMailtoHref(email: string): string {
  return `mailto:${email.trim()}`;
}

export function formatFullAddress(addr: {
  street: string;
  postalCode?: string | null;
  city?: string | null;
  province?: string | null;
  country?: string | null;
}): string {
  const locality = [addr.postalCode, addr.city].filter(Boolean).join(' ');
  return [addr.street, locality, addr.province, addr.country]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(', ');
}
