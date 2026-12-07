'use client';

import { Alert, Box, Button, Card, CardActionArea, CardContent, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import GroupAvatar from '../GroupAvatar';
import GroupFormDialog from '../GroupFormDialog';
import { loadGroups, saveGroup, type GroupsView } from '../groupsApi';

export default function GroupsPage() {
  const router = useRouter();
  const [data, setData] = useState<GroupsView>();
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    loadGroups(controller.signal).then(setData).catch((error: Error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, []);

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
        <Typography variant="h4" component="h1">Группы</Typography>
        {data?.view === 'management' && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)}>Создать группу</Button>}
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && <Typography role="status">Загрузка групп…</Typography>}
      {data?.view === 'student' && <Alert severity="info">Состав вашей группы доступен во вкладке <Link href="/lk/my-group">«Моя группа»</Link>.</Alert>}
      {data?.view === 'management' && (
        data.groups.length === 0 ? <Typography color="text.secondary">Пока нет групп.</Typography> : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
            {data.groups.map((group) => (
              <Card key={group.id} variant="outlined" sx={{ borderRadius: 3 }}>
                <CardActionArea component={Link} href={`/lk/groups/${group.id}`} sx={{ height: '100%', display: 'block' }}>
                  <CardContent sx={{ height: '100%', p: 2.5 }}>
                    <Stack direction="row" spacing={2} alignItems="flex-start">
                      <GroupAvatar group={group} />
                      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                        <Typography variant="h6" component="h2">{group.name}</Typography>
                        {group.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>{group.description}</Typography>}
                      </Box>
                    </Stack>
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        )
      )}
      {creating && <GroupFormDialog onClose={() => setCreating(false)} onSave={async (form) => {
        const id = await saveGroup(form);
        router.push(`/lk/groups/${id}`);
      }} />}
    </Stack>
  );
}
