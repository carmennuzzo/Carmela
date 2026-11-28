import { useEffect, useRef, useState } from 'react';
import { ArrowUp, BookOpen, Heart, LockKeyhole, MessageCircle, ShieldAlert, Sparkles, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { demoAiResponse } from '../lib/demoData.js';
import { supabase } from '../lib/supabase.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import './CarmelinaPage.css';
import { blocchiRisposta } from '../lib/formattaRisposta.js';

// TEAM 3 — Testo della risposta reso come elementi React (mai come HTML): grassetti,
// elenchi, titoli e citazioni [n], che diventano badge collegati alla fonte n.
function Segmenti({ segmenti, fonti }) {
  return segmenti.map((s, i) => {
    if (s.tipo === 'grassetto') return <strong key={i}>{s.testo}</strong>;
    if (s.tipo === 'corsivo') return <em key={i}>{s.testo}</em>;
    if (s.tipo !== 'citazione') return <span key={i}>{s.testo}</span>;
    const fonte = fonti?.find((f) => f.n === s.n);
    if (!fonte) return null; // citazione di una fonte non mostrata: meglio niente che un link rotto
    return fonte.url
      ? <a key={i} className="cita-fonte" href={fonte.url} target="_blank" rel="noopener noreferrer" title={fonte.title}>{s.n}</a>
      : <span key={i} className="cita-fonte" title={fonte.title}>{s.n}</span>;
  });
}
function TestoRisposta({ testo, fonti }) {
  return <div className="message-text risposta-formattata">{blocchiRisposta(testo).map((b, i) => {
    if (b.tipo === 'titolo') return <p key={i} className="risposta-titolo"><Segmenti segmenti={b.segmenti} fonti={fonti}/></p>;
    if (b.tipo === 'elenco') return <ul key={i}>{b.voci.map((v, j) => <li key={j}><Segmenti segmenti={v} fonti={fonti}/></li>)}</ul>;
    return <p key={i}><Segmenti segmenti={b.segmenti} fonti={fonti}/></p>;
  })}</div>;
}
function ElencoFonti({ fonti }) {
  return <details className="fonti-risposta"><summary><BookOpen size={14}/> Fonti ({fonti.length})</summary><ol>{fonti.map((f, i) =>
    <li key={f.id ?? i} value={f.n ?? i + 1}>{f.url ? <a href={f.url} target="_blank" rel="noopener noreferrer">{f.title}</a> : <span>{f.title}</span>}</li>)}</ol></details>;
}

// TEAM 3 owns /api/chat and retrieval. TEAM 1 owns only the view.
// Local demo replies must NEVER be presented as live AI or real RAG.
const suggested = [
  'Dove trovo informazioni sulla Legge 104?',
  'Come posso organizzare gli impegni?',
  'Dove cercare servizi di assistenza?',
];

// inPanel: Carmelina dentro il riquadro in basso a destra, disponibile da ogni pagina (RF-09).
export default function CarmelinaPage({ inPanel = false, onClose, extraActions = null }) {
  const { user, isLiveMode } = useAuth();
  const [messages,setMessages] = useState([]);
  const [draft,setDraft] = useState('');
  const [busy,setBusy] = useState(false);
  // TEAM 3 — Per chi è la domanda: null = per me, altrimenti l'id di un assistito. Al server va
  // solo l'id: il profilo lo legge lui da Supabase (RLS), mai dal browser.
  const { recipients } = useCareData();
  const [perChi,setPerChi] = useState(null);
  useEffect(() => { if(perChi && !recipients.some(r=>r.id===perChi)) setPerChi(null); },[recipients,perChi]);
  const endRef = useRef(null);
  useEffect(() => { if(messages.length>1) endRef.current?.scrollIntoView({ behavior:'smooth', block:'end' }); },[messages,busy]);
  async function send(text=draft) {
    const question=text.trim();
    if(!question || busy)return;
    if(question.length>1200) return;
    setDraft('');
    const assistito=recipients.find(r=>r.id===perChi);
    setMessages(prev=>[...prev,{id:crypto.randomUUID(),role:'user',text:question,sources:[],perNome:assistito?.nickname}]);
    setBusy(true);
    try {
      if(!isLiveMode) {
        // Explicit demo stub: never infer a medical answer from personal information.
        setMessages(prev=>[...prev,{id:crypto.randomUUID(),role:'assistant',text:demoAiResponse.reply,sources:demoAiResponse.sources,demo:true}]);
      } else {
        const {data:{session}}=await supabase.auth.getSession();
        if(!session?.access_token) throw new Error('Sessione non disponibile. Accedi nuovamente.');
        const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify(assistito?{question,recipient_id:assistito.id}:{question})});
        const data=await response.json().catch(()=>({}));
        if(!response.ok) throw new Error(data.error||'Carmelina non è disponibile.');
        setMessages(prev=>[...prev,{id:crypto.randomUUID(),role:'assistant',text:data.reply,sources:data.sources||[]}]);
      }
    } catch (e) {
      setMessages(prev=>[...prev,{id:crypto.randomUUID(),role:'assistant',text:`Non riesco a risponderti ora: ${e.message}`,sources:[]}]);
    } finally {setBusy(false);}
  }
  return <div className={inPanel ? 'ai-panel-content' : 'screen-enter ai-screen'}>
    {!inPanel && <PageHeader eyebrow="UN AIUTO A PORTATA DI DOMANDA" title="Parla con Carmelina" description="Informazioni e risorse, spiegate con parole semplici." aside={<span className="ai-mode"><span className="session-indicator"/>{user.isDemo?'Risposte demo':'RAG · beta'}</span>}/>}
    <div className="assistant-shell">
      <div className="assistant-topline"><div className="assistant-identity"><span className="assistant-icon"><Heart size={20} fill="currentColor"/></span><div><strong>Carmelina</strong><small>{inPanel ? `Assistente AI · ${user.isDemo ? 'risposte demo' : 'beta'}` : 'La tua guida informativa'}</small></div></div>{inPanel ? <span className="assistant-panel-actions">{extraActions}<button type="button" className="icon-btn" onClick={onClose} aria-label="Chiudi Carmelina"><X size={20}/></button></span> : <span className="assistant-hint"><LockKeyhole size={15}/> Non inserire dati personali</span>}</div>
      <div className="assistant-history" role="log" aria-label="Conversazione con Carmelina" aria-live="polite">
        {messages.length===0 && <div className="assistant-intro"><span className="assistant-large-icon"><Sparkles size={29}/></span><h2>Da dove cominciamo?</h2><p>Puoi chiedermi informazioni sui servizi, sulle agevolazioni e sull'organizzazione delle attività.</p></div>}
        <div className="assistant-messages">{messages.map(m=><div key={m.id} className={`assistant-message ${m.role==='user'?'message-user':'message-ai'}`}>
          {m.role==='assistant' && <span className="message-icon"><Heart size={15} fill="currentColor"/></span>}
          <div className="message-stack">{m.role==='assistant' ? <TestoRisposta testo={m.text} fonti={m.sources}/> : <div className="message-text">{m.text}</div>}{m.perNome && <small className="message-for">Per {m.perNome}</small>}{m.sources?.length>0 && <ElencoFonti fonti={m.sources}/>}{m.demo && <span className="simulated-label">Risposta simulata · non è RAG</span>}</div>
        </div>)}{busy && <div className="assistant-message message-ai"><span className="message-icon"><Sparkles size={16}/></span><div className="message-text thinking">Sto cercando le informazioni…</div></div>}<div ref={endRef}/></div>
      </div>
      <div className="assistant-compose-area">{messages.length===0 && <div className="suggestion-row">{suggested.map(s=><button type="button" className="suggestion" key={s} onClick={()=>send(s)} disabled={busy}>{s}</button>)}</div>}
        {recipients.length>0 && <div className="recipient-picker" role="radiogroup" aria-label="Per chi stai chiedendo?"><button type="button" role="radio" aria-checked={perChi===null} className={perChi===null?'active':''} onClick={()=>setPerChi(null)} disabled={busy}><User size={14}/> Per me</button>{recipients.map(r=><button key={r.id} type="button" role="radio" aria-checked={perChi===r.id} className={perChi===r.id?'active':''} onClick={()=>setPerChi(r.id)} disabled={busy}><Heart size={14}/> Per {r.nickname}{r.relationship?` (${r.relationship})`:''}</button>)}</div>}
        <form className="assistant-compose" onSubmit={e=>{e.preventDefault();send();}}><input aria-label="Scrivi una domanda" placeholder="Scrivi una domanda…" maxLength={1200} value={draft} onChange={e=>setDraft(e.target.value)}/><button type="submit" disabled={busy||!draft.trim()} aria-label="Invia domanda"><ArrowUp size={19}/></button></form>
        <p className="assistant-warning"><ShieldAlert size={14}/> Carmelina non fornisce diagnosi o indicazioni terapeutiche. Verifica le risposte sulle fonti ufficiali.</p>
      </div>
    </div>
  </div>;
}
