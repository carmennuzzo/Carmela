import { ArrowRight, CalendarDays, ClipboardCheck, MessageCircle } from 'lucide-react';
import Brand from '../components/ui/Brand.jsx';

const features = [
  { title: 'Attività di ogni giorno', text: 'Tieni a portata di mano farmaci e cose da fare.', icon: ClipboardCheck },
  { title: 'Appuntamenti', text: 'Ritrova in un solo calendario visite e scadenze.', icon: CalendarDays },
  { title: 'Informazioni e aiuto', text: 'Chiedi a Carmelina dove trovare servizi e agevolazioni.', icon: MessageCircle },
];

export default function LandingPage({ onStart }) {
  return (
    <div className="public-page">
      <header className="public-header">
        <Brand />
        <button type="button" className="btn btn-outline" onClick={() => onStart('professional')}>Accesso professionisti</button>
      </header>
      <main className="public-main">
        <section className="public-intro">
          <h1>Organizza la cura di ogni giorno</h1>
          <p>Per chi si prende cura di sé e per chi aiuta un familiare.</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart('family')}>
            Entra in Carmela <ArrowRight size={22} aria-hidden="true" />
          </button>
        </section>
        <ul className="public-features" aria-label="Cosa puoi fare con Carmela">
          {features.map(({ title, text, icon: Icon }) => (
            <li key={title}>
              <Icon size={28} aria-hidden="true" />
              <h2>{title}</h2>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
