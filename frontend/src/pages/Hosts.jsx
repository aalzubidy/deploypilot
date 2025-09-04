import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  CircularProgress,
  Alert,
  IconButton,
  Menu,
  MenuItem,
  Divider,
  Tabs,
  Tab,
  Avatar,
  useTheme,
  useMediaQuery,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  Checkbox,
  FormGroup,
  DialogContentText
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Computer as ComputerIcon,
  Apps as AppsIcon,
  People as PeopleIcon,
  AccountCircle,
  Logout as LogoutIcon,
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Save as SaveIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import apiService from '../services/api';

const Hosts = () => {
  const { user, logout } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  // States
  const [hosts, setHosts] = useState([]);
  const [filteredHosts, setFilteredHosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [anchorEl, setAnchorEl] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form states
  const [showForm, setShowForm] = useState(false);
  const [editingHost, setEditingHost] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  
  // Delete confirmation states
  const [deleteHost, setDeleteHost] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    ip: '',
    user: '',
    authType: 'password', // 'password' or 'ssh_key'
    pass: '',
    ssh_key_path: '',
    become: false,
    become_pass: '',
    ssh_common_args: '-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null',
    upgrade_all_packages: true,
    caddy: true,
    nodejs: true,
    nodejs_version: 20,
    python: false,
    python_version: '3.9'
  });

  // Navigation items
  const navItems = [
    { path: '/', label: 'Dashboard', icon: <DashboardIcon /> },
    { path: '/hosts', label: 'Hosts', icon: <ComputerIcon /> },
    { path: '/applications', label: 'Applications', icon: <AppsIcon /> },
    { path: '/users', label: 'Users', icon: <PeopleIcon /> },
  ];

  const currentTabIndex = navItems.findIndex(item => item.path === location.pathname);

  useEffect(() => {
    fetchHosts();
  }, []);

  useEffect(() => {
    // Filter hosts based on search term
    const filtered = hosts.filter(host => 
      host.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      host.ip.toLowerCase().includes(searchTerm.toLowerCase()) ||
      host.user.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredHosts(filtered);
  }, [hosts, searchTerm]);

  const fetchHosts = async () => {
    try {
      setLoading(true);
      setError('');
      const hostsData = await apiService.getHosts();
      setHosts(Array.isArray(hostsData) ? hostsData : []);
    } catch (err) {
      showError('Failed to fetch hosts: ' + err.message);
      setHosts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    navigate(navItems[newValue].path);
  };

  const handleProfileMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    handleProfileMenuClose();
    navigate('/login');
  };

  const resetForm = () => {
    setFormData({
      name: '',
      ip: '',
      user: '',
      authType: 'password',
      pass: '',
      ssh_key_path: '',
      become: false,
      become_pass: '',
      ssh_common_args: '-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null',
      upgrade_all_packages: true,
      caddy: true,
      nodejs: true,
      nodejs_version: 20,
      python: false,
      python_version: '3.9'
    });
    setFormError('');
    setEditingHost(null);
  };

  const handleAddHost = () => {
    resetForm();
    setShowForm(true);
  };

  const handleEditHost = (host) => {
    setFormData({
      name: host.name || '',
      ip: host.ip || '',
      user: host.user || '',
      authType: host.ssh_key_path ? 'ssh_key' : 'password',
      pass: '',
      ssh_key_path: host.ssh_key_path || '',
      become: host.become || false,
      become_pass: '',
      ssh_common_args: host.ssh_common_args || '-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null',
      upgrade_all_packages: host.upgrade_all_packages !== undefined ? host.upgrade_all_packages : true,
      caddy: host.caddy !== undefined ? host.caddy : true,
      nodejs: host.nodejs !== undefined ? host.nodejs : true,
      nodejs_version: host.nodejs_version || 20,
      python: host.python !== undefined ? host.python : false,
      python_version: host.python_version || '3.9'
    });
    setEditingHost(host);
    setFormError('');
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    resetForm();
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      const submitData = {
        ...formData,
        pass: formData.authType === 'password' ? formData.pass : null,
        ssh_key_path: formData.authType === 'ssh_key' ? formData.ssh_key_path : null,
        become_pass: formData.become ? formData.become_pass : null
      };

      if (editingHost) {
        await apiService.updateHost(editingHost.id, submitData);
        showSuccess(`Host "${formData.name}" updated successfully`);
      } else {
        await apiService.createHost(submitData);
        showSuccess(`Host "${formData.name}" created successfully`);
      }

      await fetchHosts();
      handleCloseForm();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteHost = (host) => {
    setDeleteHost(host);
  };

  const confirmDelete = async () => {
    if (!deleteHost) return;

    setDeleteLoading(true);
    try {
      await apiService.deleteHost(deleteHost.id);
      showSuccess(`Host "${deleteHost.name}" deleted successfully`);
      await fetchHosts();
      setDeleteHost(null);
    } catch (err) {
      showError('Failed to delete host: ' + err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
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
                {navItems.find(item => item.path === location.pathname)?.label || 'Hosts'}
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
              Hosts
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Manage your server hosts and configurations
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box />
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleAddHost}
              sx={{ bgcolor: 'primary.main' }}
            >
              Add New Host
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          {/* Search Bar */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <TextField
                fullWidth
                placeholder="Search hosts by name, IP, or username..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                }}
              />
            </CardContent>
          </Card>

          {/* Hosts Table */}
          <Card>
            <CardContent sx={{ p: 0 }}>
              {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                  <CircularProgress />
                </Box>
              ) : (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Host Name</TableCell>
                        <TableCell>IP Address</TableCell>
                        <TableCell>Username</TableCell>
                        <TableCell align="center">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredHosts.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                            {searchTerm ? 'No hosts found matching your search.' : 'No hosts configured yet.'}
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredHosts.map((host) => (
                          <TableRow key={host.id} hover>
                            <TableCell>
                              <Typography variant="subtitle2" fontWeight="medium">
                                {host.name}
                              </Typography>
                            </TableCell>
                            <TableCell>{host.ip}</TableCell>
                            <TableCell>{host.user}</TableCell>
                            <TableCell align="center">
                              <IconButton
                                size="small"
                                onClick={() => handleEditHost(host)}
                                color="primary"
                              >
                                <EditIcon />
                              </IconButton>
                              <IconButton
                                size="small"
                                onClick={() => handleDeleteHost(host)}
                                color="error"
                              >
                                <DeleteIcon />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Box>
      </Box>

      {/* Add/Edit Host Dialog */}
      <Dialog 
        open={showForm} 
        onClose={handleCloseForm}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2,
            minHeight: '600px'
          }
        }}
      >
        <DialogTitle sx={{ 
          bgcolor: 'primary.main', 
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          gap: 2
        }}>
          <ComputerIcon />
          {editingHost ? 'Edit Host' : 'Add New Host'}
        </DialogTitle>
        
        <form onSubmit={handleFormSubmit}>
          <DialogContent sx={{ p: 3 }}>
            {formError && (
              <Alert severity="error" sx={{ mb: 3 }}>
                {formError}
              </Alert>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {/* Host Information Section */}
              <Box>
                <Typography variant="h6" sx={{ mb: 2, color: 'primary.main', fontWeight: 600 }}>
                  Host Information
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <TextField
                    fullWidth
                    label="Host Name"
                    name="name"
                    value={formData.name}
                    onChange={handleFormChange}
                    required
                    variant="outlined"
                  />
                  <TextField
                    fullWidth
                    label="IP Address"
                    name="ip"
                    value={formData.ip}
                    onChange={handleFormChange}
                    required
                    variant="outlined"
                    placeholder="192.168.1.100"
                  />
                  <TextField
                    fullWidth
                    label="Username"
                    name="user"
                    value={formData.user}
                    onChange={handleFormChange}
                    required
                    variant="outlined"
                  />
                </Box>
              </Box>

              {/* Authentication Section */}
              <Box>
                <Typography variant="h6" sx={{ mb: 2, color: 'primary.main', fontWeight: 600 }}>
                  Authentication
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <FormControl component="fieldset">
                    <RadioGroup
                      row
                      name="authType"
                      value={formData.authType}
                      onChange={handleFormChange}
                      sx={{ gap: 3 }}
                    >
                      <FormControlLabel 
                        value="password" 
                        control={<Radio />} 
                        label="Password Authentication" 
                      />
                      <FormControlLabel 
                        value="ssh_key" 
                        control={<Radio />} 
                        label="SSH Key Authentication" 
                      />
                    </RadioGroup>
                  </FormControl>

                  {formData.authType === 'password' ? (
                    <TextField
                      fullWidth
                      label="Password"
                      name="pass"
                      type="password"
                      value={formData.pass}
                      onChange={handleFormChange}
                      required={!editingHost}
                      variant="outlined"
                      helperText={editingHost ? "Leave empty to keep current password" : ""}
                    />
                  ) : (
                    <TextField
                      fullWidth
                      label="SSH Key Path"
                      name="ssh_key_path"
                      value={formData.ssh_key_path}
                      onChange={handleFormChange}
                      required
                      variant="outlined"
                      placeholder="/path/to/private/key"
                    />
                  )}
                </Box>
              </Box>

              {/* Sudo Configuration Section */}
              <Box>
                <Typography variant="h6" sx={{ mb: 2, color: 'primary.main', fontWeight: 600 }}>
                  Sudo Configuration
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={formData.become}
                        onChange={handleFormChange}
                        name="become"
                        color="primary"
                      />
                    }
                    label="Enable sudo (become) privileges"
                  />

                  {formData.become && (
                    <TextField
                      fullWidth
                      label="Sudo Password"
                      name="become_pass"
                      type="password"
                      value={formData.become_pass}
                      onChange={handleFormChange}
                      variant="outlined"
                      helperText={editingHost ? "Leave empty to keep current password" : "Leave empty to use same as SSH password"}
                    />
                  )}

                  <TextField
                    fullWidth
                    label="SSH Common Arguments"
                    name="ssh_common_args"
                    value={formData.ssh_common_args}
                    onChange={handleFormChange}
                    variant="outlined"
                    helperText="Additional SSH connection arguments"
                  />
                </Box>
              </Box>

              {/* System Configuration Section */}
              <Box>
                <Typography variant="h6" sx={{ mb: 2, color: 'primary.main', fontWeight: 600 }}>
                  System Configuration
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={formData.upgrade_all_packages}
                        onChange={handleFormChange}
                        name="upgrade_all_packages"
                        color="primary"
                      />
                    }
                    label="Upgrade all packages during deployment"
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={formData.caddy}
                        onChange={handleFormChange}
                        name="caddy"
                        color="primary"
                      />
                    }
                    label="Install and configure Caddy web server"
                  />
                  
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={formData.nodejs}
                          onChange={handleFormChange}
                          name="nodejs"
                          color="primary"
                        />
                      }
                      label="Install Node.js"
                    />
                    {formData.nodejs && (
                      <TextField
                        label="Version"
                        name="nodejs_version"
                        type="number"
                        value={formData.nodejs_version}
                        onChange={handleFormChange}
                        variant="outlined"
                        size="small"
                        sx={{ width: 100 }}
                      />
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={formData.python}
                          onChange={handleFormChange}
                          name="python"
                          color="primary"
                        />
                      }
                      label="Install Python"
                    />
                    {formData.python && (
                      <TextField
                        label="Version"
                        name="python_version"
                        value={formData.python_version}
                        onChange={handleFormChange}
                        variant="outlined"
                        size="small"
                        sx={{ width: 100 }}
                      />
                    )}
                  </Box>
                </Box>
              </Box>
            </Box>
          </DialogContent>
          
          <DialogActions sx={{ p: 3, bgcolor: 'grey.50' }}>
            <Button 
              onClick={handleCloseForm} 
              disabled={formLoading}
              variant="outlined"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="contained" 
              disabled={formLoading}
              startIcon={formLoading ? <CircularProgress size={20} /> : <SaveIcon />}
              sx={{ minWidth: 120 }}
            >
              {editingHost ? 'Update Host' : 'Create Host'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteHost)}
        onClose={() => setDeleteHost(null)}
      >
        <DialogTitle sx={{ color: 'error.main' }}>Delete Host</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the host <strong>"{deleteHost?.name}"</strong>? 
            <br />
            This action cannot be undone and will remove all associated configurations.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteHost(null)} disabled={deleteLoading}>
            Cancel
          </Button>
          <Button 
            onClick={confirmDelete} 
            color="error" 
            variant="contained"
            disabled={deleteLoading}
            startIcon={deleteLoading ? <CircularProgress size={20} /> : <DeleteIcon />}
          >
            Delete Host
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Hosts;
