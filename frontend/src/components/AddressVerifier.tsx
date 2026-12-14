import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  SearchCheck,
  ExternalLink,
  Loader2,
  Check,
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
  currentStreet?: string;
  onApplyNormalized?: (fields: VerifiedAddressFields) => void;
}

interface NominatimMatch {
  displayName: string;
  fields: VerifiedAddressFields;
}

function extractAddressFields(
  addr: Record<string, string | undefined>,
  currentStreet: string
): VerifiedAddressFields {
  const roadName =
    addr.road ||
    addr.pedestrian ||
    addr.residential ||
    addr.square ||
    addr.footway ||
    '';
  const houseNumber = addr.house_number || '';

  let street = currentStreet.trim();
  if (roadName && houseNumber) {
    street = `${roadName}, ${houseNumber}`;
  } else if (roadName) {
    // Si el usuario ya escribió número/chalet/piso en el campo calle, lo conservamos
    const hasNumberOrDetail = /\d/.test(street);
    if (!street) {
      street = roadName;
    } else if (!hasNumberOrDetail) {
      street = roadName;
    }
  }

  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.suburb ||
    '';

  const province =
    addr.province ||
    addr.county ||
    addr.state_district ||
    addr.state ||
    '';

  const postalCode = addr.postcode || '';
  const country = addr.country || 'España';

  return {
    street,
    postalCode,
    city,
    province,
    country,
  };
}

export const AddressVerifier: React.FC<AddressVerifierProps> = ({
  query,
  currentStreet = '',
  onApplyNormalized,
}) => {
  const { t } = useBranding();
  const [checking, setChecking] = useState(false);
  const [match, setMatch] = useState<NominatimMatch | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [appliedToast, setAppliedToast] = useState(false);

  const trimmedQuery = query.trim();

  const handleVerify = async () => {
    if (!trimmedQuery) return;
    setChecking(true);
    setMatch(null);
    setNotFound(false);
    setAppliedToast(false);

    try {
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&accept-language=es&limit=1&q=${encodeURIComponent(
        trimmedQuery
      )}`;
      const res = await fetch(searchUrl, {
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
      let addr: Record<string, string | undefined> = best.address || {};

      // Si el primer resultado no incluye código postal, consultamos las coordenadas exactas
      if (!addr.postcode && best.lat && best.lon) {
        try {
          const revUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=es&zoom=16&lat=${encodeURIComponent(
            best.lat
          )}&lon=${encodeURIComponent(best.lon)}`;
          const revRes = await fetch(revUrl, {
            headers: { Accept: 'application/json' },
          });
          if (revRes.ok) {
            const revData = await revRes.json();
            if (revData?.address) {
              addr = { ...revData.address, ...addr, postcode: addr.postcode || revData.address.postcode };
            }
          }
        } catch {
          // Continuamos con los datos obtenidos en la búsqueda principal
        }
      }

      const fields = extractAddressFields(addr, currentStreet);

      setMatch({
        displayName: best.display_name,
        fields,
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

        {appliedToast && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="w-3.5 h-3.5" />
            {t.clients.fieldsAppliedToast}
          </span>
        )}
      </div>

      {match && (
        <div className="p-3 rounded-lg bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 text-xs space-y-2.5">
          <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div className="space-y-1 min-w-0">
              <p className="font-semibold">{t.clients.addressVerifiedOk}</p>
              <p className="text-emerald-700 dark:text-emerald-200/90">
                {match.displayName}
              </p>

              {/* Vista previa de los campos que se van a rellenar */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {match.fields.street && (
                  <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-900/80 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200">
                    {match.fields.street}
                  </span>
                )}
                {match.fields.postalCode && (
                  <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-900/80 border border-emerald-200 dark:border-emerald-800/60 font-mono text-emerald-900 dark:text-emerald-200">
                    {match.fields.postalCode}
                  </span>
                )}
                {match.fields.city && (
                  <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-900/80 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200">
                    {match.fields.city}
                  </span>
                )}
                {match.fields.province && (
                  <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-900/80 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200">
                    {match.fields.province}
                  </span>
                )}
                {match.fields.country && (
                  <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-900/80 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200">
                    {match.fields.country}
                  </span>
                )}
              </div>
            </div>
          </div>

          {onApplyNormalized && (
            <button
              type="button"
              onClick={() => {
                onApplyNormalized(match.fields);
                setMatch(null);
                setAppliedToast(true);
                setTimeout(() => setAppliedToast(false), 3000);
              }}
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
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
