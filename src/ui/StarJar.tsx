import { useGame } from './store';
import { AddStarForm } from './StepSheet';

export function StarJar() {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const Jar = skin.visuals.Jar;
  return (
    <div className="screen">
      <header className="top">
        <h1>{skin.icons.jar} {L.starJarTitle}</h1>
        <p className="muted small">{L.starJarIntro}</p>
      </header>
      <section className="card center">
        <Jar count={s.stars.length} />
        <p><strong>{s.stars.length}</strong> {skin.icons.star}</p>
        <AddStarForm />
      </section>
      <section className="card">
        {s.stars.length === 0 && <p className="muted small">{L.starJarEmpty}</p>}
        <ul className="star-list">
          {s.stars.map((st) => (
            <li key={st.id}>
              <span aria-hidden>{skin.icons.star}</span>
              <span className="grow star-text">{st.text}</span>
              <span className="muted small">{st.dayKey.split('~')[0]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
