import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { CollegamentiSezione } from './ConnectionsPage.jsx';
import { ArrowRight, CalendarRange, FileDown, FileText, Heart, IdCard, Link2, LockKeyhole, Mail, Phone, Pill, Plus, ShieldAlert, Stethoscope, UsersRound } from 'lucide-react';
import { useCareData } from '../context/CareDataContext.jsx';
import { useProfileData } from '../context/ProfileDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import UserAvatar from '../components/ui/UserAvatar.jsx';
import { avatarAssistito, SESSI_ASSISTITO } from '../lib/avatar.js';
import { REGIONI } from '../../shared/regioni.js';
import { checklistDocumenti, completezzaAnagrafica } from '../lib/profilo.js';
import { ETICHETTE_ACCESSO } from '../lib/accesso.js';
import { esportaPerMedico } from '../lib/esporta.js';
import AnagraficaTab from './profilo/AnagraficaTab.jsx';
import PatologieTab from './profilo/PatologieTab.jsx';
import TerapieTab from './profilo/TerapieTab.jsx';
import DocumentiTab from './profilo/DocumentiTab.jsx';
import CerchioTab from './profilo/CerchioTab.jsx';
import RegistroSettimanale from '../components/RegistroSettimanale.jsx';
import './profilo/profilo.css';

const FORM_VUOTO = { nickname: '', relationship: '', regione: '', anno_nascita: '', sesso: '' };

// Scheda "Registro": la settimana dell'assistito (chi ha fatto cosa e quando), come
// nello schizzo di Mario. Le azioni portano al Registro del giorno o allo storico.
function RegistroTab({ recipient, navigate, onScheda }) {
  const { puoSu } = useCareData();
  return <RegistroSettimanale recipient={recipient} puoRegistrare={puoSu(recipient.id, 'terapie')}
    onNuovaVoce={() => navigate('tasks', recipient.id)} onApriGiorno={() => navigate('tasks', recipient.id)}
    onVediStorico={() => navigate('history', recipient.id)} onInvita={() => onScheda('cerchio')} navigate={navigate} />;
}

const SCHEDE = [
  { id: 'anagrafica', label: 'Anagrafica', icon: IdCard, Component: AnagraficaTab },
  { id: 'registro', label: 'Registro', icon: CalendarRange, Component: RegistroTab },
  { id: 'terapie', label: 'Terapie', icon: Pill, Component: TerapieTab },
  { id: 'patologie', label: 'Patologie', icon: Stethoscope, Component: PatologieTab },
  { id: 'documenti', label: 'Documenti', icon: FileText, Component: DocumentiTab },
  { id: 'cerchio', label: 'Cerchia', icon: UsersRound, Component: CerchioTab },
];

/** RNF-32: un solo "prossimo passo", nell'ordine del percorso guidato (RF-08). */
function prossimoPasso({ recipient, profilo, patologie, terapie, documenti, cerchio }) {
  const { compilati, totale } = completezzaAnagrafica(recipient, profilo);
  const mancanti = checklistDocumenti(profilo, documenti).filter((c) => !c.presente);
  if (compilati < 3) return { scheda: 'anagrafica', testo: `Completa l’anagrafica di ${recipient.nickname}`, dettaglio: `${compilati} informazioni su ${totale}: dove vive, età, medico di base, ISEE.` };
  if (!patologie.length) return { scheda: 'patologie', testo: 'Aggiungi almeno una patologia', dettaglio: 'È obbligatoria: serve a Carmelina per capire a quali aiuti avete diritto.' };
  if (!terapie.length) return { scheda: 'terapie', testo: 'Aggiungi i farmaci', dettaglio: 'Li ritroverai ogni giorno nei promemoria.' };
  if (mancanti.length) return { scheda: 'documenti', testo: `Carica: ${mancanti[0].label}`, dettaglio: mancanti[0].motivo };
  if (!cerchio.length) return { scheda: 'cerchio', testo: 'Invita un familiare', dettaglio: 'Dividere i compiti aiuta: non sei solo/a.' };
  if (compilati < totale) return { scheda: 'anagrafica', testo: 'Completa le ultime informazioni', dettaglio: `${compilati} su ${totale} compilate.` };
  return null;
}

