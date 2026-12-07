import jwt from 'jsonwebtoken';
import type { User } from '@/src/types/frontGlobalTypes';

export const LOCAL_API = process.env.LOCAL_API_URL || 'http://localhost:4001';
export const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret';

type SessionUser = Pick<User, 'Id' | 'login' | 'access' | 'name' | 'lastname'>;

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  const token = request.headers.get('cookie')?.match(/(?:^|;\s*)token=([^;]+)/)?.[1];
  if (!token) return null;

  let identity;
  try {
    identity = jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
  if (typeof identity === 'string') return null;
  const { Id, login } = identity;
  if (typeof Id !== 'number' || typeof login !== 'string') return null;

  const response = await fetch(`${LOCAL_API}/users`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Users service unavailable');

  const users: User[] = await response.json();
  const user = users.find((candidate) => candidate.Id === Id && candidate.login === login);
  if (!user) return null;

  return { Id, login, name: user.name, lastname: user.lastname, access: user.access };
}
