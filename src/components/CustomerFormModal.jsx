import { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Save, Search } from 'lucide-react';
import AlertMessage from './AlertMessage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cleanSpaces = (v) => String(v || '').trim().replace(/\s+/g, ' ');

// Formulario reutilizable de Cliente (HU12 / HT-01), compartido entre Clientes y Alta Rápida en Pedidos.
const CustomerFormModal = ({
  mode = 'create',
  initialCustomer = null,
  quickMode = false,
  productsCatalog = [],
  zIndex = 1000,
  onClose,
  onSaved
}) => {
  const isEdit = mode === 'edit' && Boolean(initialCustomer);

  const [name, setName] = useState(initialCustomer?.name || '');
  const [lastName, setLastName] = useState(initialCustomer?.last_name || '');
  const [phone, setPhone] = useState(initialCustomer?.phone || '');
  const [email, setEmail] = useState(initialCustomer?.email || '');
  const [favoriteProducts, setFavoriteProducts] = useState(() => {
    const raw = initialCustomer?.preferences?.favorite_products;
    return Array.isArray(raw) ? raw.map(Number).filter(n => Number.isInteger(n) && n > 0) : [];
  });
  const [notes, setNotes] = useState(initialCustomer?.preferences?.notes || '');
  const [productQuery, setProductQuery] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Sincronizar si cambia el cliente editado
  useEffect(() => {
    setName(initialCustomer?.name || '');
    setLastName(initialCustomer?.last_name || '');
    setPhone(initialCustomer?.phone || '');
    setEmail(initialCustomer?.email || '');
    const raw = initialCustomer?.preferences?.favorite_products;
    setFavoriteProducts(Array.isArray(raw) ? raw.map(Number).filter(n => Number.isInteger(n) && n > 0) : []);
    setNotes(initialCustomer?.preferences?.notes || '');
    setProductQuery('');
    setError('');
  }, [initialCustomer, mode]);

  const nameChanged = isEdit && (
    cleanSpaces(name) !== cleanSpaces(initialCustomer?.name)
    || cleanSpaces(lastName) !== cleanSpaces(initialCustomer?.last_name)
  );

  // Productos disponibles en selector: todos los activos + los inactivos que ya figuraban en preferencias históricas
  const selectedSet = new Set(favoriteProducts);
  const availableProducts = productsCatalog.filter(p => p.is_active || selectedSet.has(p.id_product));
  const filteredProducts = productQuery.trim()
    ? availableProducts.filter(p => p.name.toLowerCase().includes(productQuery.trim().toLowerCase()))
    : availableProducts;

  const toggleProduct = (idProduct) => {
    setFavoriteProducts(prev => (
      prev.includes(idProduct) ? prev.filter(id => id !== idProduct) : [...prev, idProduct]
    ));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = cleanSpaces(name);
    const cleanLast = cleanSpaces(lastName);
    const cleanPhone = cleanSpaces(phone);
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanName) {
      setError('El nombre o razón social del cliente es obligatorio.');
      return;
    }
    if (cleanName.length > 100) {
      setError('El nombre o razón social no puede superar los 100 caracteres.');
      return;
    }
    if (cleanLast.length > 100) {
      setError('El apellido no puede superar los 100 caracteres.');
      return;
    }
    if (!cleanPhone) {
      setError('El teléfono es obligatorio.');
      return;
    }
    if (cleanPhone.length > 20) {
      setError('El teléfono no puede superar los 20 caracteres.');
      return;
    }
    if (cleanEmail && !EMAIL_PATTERN.test(cleanEmail)) {
      setError('El correo electrónico no tiene un formato válido.');
      return;
    }
    if (notes.trim().length > 500) {
      setError('Las notas de preferencias no pueden superar los 500 caracteres.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        name: cleanName,
        last_name: cleanLast,
        phone: cleanPhone,
        email: cleanEmail || ''
      };
      if (!quickMode) {
        payload.preferences = {
          favorite_products: favoriteProducts,
          notes: notes.trim()
        };
      }
      const res = isEdit
        ? await axios.put(`/api/customers/${initialCustomer.id_customer}`, payload)
        : await axios.post('/api/customers', payload);
      onSaved(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar los datos del cliente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex }}>
      <div className={`modal-content ${quickMode ? 'modal-sm' : ''}`} style={quickMode ? undefined : { maxWidth: '640px' }}>
        <div className="modal-header">
          <h3 className="modal-title">
            {isEdit ? `Editar Cliente: ${initialCustomer.name}` : (quickMode ? 'Alta Rápida de Cliente' : 'Nuevo Cliente')}
          </h3>
          <button type="button" onClick={onClose} className="close-btn" title="Cerrar" disabled={saving}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <AlertMessage type="error">{error}</AlertMessage>

            {nameChanged && (
              <AlertMessage type="warning">
                <strong>Aviso sobre comprobantes reemitidos:</strong> al confirmar el cambio de nombre, los comprobantes PDF que se vuelvan a descargar mostrarán el dato de contacto actualizado. Los archivos ya descargados y los precios históricos de las órdenes se mantienen intactos.
              </AlertMessage>
            )}

            <div className={quickMode ? undefined : 'form-row'}>
              <div className="form-group">
                <label htmlFor="customer-name">Nombre / Razón Social *</label>
                <input
                  id="customer-name"
                  type="text"
                  className="form-control"
                  maxLength={100}
                  placeholder="Ej: Estudio Creativo o María"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="customer-lastname">Apellido (opcional)</label>
                <input
                  id="customer-lastname"
                  type="text"
                  className="form-control"
                  maxLength={100}
                  placeholder="Ej: González"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>

            <div className={quickMode ? undefined : 'form-row'}>
              <div className="form-group">
                <label htmlFor="customer-phone">Teléfono de Contacto *</label>
                <input
                  id="customer-phone"
                  type="text"
                  className="form-control"
                  maxLength={20}
                  placeholder="Ej: +54 9 351 456-7890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <span className="form-hint">Se admiten teléfonos compartidos entre contactos o empresas.</span>
              </div>

              <div className="form-group">
                <label htmlFor="customer-email">Correo Electrónico (opcional)</label>
                <input
                  id="customer-email"
                  type="email"
                  className="form-control"
                  maxLength={150}
                  placeholder="Ej: contacto@estudiocreativo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <span className="form-hint">Si se indica, debe ser único entre clientes.</span>
              </div>
            </div>

            {!quickMode && (
              <>
                <div className="form-group">
                  <label htmlFor="customer-pref-search">Productos de interés (preferencias declaradas)</label>
                  <div className="product-search" style={{ marginBottom: '8px' }}>
                    <Search size={15} color="#94a3b8" aria-hidden="true" />
                    <input
                      id="customer-pref-search"
                      type="search"
                      className="form-control"
                      placeholder="Filtrar productos del catálogo..."
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                    />
                  </div>
                  <div className="customer-pref-list">
                    {filteredProducts.length === 0 ? (
                      <span className="form-hint">No hay productos que coincidan.</span>
                    ) : (
                      filteredProducts.map(prod => {
                        const checked = selectedSet.has(prod.id_product);
                        return (
                          <label key={prod.id_product} className={`customer-pref-item${checked ? ' is-selected' : ''}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleProduct(prod.id_product)}
                            />
                            <span>
                              {prod.name}
                              {!prod.is_active && <span className="stock-tag stock-tag-review" style={{ marginLeft: '6px' }}>Inactivo</span>}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                  <span className="form-hint">
                    Preferencias declaradas del cliente (separadas de sus compras efectivamente entregadas).
                  </span>
                </div>

                <div className="form-group">
                  <label htmlFor="customer-pref-notes">Notas de preferencias (opcional)</label>
                  <textarea
                    id="customer-pref-notes"
                    className="form-control"
                    rows="2"
                    maxLength={500}
                    placeholder="Ej: Prefiere terminación mate y entregas por la tarde..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn-secondary" disabled={saving}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? 'Guardando...' : (isEdit ? 'Guardar Cambios' : 'Registrar Cliente')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomerFormModal;
