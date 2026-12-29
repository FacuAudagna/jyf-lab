import { useState, useEffect } from 'react';
import axios from 'axios';
import { User, Lock, Save, Eye, EyeOff, ShieldCheck, Mail } from 'lucide-react';
import Layout from '../components/Layout';
import AlertMessage from '../components/AlertMessage';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/format';
import { validatePassword, PASSWORD_POLICY_MESSAGE } from '../utils/password';

const Profile = () => {
  const { user, updateUser } = useAuth();

  const [profile, setProfile] = useState(user);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Formulario 1: Nombre de usuario
  const [username, setUsername] = useState(user?.username || '');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Formulario 2: Contraseña
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Formulario 3: Solicitar enlace de cambio de contraseña por correo
  const [resetEmail, setResetEmail] = useState(user?.email || '');
  const [saveRecoveryEmail, setSaveRecoveryEmail] = useState(!user?.email);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    let active = true;
    axios.get('/api/auth/me')
      .then((res) => {
        if (!active) return;
        setProfile(res.data.user);
        setUsername(res.data.user.username || '');
        setResetEmail(res.data.user.email || '');
        setSaveRecoveryEmail(!res.data.user.email);
        updateUser(res.data.user);
      })
      .catch(() => {})
      .finally(() => { if (active) setLoadingProfile(false); });
    return () => { active = false; };
  }, [updateUser]);

  const handleSaveUsername = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const trimmed = username.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setProfileError('El nombre de usuario es obligatorio.');
      return;
    }
    if (trimmed.length > 100) {
      setProfileError('El nombre de usuario no puede superar los 100 caracteres.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await axios.put('/api/auth/profile', { username: trimmed });
      setProfile(res.data.user);
      setUsername(res.data.user.username);
      updateUser(res.data.user);
      setProfileSuccess(res.data.message || 'Nombre de usuario actualizado correctamente.');
    } catch (err) {
      setProfileError(err.response?.data?.error || 'Error al actualizar el nombre de usuario.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Completá la contraseña actual, la nueva contraseña y su confirmación.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('La nueva contraseña y su confirmación no coinciden.');
      return;
    }
    const policyErr = validatePassword(newPassword);
    if (policyErr) {
      setPasswordError(policyErr);
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('La nueva contraseña debe ser diferente a la actual.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await axios.put('/api/auth/password', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(res.data.message || 'Contraseña actualizada correctamente.');
    } catch (err) {
      setPasswordError(err.response?.data?.error || 'No se pudo actualizar la contraseña.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSendPasswordReset = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    const trimmedEmail = resetEmail.trim();
    if (!trimmedEmail) {
      setResetError('Ingresá un correo electrónico para enviar el enlace de cambio de contraseña.');
      return;
    }

    setSendingReset(true);
    try {
      const res = await axios.post('/api/auth/password-reset-link', {
        email: trimmedEmail,
        save_email: !profile?.email && saveRecoveryEmail
      });
      if (res.data.user) {
        setProfile(res.data.user);
        updateUser(res.data.user);
      }
      setResetSuccess(res.data.message || `Te enviamos un enlace para cambiar tu contraseña a ${trimmedEmail}.`);
    } catch (err) {
      setResetError(err.response?.data?.error || 'No se pudo enviar el enlace de cambio de contraseña.');
    } finally {
      setSendingReset(false);
    }
  };

  const roleLabel = profile?.role === 'admin' ? 'Administrador' : 'Operador';

  return (
    <Layout title="Mi Perfil" subtitle="Datos de tu cuenta autenticada, edición del nombre de usuario y cambio de contraseña">
      <div className="page-stack" style={{ maxWidth: '820px' }}>
        {/* Resumen de cuenta (campos de solo lectura) */}
        <div className="detail-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <ShieldCheck size={20} color="#a5b4fc" />
            <h3 style={{ margin: 0, fontSize: '16px', color: '#ffffff' }}>Información de la cuenta</h3>
          </div>

          {loadingProfile && !profile ? (
            <p className="form-hint">Cargando datos de perfil...</p>
          ) : (
            <div className="detail-grid">
              <div>
                <div className="detail-label">Correo electrónico (opcional):</div>
                <div className="detail-value" data-testid="profile-email">{profile?.email || 'Sin correo registrado'}</div>
              </div>
              <div>
                <div className="detail-label">Rol asignado (solo lectura):</div>
                <div className="detail-value">
                  <span className={`pill ${profile?.role === 'admin' ? 'pill-info' : 'pill-active'}`}>
                    {roleLabel}
                  </span>
                </div>
              </div>
              <div>
                <div className="detail-label">Vigencia de cuenta (solo lectura):</div>
                <div className="detail-value">
                  <span className={`pill ${profile?.is_active !== false ? 'pill-active' : 'pill-inactive'}`}>
                    {profile?.is_active !== false ? 'Habilitada' : 'Deshabilitada'}
                  </span>
                </div>
              </div>
              <div>
                <div className="detail-label">Fecha de alta:</div>
                <div className="detail-value">{profile?.created_at ? formatDateTime(profile.created_at) : '—'}</div>
              </div>
            </div>
          )}

          <p className="form-hint" style={{ marginTop: '12px', marginBottom: 0 }}>
            El correo electrónico, el rol y el estado de la cuenta son de solo lectura. Si necesitás cambiar tu rol o estado de acceso, consultá a un administrador.
          </p>
        </div>

        {/* Formulario 1: Nombre de usuario */}
        <div className="detail-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <User size={20} color="#c084fc" />
            <h3 style={{ margin: 0, fontSize: '16px', color: '#ffffff' }}>Nombre de usuario</h3>
          </div>

          <form onSubmit={handleSaveUsername} noValidate>
            <AlertMessage type="error" onClose={() => setProfileError('')}>{profileError}</AlertMessage>
            <AlertMessage type="success" onClose={() => setProfileSuccess('')}>{profileSuccess}</AlertMessage>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="profile-username">Nombre de usuario *</label>
                <input
                  id="profile-username"
                  type="text"
                  className="form-control"
                  maxLength={100}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <span className="form-hint">Se muestra en la cabecera y en el historial de acciones del taller.</span>
              </div>

              <div className="form-group">
                <label htmlFor="profile-email-readonly">Correo electrónico</label>
                <input
                  id="profile-email-readonly"
                  type="email"
                  className="form-control"
                  value={profile?.email || ''}
                  placeholder="Sin correo registrado"
                  readOnly
                  disabled
                  aria-readonly="true"
                />
                <span className="form-hint">Ingresás al sistema con tu nombre de usuario. El correo es opcional.</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button type="submit" className="btn-primary" disabled={savingProfile}>
                <Save size={16} />
                {savingProfile ? 'Guardando...' : 'Guardar nombre'}
              </button>
            </div>
          </form>
        </div>

        {/* Formulario 2: Cambio de contraseña */}
        <div className="detail-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Lock size={20} color="#f472b6" />
            <h3 style={{ margin: 0, fontSize: '16px', color: '#ffffff' }}>Cambiar contraseña</h3>
          </div>

          <form onSubmit={handleSavePassword} noValidate>
            <AlertMessage type="error" onClose={() => setPasswordError('')}>{passwordError}</AlertMessage>
            <AlertMessage type="success" onClose={() => setPasswordSuccess('')}>{passwordSuccess}</AlertMessage>

            <div className="form-group">
              <label htmlFor="profile-current-password">Contraseña actual *</label>
              <div style={{ position: 'relative', width: '100%' }}>
                <input
                  id="profile-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  className="form-control"
                  style={{ width: '100%', paddingRight: '42px', boxSizing: 'border-box' }}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(v => !v)}
                  title={showCurrent ? 'Ocultar' : 'Mostrar'}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="profile-new-password">Nueva contraseña *</label>
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    id="profile-new-password"
                    type={showNew ? 'text' : 'password'}
                    className="form-control"
                    style={{ width: '100%', paddingRight: '42px', boxSizing: 'border-box' }}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(v => !v)}
                    title={showNew ? 'Ocultar' : 'Mostrar'}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="profile-confirm-password">Confirmar nueva contraseña *</label>
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    id="profile-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    className="form-control"
                    style={{ width: '100%', paddingRight: '42px', boxSizing: 'border-box' }}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(v => !v)}
                    title={showConfirm ? 'Ocultar' : 'Mostrar'}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <p className="form-hint">{PASSWORD_POLICY_MESSAGE} Al actualizarla, cualquier enlace de recuperación anterior queda invalidado.</p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button type="submit" className="btn-primary" disabled={savingPassword}>
                <Lock size={16} />
                {savingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>
        </div>

        {/* Formulario 3: Cambiar contraseña por correo electrónico */}
        <div className="detail-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Mail size={20} color="#38bdf8" />
            <h3 style={{ margin: 0, fontSize: '16px', color: '#ffffff' }}>Enviar enlace de cambio de contraseña por correo</h3>
          </div>

          <p className="form-hint" style={{ marginTop: 0, marginBottom: '14px' }}>
            Si preferís cambiar tu contraseña mediante un enlace seguro (o no recordás la actual), ingresá un correo electrónico donde recibir las instrucciones.
          </p>

          <form onSubmit={handleSendPasswordReset} noValidate>
            <AlertMessage type="error" onClose={() => setResetError('')}>{resetError}</AlertMessage>
            <AlertMessage type="success" onClose={() => setResetSuccess('')}>{resetSuccess}</AlertMessage>

            <div className="form-group">
              <label htmlFor="profile-reset-email">Correo electrónico destino *</label>
              <input
                id="profile-reset-email"
                type="email"
                className="form-control"
                placeholder="ejemplo@correo.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                disabled={sendingReset}
              />
            </div>

            {!profile?.email && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#cbd5e1', marginBottom: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={saveRecoveryEmail}
                  onChange={(e) => setSaveRecoveryEmail(e.target.checked)}
                  disabled={sendingReset}
                />
                Guardar este correo en mi cuenta para futuras recuperaciones
              </label>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button type="submit" className="btn-primary" disabled={sendingReset}>
                <Mail size={16} />
                {sendingReset ? 'Enviando...' : 'Enviar enlace por correo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
};

export default Profile;
