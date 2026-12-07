import { NextResponse } from 'next/server';
import { forwardGroups } from '../forwardGroups';

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/');
  if (!/^\d+(?:\/(?:avatar|assignments))?$/.test(path)) {
    return NextResponse.json({ error: 'Группа не найдена.' }, { status: 404 });
  }
  return forwardGroups(request, `/${path}`);
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