// Profilo dell'assistito: anagrafica, patologie, terapie, documenti e cerchio familiare
// (SRS RF-03, RF-04, RF-13, RF-14, RF-17, RF-19, RF-21, RF-38).
export default function RecipientsPage({
  navigate,
  embedded = false,
  showWorkspace = true,
  selectedIdOverride = null,
  onSelectRecipient,
  addModalOpen = false,
  onAddModalOpenChange,
}) {
  const { user } = useAuth();
  const paziente = user.role === 'patient';
  const { recipients, tasks, addRecipient, accessoDi, proprietarioDi } = useCareData();
  const profileData = useProfileData();
  const [selectedId, setSelectedId] = useState(() => {
    if (selectedIdOverride) return selectedIdOverride;
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage.getItem('carmela.selectedRecipientId') || null;
  });
  // Come nello schizzo di Mario, la scheda si apre sul registro della settimana.
  const [scheda, setScheda] = useState('registro');
  const [internalOpen, setInternalOpen] = useState(false);
  const [form, setForm] = useState(FORM_VUOTO);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    if (selectedIdOverride) setSelectedId(selectedIdOverride);
  }, [selectedIdOverride]);

  const open = embedded && typeof onAddModalOpenChange === 'function' ? addModalOpen : internalOpen;
  const setOpen = embedded && typeof onAddModalOpenChange === 'function' ? onAddModalOpenChange : setInternalOpen;
  const effectiveId = selectedIdOverride || selectedId;
  const selected = recipients.find((r) => r.id === effectiveId) || recipients[0];

  function selectPerson(id) {
    setSelectedId(id);
    onSelectRecipient?.(id);
  }

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const person = await addRecipient(form);
      selectPerson(person.id);
      setScheda('anagrafica');
      setForm(FORM_VUOTO);
      setOpen(false);
    } catch (err) {
      setError(err.message || 'Salvataggio non riuscito.');
    } finally {
      setBusy(false);
    }
  }

  const di = (items) => (selected ? items.filter((i) => i.recipient_id === selected.id) : []);
  const datiSelezionato = selected && {
    recipient: selected,
    profilo: profileData.profiloDi(selected.id),
    patologie: di(profileData.patologie),
    terapie: di(profileData.terapie),
    documenti: di(profileData.documenti),
    cerchio: di(profileData.cerchio),
  };
  // Gli assistiti condivisi (cerchio familiare) non hanno "prossimo passo" né la
  // scheda del cerchio: li gestisce il caregiver principale.
  const accesso = selected ? accessoDi(selected.id) : null;
  const proprietario = accesso === 'proprietario';
  const schede = SCHEDE.filter((s) => proprietario || s.id !== 'cerchio');
  const haPropri = recipients.some((r) => accessoDi(r.id) === 'proprietario');
  const passo = proprietario && datiSelezionato && prossimoPasso(datiSelezionato);
  const aperti = selected ? tasks.filter((t) => t.recipient_id === selected.id && !t.done).length : 0;
  const conteggi = datiSelezionato && { patologie: datiSelezionato.patologie.length, terapie: datiSelezionato.terapie.length, documenti: datiSelezionato.documenti.length, cerchio: datiSelezionato.cerchio.length };
  const Scheda = schede.find((s) => s.id === scheda)?.Component || AnagraficaTab;

  return <div className={embedded ? 'embedded-recipients' : 'screen-enter'}>
    {!embedded && (
      <PageHeader eyebrow={paziente ? 'LA TUA CURA' : 'LE PERSONE AL CENTRO'} title={paziente ? 'Il tuo profilo di cura' : 'I tuoi assistiti'}
        description={paziente ? 'Terapie, patologie, documenti e le persone che ti aiutano, in un posto solo.' : 'Tutto quello che serve sapere su chi accompagni, in un posto solo. Scegli la persona dal menu a sinistra.'}
        action={paziente ? null : <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}><Plus size={17}/> Aggiungi assistito</button>}/>
    )}
    {profileData.error && <div className="form-error" role="alert">{profileData.error}</div>}
    {showWorkspace && (recipients.length === 0 ? (!embedded && <div className="panel"><EmptyState icon={Heart} title="Da chi iniziamo?" description="Aggiungi un soprannome e la relazione con la persona assistita." action={<button className="btn btn-primary" onClick={() => setOpen(true)}>Aggiungi assistito <Plus size={16}/></button>}/></div>) : <div className={`recipient-layout ${embedded ? '' : 'recipient-layout-solo'}`}>
      {/* Nella pagina Assistiti la persona si sceglie dalla sidebar ("Le persone che segui"). */}
      {embedded && <aside className="panel recipient-selector">
        <div className="panel-heading"><h2>Le tue persone</h2><span className="count-pill">{recipients.length}</span></div>
        <div className="recipient-selector-list">{recipients.map((p, i) => <button type="button" key={p.id} onClick={() => selectPerson(p.id)} className={`recipient-choice ${selected?.id === p.id ? 'chosen' : ''}`} aria-current={selected?.id === p.id ? 'true' : undefined}><UserAvatar className={`letter-avatar avatar-shade-${i % 4}`} src={avatarAssistito(p)} nome={p.nickname} /><span><strong>{p.nickname}</strong><small>{p.relationship || 'Assistito'}</small></span><ArrowRight size={16}/></button>)}</div>
        {!paziente && <button className="text-link" onClick={() => setOpen(true)}><Plus size={15}/> Aggiungi persona</button>}
        <button className="text-link" onClick={() => document.getElementById('collegamenti-titolo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Link2 size={15}/> {paziente ? 'I tuoi caregiver' : 'Collegati a un paziente'}</button>
      </aside>}

      <div className="recipient-content">
        <div className="panel recipient-profile">
          <div className="recipient-profile-top">
            <UserAvatar className="profile-heart-avatar" src={avatarAssistito(selected)} nome={selected.nickname} fallback={<Heart size={32} strokeWidth={1.45}/>} />
            <div className="profile-heading"><span className="eyebrow">PROFILO DELL’ASSISTITO</span><h2>{selected.nickname}</h2><p>{[
              selected.relationship || 'Assistito',
              selected.anno_nascita && `${new Date().getFullYear() - selected.anno_nascita} anni`,
              selected.regione || datiSelezionato.profilo.comune,
              datiSelezionato.profilo.medico_base && `Medico di base: ${datiSelezionato.profilo.medico_base}`,
            ].filter(Boolean).join(' · ')}</p>{!proprietario && accesso && <span className="account-role-pill">Condiviso da {proprietarioDi(selected.id) || 'un caregiver'} · {ETICHETTE_ACCESSO[accesso]}</span>}</div>
            {/* Come nello schizzo di Mario: contatti del medico ed export a portata di mano. */}
            <div className="profile-actions">
              {datiSelezionato.profilo.medico_telefono && <a className="icon-btn profile-action" href={`tel:${datiSelezionato.profilo.medico_telefono.replace(/\s/g, '')}`} aria-label={`Chiama il medico di ${selected.nickname}`} title="Chiama il medico"><Phone size={17}/></a>}
              {datiSelezionato.profilo.medico_email && <a className="icon-btn profile-action" href={`mailto:${datiSelezionato.profilo.medico_email}`} aria-label={`Scrivi al medico di ${selected.nickname}`} title="Scrivi al medico"><Mail size={17}/></a>}
              <button className="btn btn-outline btn-sm" type="button" onClick={() => {
                setExportError('');
                try { esportaPerMedico(datiSelezionato); } catch (err) { setExportError(err.message); }
              }}><FileDown size={15}/> Esporta per il medico</button>
            </div>
          </div>
          <button className="text-link profile-open-tasks" type="button" onClick={() => navigate('tasks', selected.id)}>{aperti} {aperti === 1 ? 'attività aperta' : 'attività aperte'} <ArrowRight size={15}/></button>
          {!proprietario ? null : passo ? <button type="button" className="next-step" onClick={() => setScheda(passo.scheda)}>
            <span className="eyebrow">PROSSIMO PASSO</span><strong>{passo.testo}</strong><small>{passo.dettaglio}</small><ArrowRight size={18}/>
          </button> : <div className="next-step is-done"><span className="eyebrow">PROFILO COMPLETO</span><strong>Ottimo lavoro.</strong><small>Ora chiedi a Carmelina quali aiuti spettano a {selected.nickname}.</small></div>}
        </div>

        <nav className="profile-tabs" aria-label="Sezioni del profilo">
          {schede.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={scheda === id ? 'selected' : ''} aria-current={scheda === id ? 'page' : undefined} onClick={() => setScheda(id)}>
            <Icon size={16}/><span>{label}</span>{conteggi[id] > 0 && <span className="tab-count">{conteggi[id]}</span>}
          </button>)}
        </nav>

        <Scheda key={`${selected.id}-${scheda}`} recipient={selected} navigate={navigate} onScheda={setScheda} onExport={() => {
          setExportError('');
          try { esportaPerMedico(datiSelezionato); } catch (err) { setExportError(err.message); }
        }} />
        {exportError && <div role="alert" className="form-error">{exportError}</div>}
        <div className="privacy-line"><LockKeyhole size={17}/><span>Prototipo: inserisci solo dati inventati. Nessun dato viene condiviso con i professionisti.</span></div>
      </div>
    </div>)}
    {showWorkspace && (haPropri || paziente) && (
      <section className="recipient-connections" aria-labelledby="collegamenti-titolo">
        <div className="recipient-connections-intro">
          <span className="eyebrow">ACCOUNT COLLEGATI</span>
          {paziente ? <>
            <h2 id="collegamenti-titolo"><Link2 size={19}/> I caregiver che ti aiutano</h2>
            <p>Il profilo è tuo. I caregiver che approvi lo vedono e lo aggiornano con te; puoi revocare il collegamento quando vuoi.</p>
          </> : <>
            <h2 id="collegamenti-titolo"><Link2 size={19}/> Collegati a un paziente</h2>
            <p>Se la persona che assisti ha un suo account Carmela come paziente, mandale una richiesta con l’email del suo account. Il profilo è suo: approvando, lo segui con permesso completo. Se gliel’avevi già creato tu, puoi affidarglielo con tutti i dati.</p>
          </>}
        </div>
        {user.isDemo
          ? <div className="inline-banner"><Link2 size={18}/><span>Nella demo i collegamenti non sono attivi: servono due account reali, uno da caregiver e uno da paziente.</span></div>
          : <CollegamentiSezione />}
      </section>
    )}
    {open && <Modal title="Aggiungi un assistito" subtitle="Bastano soprannome e relazione; il resto lo completi nel profilo." onClose={() => setOpen(false)}><form className="simple-form" onSubmit={submit}><label>Soprannome<input autoFocus required maxLength={70} value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })} placeholder="Per esempio: Papà" /></label><label>Relazione<input maxLength={70} value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} placeholder="Per esempio: Padre" /></label><label>Regione di residenza <small>(facoltativa: Carmelina cerca anche le agevolazioni regionali)</small><select value={form.regione} onChange={(e) => setForm({ ...form, regione: e.target.value })}><option value="">Non indicata</option>{REGIONI.map((r) => <option key={r} value={r}>{r}</option>)}</select></label><label>Anno di nascita <small>(facoltativo)</small><input type="number" inputMode="numeric" min={1900} max={new Date().getFullYear()} value={form.anno_nascita} onChange={(e) => setForm({ ...form, anno_nascita: e.target.value })} placeholder="Per esempio: 1948" /></label><label>Sesso <small>(facoltativo: sceglie il ritratto)</small><select value={form.sesso} onChange={(e) => setForm({ ...form, sesso: e.target.value })}><option value="">Non indicato</option>{SESSI_ASSISTITO.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label><div className="privacy-footnote"><ShieldAlert size={16}/> Non inserire dati sanitari reali in questo MVP.</div>{error && <div role="alert" className="form-error">{error}</div>}<div className="modal-actions"><button className="btn btn-outline" type="button" onClick={() => setOpen(false)}>Annulla</button><button className="btn btn-primary" disabled={busy} type="submit">{busy ? 'Salvataggio…' : 'Salva assistito'} <ArrowRight size={16}/></button></div></form></Modal>}
  </div>;
}
