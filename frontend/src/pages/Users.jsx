import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  Button,
  Alert,
  IconButton,
  Menu,
  MenuItem,
  Divider,
  Tabs,
  Tab,
  useTheme,
  useMediaQuery,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Paper,
  Card,
  CardContent,
  Chip
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Computer as ComputerIcon,
  Apps as AppsIcon,
  People as PeopleIcon,
  AccountCircle,
  Logout as LogoutIcon,
  Add as AddIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const Users = () => {
  const { user, logout, register } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  // States
  const [anchorEl, setAnchorEl] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });

  // Navigation items
  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon /> },
    { label: 'Hosts', path: '/hosts', icon: <ComputerIcon /> },
    { label: 'Applications', path: '/applications', icon: <AppsIcon /> },
    { label: 'Users', path: '/users', icon: <PeopleIcon /> },
  ];

  const currentTabIndex = navItems.findIndex(item => item.path === location.pathname);

  const handleTabChange = (event, newValue) => {
    const targetPath = navItems[newValue].path;
    navigate(targetPath);
  };

  const handleProfileMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    handleProfileMenuClose();
    logout();
    navigate('/login');
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      password: ''
    });
    setFormError('');
  };

  const handleAddUser = () => {
    resetForm();
    setShowForm(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      const result = await register(formData.name, formData.email, formData.password);
      if (result.success) {
        setShowForm(false);
        resetForm();
        showSuccess('User registered successfully!');
      } else {
        setFormError(result.error);
        showError('Failed to register user: ' + result.error);
      }
    } catch (err) {
      setFormError(err.message);
      showError('Failed to register user: ' + err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleFormCancel = () => {
    setShowForm(false);
    resetForm();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <Box sx={{ 
      width: '100vw',
      minHeight: '100vh',
      backgroundColor: 'white',
      display: 'flex',
      flexDirection: 'column',
      margin: 0,
      padding: 0,
      overflow: 'auto'
    }}>
      {/* Navigation Bar */}
      <AppBar position="static" elevation={1} sx={{ backgroundColor: 'primary.main' }}>
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ fontWeight: 600, mr: 4, color: 'white' }}>
            initPilot
          </Typography>
          
          <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center' }}>
            {isMobile ? (
              <Typography variant="h6" component="div" sx={{ color: 'white' }}>
                {navItems.find(item => item.path === location.pathname)?.label || 'Users'}
              </Typography>
            ) : (
              <Tabs
                value={currentTabIndex >= 0 ? currentTabIndex : 0}
                onChange={handleTabChange}
                sx={{
                  '& .MuiTab-root': {
                    color: 'rgba(255, 255, 255, 0.7)',
                    minWidth: 'auto',
                    '&.Mui-selected': {
                      color: 'white',
                    },
                  },
                  '& .MuiTabs-indicator': {
                    backgroundColor: 'white',
                  },
                }}
              >
                {navItems.map((item, index) => (
                  <Tab
                    key={item.path}
                    label={item.label}
                    icon={item.icon}
                    iconPosition="start"
                    sx={{
                      textTransform: 'none',
                      fontWeight: 500,
                      minHeight: 64,
                      px: 2,
                    }}
                  />
                ))}
              </Tabs>
            )}
          </Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Typography variant="body2" sx={{ mr: 2, display: { xs: 'none', sm: 'block' }, color: 'white' }}>
              Welcome, {user?.name || 'Admin User'}
            </Typography>
            <IconButton
              size="large"
              aria-label="account menu"
              onClick={handleProfileMenuOpen}
              color="inherit"
            >
              <AccountCircle />
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={handleProfileMenuClose}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <MenuItem onClick={handleProfileMenuClose}>
                <AccountCircle sx={{ mr: 1 }} fontSize="small" />
                Profile
              </MenuItem>
              <Divider />
              <MenuItem onClick={handleLogout}>
                <LogoutIcon sx={{ mr: 1 }} fontSize="small" />
                Logout
              </MenuItem>
            </Menu>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Main Content */}
      <Box sx={{ 
        flexGrow: 1, 
        backgroundColor: 'white',
        width: '100%',
        px: { xs: 2, sm: 3, md: 4 },
        py: 4
      }}>
        <Box sx={{ width: '100%' }}>
          {/* Page Header */}
          <Box mb={4} textAlign="center">
            <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 500, color: 'text.primary' }}>
              Users
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Manage system users and permissions
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box />
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleAddUser}
              sx={{ bgcolor: 'primary.main' }}
            >
              Register User
            </Button>
          </Box>

          {/* Current User Section */}
          <Paper sx={{ width: '100%', overflow: 'hidden', mb: 3 }}>
            <Box sx={{ p: 3 }}>
              <Typography variant="h6" component="h2" gutterBottom>
                Current User
              </Typography>
              
              <Card sx={{ mt: 2 }}>
                <CardContent>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body1" fontWeight={500}>
                        Name:
                      </Typography>
                      <Typography variant="body1" color="text.secondary">
                        {user?.name}
                      </Typography>
                    </Box>
                    
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body1" fontWeight={500}>
                        Email:
                      </Typography>
                      <Typography variant="body1" color="text.secondary">
                        {user?.email}
                      </Typography>
                    </Box>
                    
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body1" fontWeight={500}>
                        Role:
                      </Typography>
                      <Chip
                        label="Administrator"
                        color="primary"
                        variant="outlined"
                        size="small"
                      />
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Box>
          </Paper>

          {/* User Management Info */}
          <Paper sx={{ width: '100%', overflow: 'hidden' }}>
            <Box sx={{ p: 3 }}>
              <Typography variant="h6" component="h3" gutterBottom>
                User Management
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Currently, the system shows your current user information. Use the "Register User" button 
                to create additional users. In a future version, this will display a full list of all 
                system users with management capabilities.
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Box>

      {/* Register User Dialog */}
      <Dialog 
        open={showForm} 
        onClose={handleFormCancel}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle>
          Register New User
        </DialogTitle>
        <form onSubmit={handleFormSubmit}>
          <DialogContent>
            {formError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {formError}
              </Alert>
            )}

            <TextField
              name="name"
              label="Full Name"
              value={formData.name}
              onChange={handleInputChange}
              fullWidth
              required
              margin="dense"
            />

            <TextField
              name="email"
              label="Email Address"
              type="email"
              value={formData.email}
              onChange={handleInputChange}
              fullWidth
              required
              margin="dense"
            />

            <TextField
              name="password"
              label="Password"
              type="password"
              value={formData.password}
              onChange={handleInputChange}
              fullWidth
              required
              margin="dense"
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={handleFormCancel}>
              Cancel
            </Button>
            <Button 
              type="submit"
              variant="contained"
              disabled={formLoading}
            >
              {formLoading ? 'Creating...' : 'Create User'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default Users;
