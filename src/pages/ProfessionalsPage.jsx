import { useState } from 'react';
import { ArrowRight, MapPin, Search, ShieldAlert, UsersRound } from 'lucide-react';
import { demoProfessionals } from '../lib/demoData.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

// TEAM 4: directory is an explicitly fictional teaser; real verified profiles to be implemented later.
export default function ProfessionalsPage() {
  const [filter,setFilter] = useState('');
  const matches = demoProfessionals.filter(p => [p.name,p.category,p.location].join(' ').toLowerCase().includes(filter.toLowerCase()));
  return <div className="screen-enter"><PageHeader eyebrow="QUANDO SERVE UNA MANO IN PIÙ" title="Trova supporto" description="In futuro, uno spazio per incontrare professionisti e risorse utili."/>
    <div className="inline-banner"><ShieldAlert size={18}/><span>Questi sono <strong>profili di esempio</strong>, non professionisti verificati o prenotabili.</span></div>
    <div className="directory-search"><Search size={19}/><input aria-label="Cerca professionisti" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Cerca per professione o città"/></div>
    {matches.length ? <div className="directory-grid">{matches.map((person,i)=><article className="directory-card" key={person.id}><span className={`directory-avatar avatar-shade-${i%4}`}>{person.initials}</span><span className="eyebrow">PROFILO DIMOSTRATIVO</span><h2>{person.name}</h2><p className="directory-specialty">{person.category}</p><p className="directory-location"><MapPin size={16}/>{person.location}</p><div className="directory-card-footer"><button type="button" className="btn btn-outline btn-block" disabled>Contatto non disponibile <ArrowRight size={16}/></button></div></article>)}</div> : <div className="panel"><EmptyState icon={UsersRound} title="Nessun risultato" description="Prova una città o una professione diversa."/></div>}
  </div>;
}
