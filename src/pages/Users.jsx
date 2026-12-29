import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Search, Ban, RotateCcw, Users as UsersIcon, KeyRound } from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import usePagination from '../hooks/usePagination';
import useFlash from '../hooks/useFlash';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/format';

const PAGE_SIZE = 10;
const ROLE_LABELS = { admin: 'Administrador', operador: 'Operador' };

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { flash, showFlash, clearFlash } = useFlash();
  const { user: currentUser } = useAuth();

  const [roleChange, setRoleChange] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await axios.get('/api/users');
      setUsers(response.data);
    } catch (err) {
      console.error(err);
      showFlash('error', 'Error al cargar la lista de usuarios.');
    } finally {
      setLoading(false);
    }
  }, [showFlash]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const term = search.trim().toLowerCase();
  const filteredUsers = term
    ? users.filter(u => u.username.toLowerCase().includes(term) || (u.email || '').toLowerCase().includes(term))
    : users;
  const { pageItems, paginationProps } = usePagination(filteredUsers, PAGE_SIZE);

  const handleConfirmRole = async () => {
    const { user, role } = roleChange;
    setSaving(true);
    try {
      await axios.put(`/api/users/${user.id_user}/role`, { role });
      setUsers(prev => prev.map(u => u.id_user === user.id_user ? { ...u, role } : u));
      showFlash('success', `"${user.username}" ahora tiene rol ${ROLE_LABELS[role]}.`);
    } catch (err) {
      showFlash('error', err.response?.data?.error || 'Error al actualizar el rol.');
    } finally {
      setSaving(false);
      setRoleChange(null);
    }
  };

  const handleConfirmStatus = async () => {
    const user = statusTarget;
    setSaving(true);
    try {
      const res = await axios.patch(`/api/users/${user.id_user}/status`, { is_active: !user.is_active });
      setUsers(prev => prev.map(u => u.id_user === user.id_user ? { ...u, is_active: !user.is_active } : u));
      showFlash('success', res.data.message);
    } catch (err) {
      showFlash('error', err.response?.data?.error || 'Error al actualizar el estado del usuario.');
    } finally {
      setSaving(false);
      setStatusTarget(null);
    }
  };

  const openResetModal = (u) => {
    setResetTarget(u);
    setResetEmail(u.email || '');
    setResetError('');
  };

  const handleConfirmSendReset = async () => {
    const trimmed = resetEmail.trim();
    if (!trimmed) {
      setResetError('Ingresá un correo electrónico para enviar el enlace.');
      return;
    }
    setSaving(true);
    setResetError('');
    try {
      const res = await axios.post(`/api/users/${resetTarget.id_user}/send-password-reset`, { email: trimmed });
      showFlash('success', res.data.message);
      setResetTarget(null);
      setResetEmail('');
    } catch (err) {
      setResetError(err.response?.data?.error || 'No se pudo enviar el enlace de cambio de contraseña.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Gestión de Usuarios" subtitle="Roles y accesos del personal al sistema">
      <div className="page-stack">
        {flash && <AlertMessage type={flash.type} onClose={clearFlash}>{flash.text}</AlertMessage>}

        <div className="page-toolbar">
          <div className="search-box">
            <Search size={18} color="#94a3b8" />
            <input
              type="text"
              placeholder="Buscar por usuario o email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-card">
          <table className="custom-table table-stack">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Email</th>
                <th>Alta</th>
                <th>Cuenta</th>
                <th>Acceso</th>
                <th>Rol</th>
                <th className="col-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="table-empty">Cargando usuarios...</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-empty">
                    <div className="table-empty-content">
                      <UsersIcon size={32} color="#64748b" />
                      <span>No hay usuarios que coincidan con la búsqueda.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                pageItems.map((u) => {
                  const isSelf = currentUser?.id_user === u.id_user;
                  return (
                    <tr key={u.id_user}>
                      <td className="cell-title nowrap">
                        {u.username}
                        {isSelf && <span className="cell-subtitle"> (vos)</span>}
                      </td>
                      <td data-label="Email" className={!u.email ? 'cell-muted' : undefined}>
                        {u.email || 'Sin correo'}
                      </td>
                      <td data-label="Alta" className="nowrap">{formatDate(u.created_at)}</td>
                      <td data-label="Cuenta">
                        <span className={`pill ${u.is_verified ? 'pill-active' : 'pill-warning'}`}>
                          {!u.email && u.is_verified ? 'Activa (sin correo)' : u.is_verified ? 'Verificada' : 'Sin verificar'}
                        </span>
                      </td>
                      <td data-label="Acceso">
                        <span className={`pill ${u.is_active ? 'pill-active' : 'pill-danger'}`}>
                          {u.is_active ? 'Habilitado' : 'Deshabilitado'}
                        </span>
                      </td>
                      <td data-label="Rol">
                        {isSelf ? (
                          <span className="pill pill-admin">{ROLE_LABELS[u.role] || u.role}</span>
                        ) : (
                          <select
                            className="form-control"
                            style={{ padding: '6px 10px', fontSize: '13px' }}
                            value={u.role}
                            onChange={(e) => setRoleChange({ user: u, role: e.target.value })}
                          >
                            <option value="operador">Operador</option>
                            <option value="admin">Administrador</option>
                          </select>
                        )}
                      </td>
                      <td className="col-right">
                        <div className="actions-cell">
                          <button
                            onClick={() => openResetModal(u)}
                            className="btn-action-icon"
                            title="Enviar enlace para cambiar contraseña por correo"
                          >
                            <KeyRound size={15} />
                          </button>
                          {!isSelf && (
                            u.is_active ? (
                              <button onClick={() => setStatusTarget(u)} className="btn-action-icon btn-action-cancel" title="Deshabilitar acceso">
                                <Ban size={15} />
                              </button>
                            ) : (
                              <button onClick={() => setStatusTarget(u)} className="btn-action-icon btn-action-activate" title="Habilitar acceso">
                                <RotateCcw size={15} />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          {!loading && <Pagination {...paginationProps} itemLabel="usuarios" />}
        </div>

        {roleChange && (
          <ConfirmModal
            title="Cambiar rol de usuario"
            confirmLabel="Cambiar Rol"
            loading={saving}
            onConfirm={handleConfirmRole}
            onCancel={() => setRoleChange(null)}
          >
            <p>
              ¿Cambiar el rol de <strong>{roleChange.user.username}</strong> de {ROLE_LABELS[roleChange.user.role]} a{' '}
              <strong>{ROLE_LABELS[roleChange.role]}</strong>?
            </p>
            <p className="form-hint">
              {roleChange.role === 'admin'
                ? 'Podrá gestionar usuarios, insumos, precios y stock de productos.'
                : 'Podrá operar pedidos y consultar catálogos, pero no modificar precios, stock ni usuarios.'}
            </p>
          </ConfirmModal>
        )}

        {statusTarget && (
          <ConfirmModal
            title={statusTarget.is_active ? 'Deshabilitar acceso' : 'Habilitar acceso'}
            variant={statusTarget.is_active ? 'danger' : 'primary'}
            confirmLabel={statusTarget.is_active ? 'Deshabilitar' : 'Habilitar'}
            loading={saving}
            onConfirm={handleConfirmStatus}
            onCancel={() => setStatusTarget(null)}
          >
            {statusTarget.is_active ? (
              <p>
                <strong>{statusTarget.username}</strong> no podrá iniciar sesión y su sesión actual dejará de funcionar.
                Sus registros (pedidos, movimientos) se conservan.
              </p>
            ) : (
              <p><strong>{statusTarget.username}</strong> podrá volver a iniciar sesión con su contraseña.</p>
            )}
          </ConfirmModal>
        )}
        {resetTarget && (
          <ConfirmModal
            title="Enviar enlace de cambio de contraseña"
            confirmLabel="Enviar enlace"
            loading={saving}
            onConfirm={handleConfirmSendReset}
            onCancel={() => { setResetTarget(null); setResetError(''); }}
          >
            <p>
              Ingresá el correo electrónico donde enviar el enlace para cambiar la contraseña de{' '}
              <strong>{resetTarget.username}</strong>:
            </p>
            {resetError && <AlertMessage type="error" onClose={() => setResetError('')}>{resetError}</AlertMessage>}
            <div className="form-group" style={{ marginTop: '10px', marginBottom: 0 }}>
              <label htmlFor="admin-reset-email">Correo electrónico *</label>
              <input
                id="admin-reset-email"
                type="email"
                className="form-control"
                placeholder="ejemplo@correo.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                disabled={saving}
              />
              <span className="form-hint">El enlace será válido durante 1 hora.</span>
            </div>
          </ConfirmModal>
        )}
      </div>
    </Layout>
  );
};

export default Users;
