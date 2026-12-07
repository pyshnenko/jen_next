import { Avatar } from '@mui/material';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { groupAvatarUrl, type GroupSummary } from './groupsApi';

export default function GroupAvatar({ group, size = 64 }: { group: GroupSummary; size?: number }) {
  return (
    <Avatar alt="" src={groupAvatarUrl(group)} sx={{ width: size, height: size, bgcolor: '#dcf1e7', color: '#245944' }}>
      <GroupsOutlined sx={{ fontSize: size * 0.48 }} />
    </Avatar>
  );
}
