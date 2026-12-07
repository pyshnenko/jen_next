'use client';

import { Alert, Link, Stack, Typography } from '@mui/material';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import GroupCard from '../../GroupCard';
import { loadGroup, type GroupDetail } from '../../groupsApi';

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const [result, setResult] = useState<{ id: string; data: GroupDetail } | { id: string; error: string }>();

  useEffect(() => {
    const controller = new AbortController();
    loadGroup(id, controller.signal).then((data) => setResult({ id, data })).catch((error: Error) => {
      if (!controller.signal.aborted) setResult({ id, error: error.message });
    });
    return () => controller.abort();
  }, [id]);

  if (result?.id !== id) return <Typography role="status">Загрузка группы…</Typography>;
  if ('error' in result) return <Alert severity="error">{result.error}</Alert>;
  const { data } = result;

  return (
    <Stack spacing={2}>
      {data.canManage && <Link component={NextLink} href="/lk/groups" sx={{ alignSelf: 'flex-start' }}>Все группы</Link>}
      <GroupCard
        key={data.group.id}
        group={data.group}
        management={data.canManage ? {
          availableUsers: data.availableUsers,
          reload: async () => setResult({ id, data: await loadGroup(id) }),
        } : undefined}
      />
    </Stack>
  );
}
