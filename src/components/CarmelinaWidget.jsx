import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import CarmelinaPage from '../pages/CarmelinaPage.jsx';
import './carmelina-widget.css';

// RF-09: Carmelina sempre a portata di mano, con un pulsante in basso a destra in
// ogni pagina. Il riquadro resta montato dopo la prima apertura, così chiudendolo
// la conversazione non si perde.
export default function CarmelinaWidget({ open, onOpenChange }) {
  const [montato, setMontato] = useState(open);
  const panelRef = useRef(null);
  const fabRef = useRef(null);

  useEffect(() => { if (open) setMontato(true); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => panelRef.current?.querySelector('.assistant-compose input')?.focus(), 50);
    const onKey = (e) => { if (e.key === 'Escape') { onOpenChange(false); fabRef.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); };
  }, [open, onOpenChange]);

  return <>
    {montato && <section ref={panelRef} id="carmelina-panel" className="carmelina-panel" role="dialog" aria-label="Carmelina, assistente AI" hidden={!open}>
      <CarmelinaPage inPanel onClose={() => { onOpenChange(false); fabRef.current?.focus(); }} />
    </section>}
    <button ref={fabRef} type="button" className={`carmelina-fab ${open ? 'is-open' : ''}`} aria-expanded={open} aria-controls="carmelina-panel"
      onClick={() => onOpenChange(!open)} aria-label={open ? 'Chiudi Carmelina' : 'Chiedi a Carmelina, l’assistente AI'}>
      {open ? <X size={24}/> : <MessageCircle size={24}/>}
      {!open && <span className="carmelina-fab-label">Chiedi a Carmelina</span>}
    </button>
  </>;
}
