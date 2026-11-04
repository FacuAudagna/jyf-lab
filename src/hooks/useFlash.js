import { useState, useEffect, useCallback } from 'react';

// Mensaje de página que se oculta solo; los errores quedan hasta que el usuario los cierre
const useFlash = (duration = 5000) => {
  const [flash, setFlash] = useState(null);

  useEffect(() => {
    if (!flash || flash.type === 'error') return undefined;
    const timer = setTimeout(() => setFlash(null), flash.duration ?? duration);
    return () => clearTimeout(timer);
  }, [flash, duration]);

  const showFlash = useCallback((type, text, customDuration) => {
    setFlash({ type, text, duration: customDuration });
  }, []);

  const clearFlash = useCallback(() => setFlash(null), []);

  return { flash, showFlash, clearFlash };
};

export default useFlash;
