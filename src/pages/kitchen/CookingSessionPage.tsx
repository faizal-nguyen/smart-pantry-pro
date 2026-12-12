import { useParams } from 'react-router-dom';
import CookingScreen from '@/components/kitchen-ui/cooking/CookingScreen';

/** Le mode cuisine. La clé : passer d'une cuisine à une autre sur la même route repart de zéro. */
export default function CookingSessionPage() {
  const { sessionId } = useParams();
  return <CookingScreen key={sessionId} sessionId={sessionId} />;
}
