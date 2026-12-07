import { NextResponse } from 'next/server';
import { LOCAL_API } from '@/src/lib/authSession';

export async function forwardGroups(request: Request, path = '') {
  const cookie = request.headers.get('cookie');
  if (!cookie) return NextResponse.json({ error: 'Войдите в личный кабинет.' }, { status: 401 });

  const contentType = request.headers.get('content-type');
  const options: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    headers: { cookie, ...(contentType ? { 'Content-Type': contentType } : {}) },
    cache: 'no-store',
    redirect: 'manual',
  };
  if (request.body) {
    options.body = request.body;
    options.duplex = 'half';
  }

  try {
    const response = await fetch(`${LOCAL_API}/groups${path}`, options);
    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'application/json',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Groups proxy error:', error);
    return NextResponse.json({ error: 'Сервис групп временно недоступен.' }, { status: 502 });
  }
}
