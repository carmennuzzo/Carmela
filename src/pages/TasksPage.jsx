import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Check, CheckCircle2, Clock3, Plus, ShieldAlert } from 'lucide-react';
import { useCareData } from '../context/CareDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import DosiDiOggi from './profilo/DosiDiOggi.jsx';

// TEAM 1: just three views, no sprawling calendar. TEAM 2 owns CRUD.
const formatter = (date) => new Date(date).toLocaleString('it-IT', {weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const sameDay = (date) => new Date(date).toDateString() === new Date().toDateString();
export default function TasksPage({ navigate }) {
  const { recipients, tasks, addTask, toggleTask } = useCareData();
  const [view,setView] = useState('upcoming');
  const [open,setOpen] = useState(false);
  const [form,setForm] = useState({title:'',recipient_id:'',due_at:''});
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const filtered = useMemo(() => tasks.filter(task => view==='complete' ? task.done : view==='today' ? !task.done && sameDay(task.due_at) : !task.done).sort((a,b)=>new Date(a.due_at)-new Date(b.due_at)),[tasks,view]);
  const views=[{id:'upcoming',label:'Da fare',count:tasks.filter(t=>!t.done).length},{id:'today',label:'Oggi',count:tasks.filter(t=>!t.done&&sameDay(t.due_at)).length},{id:'complete',label:'Completate',count:tasks.filter(t=>t.done).length}];
  async function submit(e) {e.preventDefault();setError('');setBusy(true);try{await addTask(form);setView('upcoming');setOpen(false);setForm({title:'',recipient_id:'',due_at:''});}catch(e){setError(e.message || 'Impossibile salvare.');}finally{setBusy(false);}}
  return <div className="screen-enter">
    <PageHeader eyebrow="UN GIORNO ALLA VOLTA" title="Le tue attività" description="Ricorda ciò che conta, senza tenere tutto a mente." action={<button type="button" className="btn btn-primary" disabled={!recipients.length} onClick={()=>setOpen(true)}><Plus size={17}/> Nuova attività</button>}/>
    {!recipients.length && <div className="inline-banner"><CalendarDays size={18}/><span>Per creare attività, aggiungi prima un assistito.</span><button className="text-link" onClick={()=>navigate('recipients')}>Vai agli assistiti <ArrowRight size={15}/></button></div>}
    <DosiDiOggi navigate={navigate} />
    <section className="panel task-panel"><div className="task-panel-top"><div><span className="eyebrow">I TUOI PROMEMORIA</span><h2>Tutto sotto controllo.</h2></div><div className="segmented" role="group" aria-label="Filtra attività">{views.map(v=><button type="button" key={v.id} className={view===v.id?'selected':''} aria-pressed={view===v.id} onClick={()=>setView(v.id)}>{v.label}<span>{v.count}</span></button>)}</div></div>
    {filtered.length ? <div className="full-task-list">{filtered.map(task=><div className={`full-task-row ${task.done?'is-done':''}`} key={task.id}><button className={`task-toggle ${task.done?'completed':''}`} onClick={async()=>{setError('');try{await toggleTask(task);}catch(e){setError(e.message);}}} aria-label={`${task.done?'Segna come da fare':'Completa'} ${task.title}`} type="button">{task.done && <Check size={15}/>}</button><div className="full-task-info"><strong>{task.title}</strong><span>{recipients.find(p=>p.id===task.recipient_id)?.nickname||'Assistito'}</span></div><time><Clock3 size={15}/>{formatter(task.due_at)}</time></div>)}</div> : <EmptyState icon={view==='complete'?CheckCircle2:CalendarDays} title={view==='complete'?'Nessuna attività completata':view==='today'?'Oggi sei in pari':'Tutto organizzato'} description={view==='complete'?'Le attività concluse appariranno qui.':view==='today'?'Non hai impegni previsti per oggi.':'Non ci sono impegni in sospeso.'} action={recipients.length > 0 && view !== 'complete' ? <button className="btn btn-outline" type="button" onClick={()=>setOpen(true)}>Aggiungi un'attività <Plus size={16}/></button> : null}/>}
    {error && <div role="alert" className="form-error task-error">{error}</div>}</section>
    <div className="page-note"><ShieldAlert size={17}/><span>Usa titoli generici: non scrivere informazioni mediche o dati sensibili.</span></div>
    {open && <Modal title="Nuova attività" subtitle="Organizza un impegno in pochi passaggi." onClose={()=>setOpen(false)}><form className="simple-form" onSubmit={submit}><label>Cosa devi fare?<input required maxLength={120} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Per esempio: ritirare documenti" /></label><label>Per chi?<select required value={form.recipient_id} onChange={e=>setForm({...form,recipient_id:e.target.value})}><option value="">Seleziona un assistito</option>{recipients.map(p=><option key={p.id} value={p.id}>{p.nickname}</option>)}</select></label><label>Quando?<input type="datetime-local" required value={form.due_at} onChange={e=>setForm({...form,due_at:e.target.value})}/></label><p className="privacy-footnote"><ShieldAlert size={16}/> Evita diagnosi, nomi completi e altre informazioni riservate.</p>{error&&<div className="form-error" role="alert">{error}</div>}<div className="modal-actions"><button className="btn btn-outline" type="button" onClick={()=>setOpen(false)}>Annulla</button><button type="submit" disabled={busy} className="btn btn-primary">{busy?'Salvataggio…':'Salva attività'} <ArrowRight size={16}/></button></div></form></Modal>}
  </div>;
}
