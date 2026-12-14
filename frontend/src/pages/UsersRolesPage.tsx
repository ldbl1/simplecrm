import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Shield,
  Pencil,
  Trash2,
  Plus,
  Download,
  Lock,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { AuditInfo } from '../components/AuditInfo';
import { downloadCsv } from '../utils/csv';
import { getThemedSwal } from '../utils/swal';
import type {
  ActionKey,
  PermissionsMap,
  ResourceKey,
  RoleItem,
  UserItem,
} from '../types/crm';

const RESOURCE_LABELS: { key: ResourceKey; label: string }[] = [
  { key: 'clients', label: 'Clientes' },
  { key: 'contacts', label: 'Contactos de clientes' },
  { key: 'addresses', label: 'Direcciones de clientes' },
  { key: 'products', label: 'Productos y servicios' },
  { key: 'quotes', label: 'Presupuestos' },
  { key: 'invoices', label: 'Facturas' },
  { key: 'companies', label: 'Empresas emisoras' },
  { key: 'settings', label: 'Configuración y catálogos' },
  { key: 'users', label: 'Usuarios y roles' },
];

const emptyPermissions: PermissionsMap = {
  clients: { view: true, edit: false, delete: false, exportCsv: false },
  contacts: { view: true, edit: false, delete: false, exportCsv: false },
  addresses: { view: true, edit: false, delete: false, exportCsv: false },
  products: { view: true, edit: false, delete: false, exportCsv: false },
  quotes: { view: true, edit: false, delete: false, exportCsv: false },
  invoices: { view: true, edit: false, delete: false, exportCsv: false },
  companies: { view: true, edit: false, delete: false, exportCsv: false },
  settings: { view: false, edit: false, delete: false, exportCsv: false },
  users: { view: false, edit: false, delete: false, exportCsv: false },
};

