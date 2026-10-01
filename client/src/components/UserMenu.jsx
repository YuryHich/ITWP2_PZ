import UserAvatar from './UserAvatar';

/** Тоже не показывает имя сам, только передаёт следующему уровню. */
export default function UserMenu({ userName }) {
  return <UserAvatar userName={userName} />;
}
