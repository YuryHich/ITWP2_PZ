/** Единственное место цепочки, где имя действительно рисуется. */
export default function UserAvatar({ userName }) {
  const letter = (userName || '?').trim().charAt(0).toUpperCase();
  return (
    <span className="avatar">
      <span className="avatar-mark">{letter}</span>
      {userName}
    </span>
  );
}
