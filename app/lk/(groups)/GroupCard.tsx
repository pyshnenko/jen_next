'use client';

import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Divider, IconButton, List, ListItem, ListItemText, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import GroupAvatar from './GroupAvatar';
import GroupFormDialog from './GroupFormDialog';
import { addAssignment, changeMembership, deleteGroup, displayUser, saveGroup, type GroupUser, type StudyGroup } from './groupsApi';

type GroupManagement = { availableUsers: GroupUser[]; reload: () => Promise<void> };

export default function GroupCard({ group, management }: { group: StudyGroup; management?: GroupManagement }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const availableUsers = management?.availableUsers;
  const selection = availableUsers?.some(({ Id }) => String(Id) === selectedId) ? selectedId : '';

  async function change(action: () => Promise<unknown>) {
    if (!management || busy) return false;
    setBusy(true);
    setError('');
    try {
      await action();
      await management.reload().catch(() => setError('Изменения сохранены. Обновите страницу, чтобы их увидеть.'));
      return true;
    } catch (error) {
      setError((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function removeGroup() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteGroup(group.id);
      router.replace('/lk/groups');
    } catch (error) {
      setError((error as Error).message);
      setConfirmDelete(false);
      setBusy(false);
    }
  }

  async function submitMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selection && await change(() => changeMembership('PUT', group.id, Number(selection)))) setSelectedId('');
  }

  async function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim() && await change(() => addAssignment(group.id, title, instructions))) {
      setTitle('');
      setInstructions('');
    }
  }

  return (
    <Paper className="glass-card-actions" variant="outlined" sx={{ p: { xs: 2, sm: 3, md: 4 }, borderRadius: 3 }}>
      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', sm: 'center' }}>
          <GroupAvatar group={group} size={80} />
          <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="h4" component="h1">{group.name}</Typography>
            {group.description && <Typography color="text.secondary" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>{group.description}</Typography>}
          </Box>
          {management && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button startIcon={<EditOutlined />} onClick={() => setEditing(true)} disabled={busy}>Редактировать</Button>
            <Button color="error" startIcon={<DeleteOutline />} onClick={() => setConfirmDelete(true)} disabled={busy}>Удалить</Button>
          </Stack>}
        </Stack>

        {error && <Alert severity="error">{error}</Alert>}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: { xs: 2, md: 3 }, alignItems: 'start' }}>
          <Paper component="section" variant="outlined" aria-labelledby="group-members-heading" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
            <Stack spacing={2}>
              <Typography id="group-members-heading" variant="h6" component="h2">Участники</Typography>
              {management && <Stack component="form" direction={{ xs: 'column', sm: 'row' }} spacing={1} onSubmit={submitMember}>
                <TextField select fullWidth size="small" label="Пользователь" value={selection} disabled={busy || !availableUsers?.length} onChange={(event) => setSelectedId(event.target.value)}>
                  {availableUsers?.map((user) => <MenuItem key={user.Id} value={String(user.Id)}>{displayUser(user)}</MenuItem>)}
                </TextField>
                <Button type="submit" variant="contained" disabled={busy || !selection}>Добавить</Button>
              </Stack>}
              {management && !availableUsers?.length && <Typography variant="body2" color="text.secondary">Нет пользователей, которых можно добавить.</Typography>}
              {group.members.length > 0 ? (
                <List dense disablePadding aria-label="Участники группы">
                  {group.members.map((member) => (
                    <ListItem key={member.Id} disableGutters secondaryAction={management && (
                      <IconButton aria-label={`Удалить из группы: ${displayUser(member)}`} color="error" disabled={busy} onClick={() => void change(() => changeMembership('DELETE', group.id, member.Id))}>
                        <PersonRemoveOutlined fontSize="small" />
                      </IconButton>
                    )}>
                      <ListItemText primary={displayUser(member)} sx={{ overflowWrap: 'anywhere' }} />
                    </ListItem>
                  ))}
                </List>
              ) : <Typography color="text.secondary">В группе пока нет участников.</Typography>}
            </Stack>
          </Paper>

          <Paper component="section" variant="outlined" aria-labelledby="group-assignments-heading" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
            <Stack spacing={2}>
              <Typography id="group-assignments-heading" variant="h6" component="h2">Задания</Typography>
              {management && <Stack component="form" spacing={1.5} onSubmit={submitAssignment}>
                <TextField fullWidth required size="small" label="Название задания" value={title} onChange={(event) => setTitle(event.target.value)} disabled={busy} slotProps={{ htmlInput: { maxLength: 120 } }} />
                <TextField fullWidth multiline minRows={2} maxRows={8} size="small" label="Описание задания" value={instructions} onChange={(event) => setInstructions(event.target.value)} disabled={busy} slotProps={{ htmlInput: { maxLength: 3000 } }} />
                <Button type="submit" variant="contained" disabled={busy || !title.trim()} sx={{ alignSelf: 'flex-start' }}>Добавить задание</Button>
              </Stack>}
              {group.assignments.length > 0 ? (
                <Stack component="ul" spacing={1.5} divider={<Divider component="li" />} aria-label="Задания группы" sx={{ listStyle: 'none', p: 0, m: 0, overflowWrap: 'anywhere' }}>
                  {group.assignments.map((assignment) => (
                    <Box component="li" key={assignment.id}>
                      <Typography variant="subtitle1" component="h3">{assignment.title}</Typography>
                      {assignment.description && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{assignment.description}</Typography>}
                    </Box>
                  ))}
                </Stack>
              ) : <Typography color="text.secondary">Заданий пока нет.</Typography>}
            </Stack>
          </Paper>
        </Box>
      </Stack>

      {editing && management && <GroupFormDialog group={group} onClose={() => setEditing(false)} onSave={async (data) => {
        await saveGroup(data, group.id);
        await management.reload().catch(() => setError('Изменения сохранены. Обновите страницу, чтобы их увидеть.'));
      }} />}
      {confirmDelete && management && <Dialog open onClose={busy ? undefined : () => setConfirmDelete(false)} aria-labelledby="delete-group-title">
        <DialogTitle id="delete-group-title">Удалить группу?</DialogTitle>
        <DialogContent><DialogContentText>Группа «{group.name}» и её задания будут удалены. Участники останутся в личном кабинете.</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} disabled={busy}>Отмена</Button>
          <Button color="error" onClick={() => void removeGroup()} disabled={busy}>Удалить группу</Button>
        </DialogActions>
      </Dialog>}
    </Paper>
  );
}