export const UsersRolesPage: React.FC = () => {
  const { user: currentUser, can } = useAuth();
  const { fullWidth } = useBranding();

  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [userFormMode, setUserFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userRoleId, setUserRoleId] = useState('');
  const [userActive, setUserActive] = useState(true);
  const [userError, setUserError] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);

  const [roleFormMode, setRoleFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [rolePermissions, setRolePermissions] = useState<PermissionsMap>(emptyPermissions);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [savingRole, setSavingRole] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        fetch('/api/users'),
        fetch('/api/roles'),
      ]);
      if (uRes.ok) setUsers(await uRes.json());
      if (rRes.ok) setRoles(await rRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreateUser = () => {
    setEditingUser(null);
    setUserEmail('');
    setUserPassword('');
    setUserRoleId(roles[0]?.id ?? '');
    setUserActive(true);
    setUserError(null);
    setUserFormMode('create');
  };

  const openEditUser = (u: UserItem) => {
    setEditingUser(u);
    setUserEmail(u.email);
    setUserPassword('');
    setUserRoleId(u.roleId);
    setUserActive(u.active);
    setUserError(null);
    setUserFormMode('edit');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setUserError(null);

    try {
      const url = editingUser ? `/api/users/${editingUser.id}` : '/api/users';
      const method = editingUser ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          password: userPassword ? userPassword : undefined,
          roleId: userRoleId,
          active: userActive,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUserError(data.error ?? 'Error al guardar usuario');
        return;
      }

      setUserFormMode('list');
      setEditingUser(null);
      await loadAll();
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (u: UserItem) => {
    const swal = getThemedSwal();
    const confirm = await swal.fire({
      icon: 'warning',
      title: `¿Eliminar usuario ${u.email}?`,
      text: 'El usuario perderá el acceso inmediatamente.',
      showCancelButton: true,
      confirmButtonText: 'Eliminar usuario',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
    });
    if (!confirm.isConfirmed) return;

    const res = await fetch(`/api/users/${u.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      await swal.fire({ icon: 'error', title: data.error ?? 'No se pudo eliminar' });
      return;
    }
    await loadAll();
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDescription('');
    setRolePermissions(JSON.parse(JSON.stringify(emptyPermissions)));
    setRoleError(null);
    setRoleFormMode('create');
  };

  const openEditRole = (r: RoleItem) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRoleDescription(r.description ?? '');
    setRolePermissions(JSON.parse(JSON.stringify(r.permissions)));
    setRoleError(null);
    setRoleFormMode('edit');
  };

  const togglePermission = (resource: ResourceKey, action: ActionKey) => {
    setRolePermissions((prev) => {
      const current = prev[resource];
      const nextVal = !current[action];
      const autoView = nextVal && (action === 'edit' ? true : action === 'delete');
      return {
        ...prev,
        [resource]: {
          ...current,
          [action]: nextVal,
          ...(autoView ? { view: true } : {}),
        },
      };
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRole(true);
    setRoleError(null);

    try {
      const url = editingRole ? `/api/roles/${editingRole.id}` : '/api/roles';
      const method = editingRole ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roleName,
          description: roleDescription,
          permissions: rolePermissions,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRoleError(data.error ?? 'Error al guardar el rol');
        return;
      }

      setRoleFormMode('list');
      setEditingRole(null);
      await loadAll();
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (r: RoleItem) => {
    const swal = getThemedSwal();
    const confirm = await swal.fire({
      icon: 'warning',
      title: `¿Eliminar rol "${r.name}"?`,
      showCancelButton: true,
      confirmButtonText: 'Eliminar rol',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
    });
    if (!confirm.isConfirmed) return;

    const res = await fetch(`/api/roles/${r.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      await swal.fire({ icon: 'error', title: data.error ?? 'No se pudo eliminar' });
      return;
    }
    await loadAll();
  };

  const handleExportUsersCsv = () => {
    downloadCsv(
      'usuarios',
      ['Correo', 'Rol', 'Activo', 'Creado por', 'Modificado por'],
      users.map((u) => [
        u.email,
        u.role.name,
        u.active ? 'Sí' : 'No',
        u.createdByEmail ?? '',
        u.updatedByEmail ?? '',
      ])
    );
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500">
        Cargando usuarios y roles...
      </div>
    );
  }

  return (
    <div className={`${fullWidth ? 'w-full' : 'max-w-5xl'} space-y-8`}>
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Usuarios y Roles
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
          Gestiona las cuentas de acceso (correo y contraseña) y configura los permisos de cada rol.
        </p>
      </div>

      {/* SECCIÓN 1: USUARIOS */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Usuarios del sistema ({users.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {can('users', 'exportCsv') && (
              <button
                type="button"
                onClick={handleExportUsersCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Download className="w-4 h-4" />
                <span>Exportar CSV</span>
              </button>
            )}

            {can('users', 'edit') && userFormMode === 'list' && (
              <button
                type="button"
                onClick={openCreateUser}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs sm:text-sm font-medium text-white"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo usuario</span>
              </button>
            )}
          </div>
        </div>

        {userFormMode !== 'list' ? (
          <form
            onSubmit={handleSaveUser}
            className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-4"
          >
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {userFormMode === 'edit' ? 'Editar usuario' : 'Nuevo usuario'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="usuario@empresa.com"
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {userFormMode === 'edit'
                    ? 'Nueva contraseña (dejar vacío para mantener)'
                    : 'Contraseña *'}
                </label>
                <input
                  type="password"
                  required={userFormMode === 'create'}
                  minLength={4}
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Rol asignado *
                </label>
                <select
                  required
                  value={userRoleId}
                  onChange={(e) => setUserRoleId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {userFormMode === 'edit' && (
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={userActive}
                  onChange={(e) => setUserActive(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span>Usuario activo</span>
              </label>
            )}

            {userError && (
              <p className="text-sm text-red-600 dark:text-red-400">{userError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserFormMode('list')}
                className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
              >
                {savingUser ? 'Guardando...' : 'Guardar usuario'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2.5">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-zinc-50/70 dark:bg-zinc-950/50 border border-zinc-200 dark:border-zinc-800"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                      {u.email}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        u.role.isSystemAdmin
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
                      }`}
                    >
                      {u.role.name}
                    </span>
                    {!u.active && (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                        Inactivo
                      </span>
                    )}
                  </div>
                  <AuditInfo record={u} compact />
                </div>

                <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                  {can('users', 'edit') && (
                    <button
                      type="button"
                      onClick={() => openEditUser(u)}
                      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                  {can('users', 'delete') && currentUser?.id !== u.id && (
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(u)}
                      className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECCIÓN 2: ROLES Y MATRIZ DE PERMISOS */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Roles y permisos ({roles.length})
            </h2>
          </div>

          {can('users', 'edit') && roleFormMode === 'list' && (
            <button
              type="button"
              onClick={openCreateRole}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs sm:text-sm font-medium text-white"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo rol</span>
            </button>
          )}
        </div>

        {roleFormMode !== 'list' ? (
          <form
            onSubmit={handleSaveRole}
            className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-4"
          >
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {roleFormMode === 'edit' ? `Editar rol: ${editingRole?.name}` : 'Crear nuevo rol'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Nombre del rol *
                </label>
                <input
                  type="text"
                  required
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="Ej. Comercial, Contabilidad, Consulta..."
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Descripción (opcional)
                </label>
                <input
                  type="text"
                  value={roleDescription}
                  onChange={(e) => setRoleDescription(e.target.value)}
                  placeholder="Breve resumen del alcance de este rol..."
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>
            </div>

            <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-xs font-semibold uppercase text-zinc-500">
                      <th className="py-2.5 px-3.5">Módulo / Registro</th>
                      <th className="py-2.5 px-3 text-center">Ver</th>
                      <th className="py-2.5 px-3 text-center">Crear / Editar</th>
                      <th className="py-2.5 px-3 text-center">Eliminar</th>
                      <th className="py-2.5 px-3 text-center">Exportar CSV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {RESOURCE_LABELS.map(({ key, label }) => {
                      const perm = rolePermissions[key];
                      return (
                        <tr key={key}>
                          <td className="py-2.5 px-3.5 font-medium text-zinc-800 dark:text-zinc-200">
                            {label}
                          </td>
                          {(['view', 'edit', 'delete', 'exportCsv'] as ActionKey[]).map(
                            (action) => (
                              <td key={action} className="py-2.5 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(perm?.[action])}
                                  onChange={() => togglePermission(key, action)}
                                  className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                              </td>
                            )
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {roleError && (
              <p className="text-sm text-red-600 dark:text-red-400">{roleError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleFormMode('list')}
                className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingRole}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
              >
                {savingRole ? 'Guardando...' : 'Guardar rol'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2.5">
            {roles.map((r) => (
              <div
                key={r.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-zinc-50/70 dark:bg-zinc-950/50 border border-zinc-200 dark:border-zinc-800"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                      {r.name}
                    </span>
                    {r.isSystemAdmin && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300">
                        <Check className="w-3 h-3" />
                        Acceso total y auditoría
                      </span>
                    )}
                    {r.isSystemOperator && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                        <Lock className="w-3 h-3" />
                        Rol base
                      </span>
                    )}
                    <span className="text-xs text-zinc-500">
                      · {r._count?.users ?? 0} usuarios
                    </span>
                  </div>
                  {r.description && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {r.description}
                    </p>
                  )}
                  <AuditInfo record={r} compact />
                </div>

                <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                  {can('users', 'edit') && !r.isSystemAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditRole(r)}
                      title="Editar permisos del rol"
                      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                  {can('users', 'delete') && !r.isSystemAdmin && !r.isSystemOperator && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRole(r)}
                      title="Eliminar rol"
                      className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
