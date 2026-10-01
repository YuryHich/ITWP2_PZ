import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <section className="hero">
      <p className="eyebrow">Платформа консультаций</p>
      <h1>Врач на связи, без очереди в коридоре</h1>
      <p className="lead">
        MedConnect собирает кардиологов, неврологов и терапевтов, к которым можно
        записаться на видео или чат. Каталог приходит с сервера, а страницы
        переключаются без перезагрузки.
      </p>
      <p className="actions">
        <Link className="btn" to="/catalog">Открыть каталог</Link>
        <Link className="btn btn-ghost" to="/about">Как это устроено</Link>
      </p>
    </section>
  );
}
