import { NextResponse } from 'next/server';
import { getSessionUser, LOCAL_API } from '@/src/lib/authSession';

export async function PUT(req: Request) {
  try {
    const { login, acc } = await req.json();
    if (!login || !acc) {
      return NextResponse.json({ message: 'Missing credentials' }, { status: 400 });
    }

    const user = await getSessionUser(req);
    if (!user || user.access < 10) {
      return NextResponse.json({ error: 'no permissions' }, { status: 401 });
    }

    const response = await fetch(`${LOCAL_API}/access`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login, acc }),
    });
    if (!response.ok) {
      return NextResponse.json({ error: 'error from DB' }, { status: 500 });
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error('Permission update failed', error);
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
  }
}
