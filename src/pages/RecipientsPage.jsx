import { useState } from 'react';
import { ArrowRight, CalendarDays, Heart, LockKeyhole, Plus, ShieldAlert, UserRound } from 'lucide-react';
import { useCareData } from '../context/CareDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import { REGIONI } from '../../api/_lib/regioni.js';

const FORM_VUOTO = { nickname: '', relationship: '', regione: '', anno_nascita: '' };
const etaDa = (anno) => (anno ? `${new Date().getFullYear() - anno} anni circa` : 'Non indicata');

// TEAM 1 UI. TEAM 2 owns persistence and permissions in CareDataContext.
// No clinical data until the dedicated encrypted backend exists.
export default function RecipientsPage({ navigate }) {
  const { recipients, tasks, addRecipient } = useCareData();
  const [selectedId, setSelectedId] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(FORM_VUOTO);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selected = recipients.find(r => r.id === selectedId) || recipients[0];
  const activities = selected ? tasks.filter(t => t.recipient_id === selected.id) : [];
  const remaining = activities.filter(t => !t.done).sort((a,b) => new Date(a.due_at)-new Date(b.due_at));
  async function submit(e) { e.preventDefault(); setBusy(true); setError(''); try { const person = await addRecipient(form); setSelectedId(person.id); setForm(FORM_VUOTO); setOpen(false); } catch(e) {setError(e.message || 'Salvataggio non riuscito.');} finally {setBusy(false);} }
  return <div className="screen-enter">
    <PageHeader eyebrow="LE PERSONE AL CENTRO" title="I tuoi assistiti" description="Uno spazio dedicato a chi accompagni ogni giorno." action={<button className="btn btn-primary" type="button" onClick={()=>setOpen(true)}><Plus size={17}/> Aggiungi assistito</button>}/>
    {recipients.length === 0 ? <div className="panel"><EmptyState icon={Heart} title="Da chi iniziamo?" description="Aggiungi un soprannome e la relazione con la persona assistita." action={<button className="btn btn-primary" onClick={()=>setOpen(true)}>Aggiungi assistito <Plus size={16}/></button>}/></div> : <div className="recipient-layout">
      <aside className="panel recipient-selector"><div className="panel-heading"><h2>Le tue persone</h2><span className="count-pill">{recipients.length}</span></div><div className="recipient-selector-list">{recipients.map((p,i)=><button type="button" key={p.id} onClick={()=>setSelectedId(p.id)} className={`recipient-choice ${selected?.id === p.id ? 'chosen' : ''}`}><span className={`letter-avatar avatar-shade-${i%4}`}>{p.nickname?.charAt(0).toUpperCase()}</span><span><strong>{p.nickname}</strong><small>{p.relationship || 'Assistito'}</small></span><ArrowRight size={16}/></button>)}</div><button className="text-link" onClick={()=>setOpen(true)}><Plus size={15}/> Aggiungi persona</button></aside>
      <div className="recipient-content"><div className="panel recipient-profile"><div className="recipient-profile-top"><span className="profile-heart-avatar"><Heart size={32} strokeWidth={1.45}/></span><div className="profile-heading"><span className="eyebrow">PROFILO ORGANIZZATIVO</span><h2>{selected.nickname}</h2><p>{selected.relationship || 'Assistito'}</p></div><span className="subtle-pill">Profilo base</span></div><div className="profile-description">In questo spazio puoi organizzare le attività relative a {selected.nickname}. Le informazioni cliniche saranno disponibili solo dopo l'implementazione della protezione dedicata.</div><div className="profile-facts"><div><span>Relazione</span><strong>{selected.relationship || 'Non specificata'}</strong></div><div><span>Regione</span><strong>{selected.regione || 'Non indicata'}</strong></div><div><span>Età</span><strong>{etaDa(selected.anno_nascita)}</strong></div><div><span>Impegni aperti</span><strong>{remaining.length}</strong></div></div></div>
      <div className="panel recipient-activities"><div className="panel-heading"><div><span className="eyebrow">ORGANIZZAZIONE</span><h2>Prossimi impegni</h2></div><button className="text-link" onClick={()=>navigate('tasks')}>Vai alle attività <ArrowRight size={16}/></button></div>{remaining.length ? <div className="clean-list">{remaining.slice(0,4).map(task=><div className="clean-list-row" key={task.id}><span className="list-icon"><CalendarDays size={18}/></span><span><strong>{task.title}</strong><small>{new Date(task.due_at).toLocaleDateString('it-IT',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}</small></span></div>)}</div> : <div className="quiet-area"><CalendarDays size={20}/><span>Nessuna attività aperta per questa persona.</span></div>}</div>
      <div className="privacy-line"><LockKeyhole size={17}/><span>Per ora non inserire nomi completi, diagnosi, farmaci o documenti sanitari reali.</span></div></div>
    </div>}
    {open && <Modal title="Aggiungi un assistito" subtitle="Bastano soprannome e relazione; regione e anno aiutano Carmelina." onClose={()=>setOpen(false)}><form className="simple-form" onSubmit={submit}><label>Soprannome<input autoFocus required maxLength={70} value={form.nickname} onChange={e=>setForm({...form,nickname:e.target.value})} placeholder="Per esempio: Papà" /></label><label>Relazione<input maxLength={70} value={form.relationship} onChange={e=>setForm({...form,relationship:e.target.value})} placeholder="Per esempio: Padre" /></label><label>Regione di residenza <small>(facoltativa: Carmelina cerca anche le agevolazioni regionali)</small><select value={form.regione} onChange={e=>setForm({...form,regione:e.target.value})}><option value="">Non indicata</option>{REGIONI.map(r=><option key={r} value={r}>{r}</option>)}</select></label><label>Anno di nascita <small>(facoltativo)</small><input type="number" inputMode="numeric" min={1900} max={new Date().getFullYear()} value={form.anno_nascita} onChange={e=>setForm({...form,anno_nascita:e.target.value})} placeholder="Per esempio: 1948" /></label><div className="privacy-footnote"><ShieldAlert size={16}/> Non inserire dati sanitari reali in questo MVP.</div>{error && <div role="alert" className="form-error">{error}</div>}<div className="modal-actions"><button className="btn btn-outline" type="button" onClick={()=>setOpen(false)}>Annulla</button><button className="btn btn-primary" disabled={busy} type="submit">{busy ? 'Salvataggio…' : 'Salva assistito'} <ArrowRight size={16}/></button></div></form></Modal>}
  </div>;
}
