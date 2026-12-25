import { useRoute } from './router';
import { Sidebar } from './Sidebar';
import { Home } from '../pages/Home';
import { LearnIndex, LessonPage } from '../pages/Learn';
import { Lab } from '../pages/Lab';
import { Formulary } from '../pages/Formulary';
import { Exercises } from '../pages/Exercises';
import { Challenges } from '../pages/Challenges';
import { Exams } from '../pages/Exams';
import { ProgressPage } from '../pages/ProgressPage';

export function App() {
  const route = useRoute();
  let page;
  switch (route.section) {
    case 'inicio': page = <Home />; break;
    case 'aprender': page = route.parts[0] ? <LessonPage id={route.parts[0]} /> : <LearnIndex />; break;
    case 'laboratorio': page = <Lab />; break;
    case 'ejercicios': page = <Exercises id={route.parts[0]} />; break;
    case 'retos': page = <Challenges id={route.parts[0]} />; break;
    case 'examenes': page = <Exams />; break;
    case 'formulario': page = <Formulary initial={route.parts[0]} />; break;
    case 'progreso': page = <ProgressPage />; break;
  }
  return (
    <div className="flex h-full">
      <Sidebar route={route} />
      <main className={`min-w-0 flex-1 ${route.section === 'laboratorio' || (route.parts[0] && ((route.section === 'retos') || (route.section === 'ejercicios' && /^b-/.test(route.parts[0])))) ? 'overflow-hidden' : 'overflow-y-auto'} p-6 lg:p-8`}>{page}</main>
    </div>
  );
}
