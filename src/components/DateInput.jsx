import { useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';

// Campo de fecha con formato fijo DD/MM/AAAA, independiente del idioma del navegador.
// Recibe y emite fechas ISO (YYYY-MM-DD, o '' si está vacía o incompleta), igual que un input type="date".

const isoToText = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

// "DD/MM/AAAA" válido -> ISO; incompleto o inexistente -> null
const textToIso = (text) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1900 || date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
};

// Arma DD/MM/AAAA a partir de lo tipeado; las barras se agregan solas al escribir, no al borrar
const normalizeTyped = (raw, adding) => {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw.trim());
  if (parts) return `${parts[1].padStart(2, '0')}/${parts[2].padStart(2, '0')}/${parts[3]}`;
  const d = raw.replace(/\D/g, '').slice(0, 8);
  let out = d.slice(0, 2);
  if (d.length > 2 || (adding && d.length === 2)) out += `/${d.slice(2, 4)}`;
  if (d.length > 4 || (adding && d.length === 4)) out += `/${d.slice(4, 8)}`;
  return out;
};

const DateInput = ({ id, value, onChange, className = 'form-control', invalid = false, describedBy, label }) => {
  const [text, setText] = useState(() => isoToText(value));
  const [syncedValue, setSyncedValue] = useState(value);
  const [touched, setTouched] = useState(false);
  const pickerRef = useRef(null);

  // Si la fecha cambia desde afuera (reinicio de filtros, apertura de otro pedido), se refleja en el texto
  if (value !== syncedValue) {
    setSyncedValue(value);
    if ((textToIso(text) || '') !== (value || '')) {
      setText(isoToText(value));
      setTouched(false);
    }
  }

  const emit = (nextText) => {
    const iso = nextText === '' ? '' : textToIso(nextText) || '';
    setSyncedValue(iso);
    if (iso !== (value || '')) onChange(iso);
  };

  const handleChange = (e) => {
    const next = normalizeTyped(e.target.value, e.target.value.length > text.length);
    setText(next);
    emit(next);
  };

  const handlePicked = (e) => {
    const next = isoToText(e.target.value);
    setText(next);
    setTouched(false);
    emit(next);
  };

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker) return;
    picker.value = value || '';
    try {
      picker.showPicker();
    } catch {
      picker.focus();
    }
  };

  const ownError = text && !textToIso(text)
    ? (text.length === 10 ? 'La fecha no existe.' : touched ? 'Completá la fecha con el formato DD/MM/AAAA.' : '')
    : '';
  const errorId = `${id}-format-error`;
  const describedIds = [describedBy, ownError ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="date-input">
      <div className="date-input-row">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="DD/MM/AAAA"
          maxLength={10}
          className={`${className}${invalid || ownError ? ' input-error' : ''}`}
          value={text}
          onChange={handleChange}
          onBlur={() => setTouched(true)}
          aria-invalid={Boolean(invalid || ownError)}
          aria-describedby={describedIds}
        />
        <button type="button" className="date-input-btn" onClick={openPicker} aria-label={`Abrir calendario${label ? ` de ${label}` : ''}`} title="Abrir calendario">
          <CalendarDays size={16} />
        </button>
        <input
          ref={pickerRef}
          type="date"
          className="date-input-native"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handlePicked}
        />
      </div>
      {ownError && <span id={errorId} className="field-error">{ownError}</span>}
    </div>
  );
};

export default DateInput;
