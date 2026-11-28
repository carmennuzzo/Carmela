import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import { demoRecipients, demoTasks } from '../lib/demoData.js';
import { REGIONI } from '../../shared/regioni.js';

// Colonne lette per gli assistiti. regione e anno_nascita: migrazione 202611280100.
const COLONNE_ASSISTITO = 'id,nickname,relationship,regione,anno_nascita,created_at';

/** Regione e anno di nascita sono facoltativi: vuoto → null; valori impossibili → errore chiaro. */
function datiFacoltativi({ regione, anno_nascita }) {
  const r = regione?.trim() || null;
  if (r && !REGIONI.includes(r)) throw new Error('Regione non valida');
  const testoAnno = String(anno_nascita ?? '').trim();
  const a = testoAnno ? Number(testoAnno) : null;
  if (a !== null && (!Number.isInteger(a) || a < 1900 || a > new Date().getFullYear())) throw new Error('Anno di nascita non valido');
  return { regione: r, anno_nascita: a };
}

const CareContext = createContext(null);

// TEAM 2 — repository for care recipients and tasks.
// DEMO: ephemeral React state. LIVE: Supabase with RLS; no localStorage for patient data.
export function CareDataProvider({ children }) {
  const { user, isLiveMode } = useAuth();
  const [recipients, setRecipients] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!user) { setRecipients([]); setTasks([]); return; }
    if (!isLiveMode) {
      setRecipients(demoRecipients);
      setTasks(demoTasks);
      return;
    }
    setLoading(true);
    setError('');
    const [recipientResult, taskResult] = await Promise.all([
      supabase.from('care_recipients').select(COLONNE_ASSISTITO).order('created_at', { ascending: false }),
      supabase.from('care_tasks').select('id,recipient_id,title,due_at,done').order('due_at', { ascending: true }),
    ]);
    if (recipientResult.error || taskResult.error) {
      setError(recipientResult.error?.message || taskResult.error?.message || 'Impossibile caricare i dati.');
    } else {
      setRecipients(recipientResult.data || []);
      setTasks(taskResult.data || []);
    }
    setLoading(false);
  }, [user?.id, isLiveMode]);

  useEffect(() => { reload(); }, [reload]);

  async function addRecipient({ nickname, relationship, regione, anno_nascita }) {
    if (!user) throw new Error('Accesso richiesto');
    if (!nickname?.trim()) throw new Error('Inserisci un nome o soprannome');
    const facoltativi = datiFacoltativi({ regione, anno_nascita });
    if (!isLiveMode) {
      const record = { id: crypto.randomUUID(), nickname: nickname.trim(), relationship: relationship.trim(), ...facoltativi, created_at: new Date().toISOString() };
      setRecipients((items) => [record, ...items]);
      return record;
    }
    const { data, error: dbError } = await supabase.from('care_recipients')
      .insert({ caregiver_id: user.id, nickname: nickname.trim(), relationship: relationship.trim(), ...facoltativi })
      .select(COLONNE_ASSISTITO).single();
    if (dbError) throw dbError;
    setRecipients((items) => [data, ...items]);
    return data;
  }

  async function updateRecipient(id, { nickname, relationship, regione, anno_nascita }) {
    if (!user) throw new Error('Accesso richiesto');
    if (!nickname?.trim()) throw new Error('Inserisci un nome o soprannome');
    const dati = { nickname: nickname.trim(), relationship: (relationship || '').trim(), ...datiFacoltativi({ regione, anno_nascita }) };
    if (isLiveMode) {
      const { data, error: dbError } = await supabase.from('care_recipients').update(dati).eq('id', id).select(COLONNE_ASSISTITO).single();
      if (dbError) throw dbError;
      setRecipients((items) => items.map((item) => item.id === id ? data : item));
      return data;
    }
    setRecipients((items) => items.map((item) => item.id === id ? { ...item, ...dati } : item));
    return dati;
  }

  async function addTask({ title, recipient_id, due_at }) {
    if (!user) throw new Error('Accesso richiesto');
    if (!title?.trim() || !recipient_id || !due_at) throw new Error('Compila i campi obbligatori');
    if (!isLiveMode) {
      const record = { id: crypto.randomUUID(), title: title.trim(), recipient_id, due_at, done: false };
      setTasks((items) => [...items, record]);
      return record;
    }
    const { data, error: dbError } = await supabase.from('care_tasks')
      .insert({ caregiver_id: user.id, recipient_id, title: title.trim(), due_at: new Date(due_at).toISOString(), done: false })
      .select('id,title,recipient_id,due_at,done').single();
    if (dbError) throw dbError;
    setTasks((items) => [...items, data]);
    return data;
  }

  async function toggleTask(task) {
    if (!isLiveMode) {
      setTasks((items) => items.map((item) => item.id === task.id ? { ...item, done: !item.done } : item));
      return;
    }
    const { error: dbError } = await supabase.from('care_tasks').update({ done: !task.done }).eq('id', task.id);
    if (dbError) throw dbError;
    setTasks((items) => items.map((item) => item.id === task.id ? { ...item, done: !item.done } : item));
  }

  const value = useMemo(() => ({ recipients, tasks, loading, error, reload, addRecipient, updateRecipient, addTask, toggleTask }), [recipients, tasks, loading, error, reload]);
  return <CareContext.Provider value={value}>{children}</CareContext.Provider>;
}

export function useCareData() {
  const context = useContext(CareContext);
  if (!context) throw new Error('useCareData must be used within CareDataProvider');
  return context;
}
