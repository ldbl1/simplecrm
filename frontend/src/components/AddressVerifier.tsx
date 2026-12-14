import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  SearchCheck,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { buildMapsHref } from '../constants/phonePrefixes';

export interface VerifiedAddressFields {
  street: string;
  postalCode: string;
  city: string;
  province: string;
  country: string;
}

interface AddressVerifierProps {
  query: string;
  onApplyNormalized?: (fields: VerifiedAddressFields) => void;
}

interface NominatimMatch {
  displayName: string;
  fields: VerifiedAddressFields;
}

export const AddressVerifier: React.FC<AddressVerifierProps> = ({
  query,
  onApplyNormalized,
}) => {
  const { t } = useBranding();
  const [checking, setChecking] = useState(false);
  const [match, setMatch] = useState<NominatimMatch | null>(null);
  const [notFound, setNotFound] = useState(false);

  const trimmedQuery = query.trim();

  const handleVerify = async () => {
    if (!trimmedQuery) return;
    setChecking(true);
    setMatch(null);
    setNotFound(false);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(
        trimmedQuery
      )}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        setNotFound(true);
        return;
      }

      const results = await res.json();
      if (!Array.isArray(results) || results.length === 0) {
        setNotFound(true);
        return;
      }

      const best = results[0];
      const addr = best.address || {};
      const road = [addr.road, addr.house_number].filter(Boolean).join(' ');
      const city =
        addr.city || addr.town || addr.village || addr.municipality || '';
      const province = addr.province || addr.state || '';
      const postalCode = addr.postcode || '';
      const country = addr.country || 'España';

      setMatch({
        displayName: best.display_name,
        fields: {
          street: road || trimmedQuery,
          postalCode,
          city,
          province,
          country,
        },
      });
    } catch {
      setNotFound(true);
    } finally {
      setChecking(false);
    }
  };

  if (!trimmedQuery) return null;

  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleVerify}
          disabled={checking}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-200/80 hover:bg-zinc-300/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-900 dark:text-zinc-100 transition-colors"
        >
          {checking ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <SearchCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          )}
          <span>
            {checking ? t.clients.verifyingAddress : t.clients.verifyAddressBtn}
          </span>
        </button>

        <a
          href={buildMapsHref(trimmedQuery)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>{t.clients.openMapsBtn}</span>
        </a>
      </div>

      {match && (
        <div className="p-3 rounded-lg bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 text-xs space-y-2">
          <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="font-semibold">{t.clients.addressVerifiedOk}</p>
              <p className="mt-0.5 text-emerald-700 dark:text-emerald-200/90">
                {match.displayName}
              </p>
            </div>
          </div>

          {onApplyNormalized && (
            <button
              type="button"
              onClick={() => {
                onApplyNormalized(match.fields);
                setMatch(null);
              }}
              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
            >
              {t.clients.applyNormalizedBtn}
            </button>
          )}
        </div>
      )}

      {notFound && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>{t.clients.addressNotFound}</span>
        </div>
      )}
    </div>
  );
};
