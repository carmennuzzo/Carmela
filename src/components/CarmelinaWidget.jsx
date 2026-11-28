import { useEffect, useRef, useState } from 'react';
import { Maximize2, MessageCircle, Minimize2, X } from 'lucide-react';
import CarmelinaPage from '../pages/CarmelinaPage.jsx';
import './carmelina-widget.css';

// RF-09: Carmelina raggiungibile da ogni pagina, in due formati:
// - 'grande': a tutto schermo (si apre dalla voce "Carmelina" del menu a sinistra);
// - 'piccola': riquadro in basso a destra (si apre dal pulsante in basso a destra e dai link nelle pagine).
// Il riquadro resta montato dopo la prima apertura: cambiando formato o chiudendo,
// la conversazione non si perde.
export default function CarmelinaWidget({ mode, onModeChange }) {
  const open = Boolean(mode);
  const grande = mode === 'grande';
  const [montato, setMontato] = useState(open);
  const panelRef = useRef(null);
  const fabRef = useRef(null);
  // Il pulsante torna visibile solo dopo la chiusura: il focus va spostato al render successivo.
  const chiudi = () => { onModeChange(null); setTimeout(() => fabRef.current?.focus(), 0); };

  useEffect(() => { if (open) setMontato(true); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => panelRef.current?.querySelector('.assistant-compose input')?.focus(), 50);
    const onKey = (e) => { if (e.key === 'Escape') chiudi(); };
    document.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const cambiaFormato = <button type="button" className="icon-btn" onClick={() => onModeChange(grande ? 'piccola' : 'grande')}
    aria-label={grande ? 'Riduci Carmelina' : 'Apri Carmelina a tutto schermo'} title={grande ? 'Riduci' : 'Tutto schermo'}>
    {grande ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}
  </button>;

  return <>
    {montato && <section ref={panelRef} id="carmelina-panel" className={`carmelina-panel ${grande ? 'is-full' : ''}`}
      role="dialog" aria-modal={grande || undefined} aria-label="Carmelina, assistente AI" hidden={!open}>
      <CarmelinaPage inPanel onClose={chiudi} extraActions={cambiaFormato} />
    </section>}
    {!grande && <button ref={fabRef} type="button" className={`carmelina-fab ${open ? 'is-open' : ''}`} aria-expanded={open} aria-controls="carmelina-panel"
      onClick={() => onModeChange(open ? null : 'piccola')} aria-label={open ? 'Chiudi Carmelina' : 'Chiedi a Carmelina'}>
      {open ? <X size={24}/> : <MessageCircle size={24}/>}
      {!open && <span className="carmelina-fab-label">Chiedi a Carmelina</span>}
    </button>}
  </>;
}
