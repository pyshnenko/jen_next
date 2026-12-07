'use client';

import { Alert, Paper, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import GroupCard from '../GroupCard';
import { loadGroups, type GroupsView } from '../groupsApi';

export default function MyGroupPage() {
  const [data, setData] = useState<GroupsView>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    loadGroups(controller.signal).then(setData).catch((error: Error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, []);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!data) return <Typography role="status">Загрузка группы…</Typography>;
  if (data.view === 'management') return <Alert severity="info">Вашей роли доступна вкладка «Группы».</Alert>;
  if (data.group) return <GroupCard group={data.group} />;

  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography variant="h5" component="h1">Моя группа</Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>Вас пока не добавили в группу.</Typography>
    </Paper>
  );
}
