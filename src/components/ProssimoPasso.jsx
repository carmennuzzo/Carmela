import { ArrowRight } from 'lucide-react';
import { usePercorso } from '../context/PercorsoContext.jsx';
import { PASSI } from '../lib/percorso.js';
import '../pages/percorso.css';

// RNF-32: "prossimo passo" sempre in vista finché il percorso guidato non è completo.
export default function ProssimoPasso({ navigate }) {
  const { attivo, stato, vaiAlPasso } = usePercorso();
  if (!attivo || stato.completo || !stato.prossimo) return null;
  const { prossimo } = stato;
  const indice = PASSI.findIndex((p) => p.id === prossimo.id);
  return <section className="panel home-next-step" aria-labelledby="prossimo-passo-titolo">
    <div>
      <span className="eyebrow">IL TUO PROSSIMO PASSO</span>
      <h2 id="prossimo-passo-titolo">{prossimo.domanda}</h2>
      <p>{prossimo.spiegazione}</p>
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={stato.totale} aria-valuenow={stato.fatti} aria-label={`${stato.fatti} passi completati su ${stato.totale}`}>
        <span style={{ width: `${(stato.fatti / stato.totale) * 100}%` }} />
      </div>
      <small>{stato.fatti} di {stato.totale} passi completati{prossimo.saltato ? ' · questo passo l’avevi saltato' : ''}</small>
    </div>
    <button type="button" className="btn btn-primary" onClick={() => { vaiAlPasso(indice); navigate('percorso'); }}>
      {stato.fatti ? 'Continua' : 'Inizia'} <ArrowRight size={16}/>
    </button>
  </section>;
}
