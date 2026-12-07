'use client';

import { Alert, Avatar, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { groupAvatarUrl, type GroupFormData, type GroupSummary } from './groupsApi';

export default function GroupFormDialog({ group, onClose, onSave }: {
  group?: GroupSummary;
  onClose: () => void;
  onSave: (data: GroupFormData) => Promise<void>;
}) {
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [avatar, setAvatar] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!avatar) return;
    const url = URL.createObjectURL(avatar);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar]);

  function chooseAvatar(file?: File) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError('Выберите изображение JPG, PNG или WebP размером до 2 МБ.');
      return;
    }
    setAvatar(file);
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave({ name, description, avatar });
      onClose();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={busy ? undefined : onClose} aria-labelledby="group-form-title">
      <form className="glass-card-actions" onSubmit={submit}>
        <DialogTitle id="group-form-title">{group ? 'Редактировать группу' : 'Создать группу'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar alt="" src={preview ?? (group && groupAvatarUrl(group))} sx={{ width: 64, height: 64, bgcolor: '#dcf1e7', color: '#245944' }}>
                <GroupsOutlined />
              </Avatar>
              <Stack spacing={0.5} alignItems="flex-start" sx={{ minWidth: 0 }}>
                <Button type="button" variant="outlined" size="small" onClick={() => inputRef.current?.click()} disabled={busy}>
                  {avatar || group?.avatarVersion ? 'Заменить аватар' : 'Загрузить аватар'}
                </Button>
                <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                  {avatar?.name ?? 'JPG, PNG или WebP, до 2 МБ'}
                </Typography>
                <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
                  chooseAvatar(event.target.files?.[0]);
                  event.target.value = '';
                }} />
              </Stack>
            </Stack>
            <TextField autoFocus fullWidth required label="Название группы" value={name} onChange={(event) => setName(event.target.value)} disabled={busy} slotProps={{ htmlInput: { maxLength: 100 } }} />
            <TextField fullWidth multiline minRows={2} maxRows={5} label="Краткое описание" value={description} onChange={(event) => setDescription(event.target.value)} disabled={busy} slotProps={{ htmlInput: { maxLength: 300 } }} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button type="button" onClick={onClose} disabled={busy}>Отмена</Button>
          <Button type="submit" variant="contained" disabled={busy || !name.trim()}>{group ? 'Сохранить' : 'Создать группу'}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
