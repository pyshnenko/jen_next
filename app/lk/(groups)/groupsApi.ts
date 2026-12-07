import type { User } from '@/src/types/frontGlobalTypes';

export type GroupUser = Pick<User, 'Id' | 'login' | 'name' | 'lastname'>;
export type GroupSummary = { id: number; name: string; description: string; avatarVersion: string | null };
export type GroupAssignment = { id: number; title: string; description: string };
export type StudyGroup = GroupSummary & { members: GroupUser[]; assignments: GroupAssignment[] };
export type GroupDetail = { group: StudyGroup; canManage: boolean; availableUsers: GroupUser[] };
export type GroupFormData = { name: string; description: string; avatar: File | null };
export type GroupsView =
  | { view: 'management'; groups: GroupSummary[] }
  | { view: 'student'; group: StudyGroup | null };

export function displayUser({ name, lastname, login }: GroupUser) {
  const fullName = [name, lastname].filter(Boolean).join(' ');
  return fullName ? `${fullName} (${login})` : login;
}

export function groupAvatarUrl(group: GroupSummary) {
  return group.avatarVersion ? `/api/groups/${group.id}/avatar?v=${encodeURIComponent(group.avatarVersion)}` : undefined;
}

async function requestGroups(path: string, options?: RequestInit) {
  const response = await fetch(`/api/groups${path}`, options);
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.error || 'Не удалось выполнить операцию с группами.');
  }
  return response;
}

export async function loadGroups(signal?: AbortSignal): Promise<GroupsView> {
  const response = await requestGroups('', { signal });
  return response.json();
}

export async function loadGroup(id: string | number, signal?: AbortSignal): Promise<GroupDetail> {
  const response = await requestGroups(`/${id}`, { signal });
  return response.json();
}

export async function saveGroup(data: GroupFormData, id?: number) {
  const body = new FormData();
  body.set('name', data.name);
  body.set('description', data.description);
  if (data.avatar) body.set('avatar', data.avatar);
  const response = await requestGroups(id ? `/${id}` : '', { method: id ? 'PATCH' : 'POST', body });
  if (id) return id;
  const result: { id: number } = await response.json();
  return result.id;
}

export async function deleteGroup(id: number) {
  await requestGroups(`/${id}`, { method: 'DELETE' });
}

export async function changeMembership(method: 'PUT' | 'DELETE', groupId: number, userId: number) {
  await requestGroups('', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groupId, userId }),
  });
}

export async function addAssignment(id: number, title: string, description: string) {
  await requestGroups(`/${id}/assignments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description }),
  });
}
