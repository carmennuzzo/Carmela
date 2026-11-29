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
        title={
          <>
            <IosEmoji symbol="📅" /> Calendario
          </>
        }
        description="Visite mediche, scadenze importanti e impegni del mese, chiari a colpo d’occhio."
      />

      {!recipients.length ? (
        <div className="panel">
          <EmptyState
            icon={CalendarDays}
            title="Aggiungi prima un assistito"
            description="Per vedere e salvare visite mediche e scadenze aggiungi prima la persona che assisti dalla Home."
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('dashboard')}>
                Vai alla Home <ArrowRight size={16} />
              </button>
            }
          />
        </div>
      ) : (
        <CalendarSection
          activeRecipient={activeRecipient}
          recipients={recipients}
          onSelectRecipient={setSelectedRecipientId}
        />
      )}
    </div>
  );
}
