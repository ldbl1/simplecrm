import React from 'react';
import { History } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AuditFields } from '../types/crm';

interface AuditInfoProps {
  record: AuditFields;
  compact?: boolean;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Visible ÚNICAMENTE para usuarios con rol Administrador.
 */
export const AuditInfo: React.FC<AuditInfoProps> = ({ record, compact = false }) => {
  const { user } = useAuth();
  if (!user?.isAdmin) return null;

  if (!record.createdByEmail && !record.updatedByEmail && !record.updatedAt) {
    return null;
  }

  return (
    <div
      className={`no-print flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 ${
        compact ? 'mt-1' : 'pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70'
      }`}
    >
      <span className="inline-flex items-center gap-1 font-medium text-zinc-600 dark:text-zinc-300">
        <History className="w-3 h-3" />
        <span>Auditoría:</span>
      </span>
      {record.createdByEmail && (
        <span>
          Creado por <strong>{record.createdByEmail}</strong>
        </span>
      )}
      {record.updatedByEmail && (
        <span>
          · Última mod.: <strong>{record.updatedByEmail}</strong>
        </span>
      )}
      {record.updatedAt && (
        <span>({formatDateTime(record.updatedAt)})</span>
      )}
    </div>
  );
};
