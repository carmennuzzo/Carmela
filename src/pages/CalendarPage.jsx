import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { useCareData } from '../context/CareDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import CalendarSection from '../components/CalendarSection.jsx';
import IosEmoji from '../components/ui/IosEmoji.jsx';

export default function CalendarPage({ navigate }) {
  const { recipients } = useCareData();
  const [selectedRecipientId, setSelectedRecipientId] = useState('');

  const activeRecipient = useMemo(
    () => recipients.find((r) => r.id === selectedRecipientId) || recipients[0] || null,
    [recipients, selectedRecipientId]
  );

  return (
    <div className="screen-enter">
      <PageHeader
        eyebrow="APPUNTAMENTI E SCADENZE"
        title={<><IosEmoji symbol="📅" /> Calendario</>}
        description="Visite mediche, scadenze importanti e impegni del mese in un colpo d’occhio, senza confusione."
      />

      {!recipients.length ? (
        <div className="panel">
          <EmptyState
            icon={CalendarDays}
            title="Aggiungi prima un assistito"
            description="Per vedere e salvare visite mediche e scadenze aggiungi prima il profilo della persona che assisti."
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('recipients')}>
                Vai agli assistiti <ArrowRight size={16} />
              </button>
            }
          />
        </div>
      ) : (
        <>
          <section className="panel register-toolbar" aria-label="Seleziona assistito">
            <div className="register-recipient-pills" role="group" aria-label="Seleziona assistito">
              {recipients.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  className={`recipient-pill ${activeRecipient?.id === person.id ? 'active' : ''}`}
                  onClick={() => setSelectedRecipientId(person.id)}
                >
                  <strong>{person.nickname}</strong>
                  {person.relationship && <span>{person.relationship}</span>}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('tasks')}>
              <IosEmoji symbol="📋" /> Vai al Registro e Attività <ArrowRight size={15} />
            </button>
          </section>

          <CalendarSection activeRecipient={activeRecipient} />
        </>
      )}
    </div>
  );
}
