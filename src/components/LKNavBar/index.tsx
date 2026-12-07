"use client"
import React from 'react';
import AppBar from '@mui/material/AppBar';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Toolbar from '@mui/material/Toolbar';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Menu from '@mui/material/Menu';
import MenuIcon from '@mui/icons-material/Menu';
import Container from '@mui/material/Container';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import MenuItem from '@mui/material/MenuItem';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/src/hooks/useAuth';

const pages = [
  {title:'Проекты' ,ref:'/lk/project'}, 
  {title:'Задания', ref:'/lk/profile'}, 
  {title:'Уроки', ref:'/lk/profile'}
];
const pagesAdmin = [
  {title:'Проекты', ref:'/lk/project'}, 
  {title:'Задания', ref:'/lk/profile'}, 
  {title:'Уроки', ref:'/lk/profile'},
  {title:'Пользователи', ref:'/lk/admin'},
  {title:'VPN', ref:'/lk/vpn'}
];
const settings = ['Мой профиль', 'Настройки', "Обратная связь", "Выход"];

export default function LKNavBar():React.JSX.Element {
  const [anchorElNav, setAnchorElNav] = React.useState<null | HTMLElement>(null);
  const [anchorElUser, setAnchorElUser] = React.useState<null | HTMLElement>(null);
  const router = useRouter();
  const {user, logout} = useAuth();
  const access = user?.access ?? 0;
  const navigation = [...(access === 100 ? pagesAdmin : pages)];
  if (access >= 10) navigation.push({ title: 'Группы', ref: '/lk/groups' });
  if (access === 5) navigation.push({ title: 'Моя группа', ref: '/lk/my-group' });

  const handleOpenNavMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorElNav(event.currentTarget);
  };
  const handleOpenUserMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorElUser(event.currentTarget);
  };

  const handleCloseNavMenu = (ref: string) => {
    setAnchorElNav(null);
    router.push(ref);
  };

  const handleCloseNavMenu2 = () => {
    setAnchorElNav(null);
  };

  const handleCloseUserMenu = (val: string) => {
    if (val === 'Выход') {
      logout()
    } else if (val === 'Мой профиль') {
      router.push('/lk/profile')
    } else if (val === 'Обратная связь') {
      router.push('/lk/feedback')
    } else if (val === 'Настройки') {
      router.push('/lk/settings')
    }
    setAnchorElUser(null);
  };
    return (
      <AppBar className='navBar' position="fixed">
        <Container maxWidth="xl">
          <Toolbar disableGutters>
            <Box sx={{ flexGrow: 1, display: { xs: 'flex', md: 'none' } }}>
              <IconButton
                size="large"
                aria-label="account of current user"
                aria-controls="menu-appbar"
                aria-haspopup="true"
                onClick={handleOpenNavMenu}
                color="inherit"
              >
                <MenuIcon />
              </IconButton>
              <Menu
                id="menu-appbar"
                anchorEl={anchorElNav}
                anchorOrigin={{
                  vertical: 'bottom',
                  horizontal: 'left',
                }}
                keepMounted
                transformOrigin={{
                  vertical: 'top',
                  horizontal: 'left',
                }}
                open={Boolean(anchorElNav)}
                onClose={handleCloseNavMenu2}
                sx={{ display: { xs: 'block', md: 'none' } }}
              >
                {navigation.map((page) => (
                  <MenuItem key={page.title} onClick={()=>handleCloseNavMenu(page.ref)}>
                    <Typography sx={{ textAlign: 'center' }}>{page.title}</Typography>
                  </MenuItem>
                ))}
              </Menu>
              <Typography
                variant="h6"
                noWrap
                component="a"
                href="#app-bar-with-responsive-menu"
                sx={{
                  mr: 2,
                  display: { xs: 'none', md: 'flex' },
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  letterSpacing: '.3rem',
                  color: 'inherit',
                  textDecoration: 'none',
                }}
              >
                Code_Gap
              </Typography>
            </Box>
            <Link href='/'>
              <Image width={40} height={40} src="/jen/logo.png" alt="Logo" />
            </Link>
            <Typography
              variant="h5"
              noWrap
              component="a"
              href="#app-bar-with-responsive-menu"
              sx={{
                mr: 2,
                display: { xs: 'flex', md: 'none' },
                flexGrow: 1,
                fontFamily: 'monospace',
                fontWeight: 700,
                letterSpacing: '.3rem',
                color: 'inherit',
                textDecoration: 'none',
              }}
            >
              Code_Gap
            </Typography>
            <Box sx={{ flexGrow: 1, display: { xs: 'none', md: 'flex' }, justifyContent: 'center', gap: { md: 1, lg: 3 } }}>
              {navigation.map((page) => (
                <Button
                  key={page.title}
                  onClick={()=>handleCloseNavMenu(page.ref)}
                  sx={{ my: 2, color: 'white', display: 'block' }}
                >
                  {page.title}
                </Button>
              ))}
            </Box>
            <Box sx={{ flexGrow: 0 }}>
              <Tooltip title="Open settings">
                <IconButton onClick={handleOpenUserMenu} sx={{ p: 0 }}>
                  <Avatar alt="Remy Sharp" src="/static/images/avatar/2.jpg" />
                </IconButton>
              </Tooltip>
              <Menu
                sx={{ mt: '45px' }}
                id="menu-appbar"
                anchorEl={anchorElUser}
                anchorOrigin={{
                  vertical: 'top',
                  horizontal: 'right',
                }}
                keepMounted
                transformOrigin={{
                  vertical: 'top',
                  horizontal: 'right',
                }}
                open={Boolean(anchorElUser)}
                onClose={()=>handleCloseUserMenu('')}
              >
                {settings.map((setting) => (
                  <MenuItem key={setting} onClick={()=>handleCloseUserMenu(setting)}>
                    <Typography sx={{ textAlign: 'center' }}>{setting}</Typography>
                  </MenuItem>
                ))}
              </Menu>
            </Box>
          </Toolbar>
        </Container>
      </AppBar>
    )
}
