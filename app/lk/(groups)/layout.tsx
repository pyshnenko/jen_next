import { Container } from '@mui/material';
import LKNavBar from '@/src/components/LKNavBar';
import type { ReactNode } from 'react';

export default function GroupsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <LKNavBar />
      <Container maxWidth="lg" sx={{ pt: { xs: 10, md: 12 }, pb: 4 }}>
        {children}
      </Container>
    </>
  );
}
