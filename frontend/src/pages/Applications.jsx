import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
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
  DialogContentText,
  Select,
  MenuItem as SelectMenuItem,
  Paper,
  Grid,
  Card,
  CardContent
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

const Applications = () => {
  const { user, logout } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  // States
  const [applications, setApplications] = useState([]);
  const [filteredApplications, setFilteredApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [anchorEl, setAnchorEl] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form states
  const [showForm, setShowForm] = useState(false);
  const [editingApplication, setEditingApplication] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  
  // Delete confirmation states
  const [deleteApplication, setDeleteApplication] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    application_type: 'backend',
    domain: '',
    port: '',
    github_repository: '',
    git_token: '',
    branch: 'main',
    ignore_patterns: '',
    runtime_environment: 'nodejs',
    nodejs_version: '18',
    build_command: '',
    build_directory: '',
    start_command: '',
    source_path: '/',
    caddy_source_path: '',
    post_deploy_script: '',
    health_check_endpoint: '',
    health_check_timeout: 30,
    log_directory: '',
    environment_variables: '',
    extra_files_configuration: ''
  });

  // Navigation items
  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon /> },
    { label: 'Hosts', path: '/hosts', icon: <ComputerIcon /> },
    { label: 'Applications', path: '/applications', icon: <AppsIcon /> },
    { label: 'Users', path: '/users', icon: <PeopleIcon /> },
  ];

  const currentTabIndex = navItems.findIndex(item => item.path === location.pathname);

  useEffect(() => {
    fetchApplications();
  }, []);

  useEffect(() => {
    filterApplications();
  }, [applications, searchTerm]);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError('');
      const applications = await apiService.getApplications();
      setApplications(applications || []);
    } catch (err) {
      setError('Failed to fetch applications');
      showError('Failed to fetch applications: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const filterApplications = () => {
    if (!searchTerm) {
      setFilteredApplications(applications);
    } else {
      const filtered = applications.filter(app =>
        app.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.domain?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.application_type.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredApplications(filtered);
    }
  };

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
      description: '',
      application_type: 'backend',
      domain: '',
      port: '',
      github_repository: '',
      git_token: '',
      branch: 'main',
      ignore_patterns: '',
      runtime_environment: 'nodejs',
      nodejs_version: '18',
      build_command: '',
      build_directory: '',
      start_command: '',
      source_path: '/',
      caddy_source_path: '',
      post_deploy_script: '',
      health_check_endpoint: '',
      health_check_timeout: 30,
      log_directory: '',
      environment_variables: '',
      extra_files_configuration: ''
    });
    setFormError('');
  };

  const handleAddApplication = () => {
    resetForm();
    setEditingApplication(null);
    setShowForm(true);
  };

  const handleEditApplication = (application) => {
    setFormData({
      name: application.name || '',
      description: application.description || '',
      application_type: application.application_type || 'backend',
      domain: application.domain || '',
      port: application.port?.toString() || '',
      github_repository: application.github_repository || '',
      git_token: application.git_token || '',
      branch: application.branch || 'main',
      ignore_patterns: application.ignore_patterns || '',
      runtime_environment: application.runtime_environment || 'nodejs',
      nodejs_version: application.nodejs_version?.toString() || '18',
      build_command: application.build_command || '',
      build_directory: application.build_directory || '',
      start_command: application.start_command || '',
      source_path: application.source_path || '/',
      caddy_source_path: application.caddy_source_path || '',
      post_deploy_script: application.post_deploy_script || '',
      health_check_endpoint: application.health_check_endpoint || '',
      health_check_timeout: application.health_check_timeout || 30,
      log_directory: application.log_directory || '',
      environment_variables: application.environment_variables || '',
      extra_files_configuration: application.extra_files_configuration || ''
    });
    setEditingApplication(application);
    setShowForm(true);
    setFormError('');
  };

  const handleDeleteClick = (application) => {
    setDeleteApplication(application);
  };

  const confirmDelete = async () => {
    if (!deleteApplication) return;

    try {
      setDeleteLoading(true);
      await apiService.deleteApplication(deleteApplication.id);
      setDeleteApplication(null);
      showSuccess('Application deleted successfully');
      fetchApplications();
    } catch (err) {
      showError('Failed to delete application: ' + err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      // Convert port to number if provided
      const submitData = {
        ...formData,
        port: formData.port ? parseInt(formData.port) : null,
        nodejs_version: formData.nodejs_version ? parseInt(formData.nodejs_version) : null,
        health_check_timeout: parseInt(formData.health_check_timeout)
      };

      if (editingApplication) {
        await apiService.updateApplication(editingApplication.id, submitData);
        showSuccess('Application updated successfully');
      } else {
        await apiService.createApplication(submitData);
        showSuccess('Application created successfully');
      }

      setShowForm(false);
      fetchApplications();
      resetForm();
    } catch (err) {
      setFormError(err.message);
      showError('Failed to save application: ' + err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleFormCancel = () => {
    setShowForm(false);
    resetForm();
    setEditingApplication(null);
  };

  const handleInputChange = (e) => {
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
                {navItems.find(item => item.path === location.pathname)?.label || 'Applications'}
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
              Applications
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Manage your deployable applications
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box />
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleAddApplication}
              sx={{ bgcolor: 'primary.main' }}
            >
              New Application
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          {/* Search */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <TextField
                fullWidth
                placeholder="Search applications..."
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

          {/* Applications Table */}
          <Card>
            <CardContent sx={{ p: 0 }}>
              <TableContainer>
                <Table stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Domain</TableCell>
                      <TableCell>Port</TableCell>
                      <TableCell>Runtime</TableCell>
                      <TableCell>Repository</TableCell>
                      <TableCell align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center">
                          <CircularProgress />
                        </TableCell>
                      </TableRow>
                    ) : filteredApplications.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center">
                          <Typography color="text.secondary">
                            {searchTerm ? 'No applications match your search' : 'No applications found'}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredApplications.map((app) => (
                        <TableRow key={app.id} hover>
                          <TableCell>
                            <Box>
                              <Typography variant="subtitle2" fontWeight={500}>
                                {app.name}
                              </Typography>
                              {app.description && (
                                <Typography variant="body2" color="text.secondary">
                                  {app.description}
                                </Typography>
                              )}
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={app.application_type}
                              color={app.application_type === 'backend' ? 'primary' : 'secondary'}
                              variant="outlined"
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            {app.domain || '-'}
                          </TableCell>
                          <TableCell>
                            {app.port || '-'}
                          </TableCell>
                          <TableCell>
                            {app.runtime_environment || '-'}
                            {app.nodejs_version && ` (${app.nodejs_version})`}
                          </TableCell>
                          <TableCell>
                            {app.github_repository ? (
                              <Typography variant="body2" sx={{ 
                                maxWidth: 200, 
                                overflow: 'hidden', 
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}>
                                {app.github_repository}
                              </Typography>
                            ) : '-'}
                          </TableCell>
                          <TableCell align="center">
                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                              <IconButton
                                size="small"
                                onClick={() => handleEditApplication(app)}
                                color="primary"
                              >
                                <EditIcon />
                              </IconButton>
                              <IconButton
                                size="small"
                                onClick={() => handleDeleteClick(app)}
                                color="error"
                              >
                                <DeleteIcon />
                              </IconButton>
                            </Box>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Box>
      </Box>

      {/* Add/Edit Application Dialog */}
      <Dialog 
        open={showForm} 
        onClose={handleFormCancel}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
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
          fontWeight: 600,
          py: 3
        }}>
          {editingApplication ? 'Edit Application' : 'Add New Application'}
        </DialogTitle>
        <form onSubmit={handleFormSubmit}>
          <DialogContent sx={{ 
            bgcolor: 'grey.50',
            py: 3,
            px: 3
          }}>
            {formError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {formError}
              </Alert>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {/* Basic Information Section */}
              <Box>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 600, mb: 3 }}>
                  Basic Information
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      name="name"
                      label="Application Name *"
                      value={formData.name}
                      onChange={handleInputChange}
                      fullWidth
                      required
                      margin="dense"
                      helperText="Unique identifier for your app (letters, numbers, hyphens, underscores)"
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth margin="dense">
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Application Type *
                      </Typography>
                      <Select
                        name="application_type"
                        value={formData.application_type}
                        onChange={handleInputChange}
                        required
                      >
                        <SelectMenuItem value="backend">Backend API</SelectMenuItem>
                        <SelectMenuItem value="static">Static Site</SelectMenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  
                  <Grid item xs={12} sm={8}>
                    <TextField
                      name="domain"
                      label="Domain *"
                      value={formData.domain}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="jsontoolsplus.com"
                      helperText="Domain where your app will be accessible"
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="port"
                      label="Port *"
                      type="number"
                      value={formData.port}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="3001"
                      helperText="Port your backend service runs on (e.g., 3001, 8080)"
                    />
                  </Grid>

                  <Grid item xs={12}>
                    <TextField
                      name="description"
                      label="Description"
                      value={formData.description}
                      onChange={handleInputChange}
                      fullWidth
                      multiline
                      rows={2}
                      margin="dense"
                      placeholder="Brief description of your application"
                    />
                  </Grid>
                </Grid>
              </Box>

              {/* Repository & Git Configuration Section */}
              <Box>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 600, mb: 3 }}>
                  Repository & Git Configuration
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={8}>
                    <TextField
                      name="github_repository"
                      label="GitHub Repository *"
                      value={formData.github_repository}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="aalzubidy/jsontoolsplus"
                      helperText="Format: owner/repository (not the full URL)"
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="branch"
                      label="Branch"
                      value={formData.branch}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="master"
                      helperText="Git branch to deploy from"
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      name="git_token"
                      label="Git Token *"
                      type="password"
                      value={formData.git_token}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="••••••••••••••••••"
                      helperText="GitHub Personal Access Token"
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      name="ignore_patterns"
                      label="Ignore Patterns (Optional)"
                      value={formData.ignore_patterns}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="README.md, pre-commit.sh, LICENSE"
                      helperText="Comma-separated list of files/patterns to ignore for deployment triggers"
                    />
                  </Grid>
                </Grid>
              </Box>

              {/* Runtime Configuration Section */}
              <Box>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 600, mb: 3 }}>
                  Runtime Configuration
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth margin="dense">
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Runtime Environment
                      </Typography>
                      <Select
                        name="runtime_environment"
                        value={formData.runtime_environment}
                        onChange={handleInputChange}
                      >
                        <SelectMenuItem value="nodejs">Node.js</SelectMenuItem>
                        <SelectMenuItem value="python">Python</SelectMenuItem>
                        <SelectMenuItem value="static">Static</SelectMenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      name="nodejs_version"
                      label="Node.js Version"
                      value={formData.nodejs_version}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="20"
                      helperText="Node.js version (14, 16, 18, 20, 22)"
                    />
                  </Grid>
                </Grid>
              </Box>

              {/* Deployment Commands Section */}
              <Box>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 600, mb: 3 }}>
                  Deployment Commands
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="build_command"
                      label="Build Command"
                      value={formData.build_command}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="npm ci"
                      helperText="Command to build your application (leave empty if not needed)"
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="start_command"
                      label="Start Command"
                      value={formData.start_command}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="npm start"
                      helperText="Command to start your application"
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="build_directory"
                      label="Build Directory (Frontend only)"
                      value={formData.build_directory}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="dist"
                      helperText="Directory where build outputs static files (e.g., dist, build, out)"
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      name="source_path"
                      label="Source Path"
                      value={formData.source_path}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="/"
                      helperText="Path within repo to deploy (e.g., /, /website, /frontend/dist)"
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      name="post_deploy_script"
                      label="Post-Deploy Script (Optional)"
                      value={formData.post_deploy_script}
                      onChange={handleInputChange}
                      fullWidth
                      multiline
                      rows={2}
                      margin="dense"
                      helperText="Optional script to run after deployment (e.g., database migrations)"
                    />
                  </Grid>
                </Grid>
              </Box>

              {/* Environment Variables Section */}
              <Box>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 600, mb: 3 }}>
                  Environment Variables
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <TextField
                      name="environment_variables"
                      label="Environment Variables (Optional)"
                      value={formData.environment_variables}
                      onChange={handleInputChange}
                      fullWidth
                      multiline
                      rows={3}
                      margin="dense"
                      placeholder="JSONTOOLSPLUS_CONFIG_FILE=/etc/jsontoolsplus/config.json, NODE_ENV=production"
                      helperText="Comma-separated environment variables in KEY=value format"
                    />
                  </Grid>
                </Grid>
              </Box>

              {/* Health Check & Logging Section */}
              <Box>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 600, mb: 3 }}>
                  Health Check & Logging
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="health_check_endpoint"
                      label="Health Check Endpoint"
                      value={formData.health_check_endpoint}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="/health"
                      helperText="Endpoint to check if your app is running"
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="health_check_timeout"
                      label="Health Check Timeout (seconds)"
                      type="number"
                      value={formData.health_check_timeout}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="30"
                      helperText="Timeout for health checks (5-300 seconds)"
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      name="log_directory"
                      label="Log Directory *"
                      value={formData.log_directory}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      placeholder="/var/log/jsontoolsplus"
                      helperText="Directory where logs will be stored"
                    />
                  </Grid>
                </Grid>
              </Box>

              {/* Extra Files Section */}
              <Box>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 600, mb: 3 }}>
                  Extra Files (Optional)
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <TextField
                      name="extra_files_configuration"
                      label="Extra Files Configuration"
                      value={formData.extra_files_configuration}
                      onChange={handleInputChange}
                      fullWidth
                      multiline
                      rows={2}
                      margin="dense"
                      placeholder="src/config/config.json:/etc/jsontoolsplus/config.json"
                      helperText="Comma-separated list in source:destination format for files to copy to specific locations"
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      name="caddy_source_path"
                      label="Caddy Source Path"
                      value={formData.caddy_source_path}
                      onChange={handleInputChange}
                      fullWidth
                      margin="dense"
                      helperText="Custom Caddy configuration path (if needed)"
                    />
                  </Grid>
                </Grid>
              </Box>
            </Box>
          </DialogContent>
          <DialogActions sx={{ 
            bgcolor: 'grey.50',
            px: 3,
            py: 2,
            gap: 1
          }}>
            <Button onClick={handleFormCancel} size="large">
              Cancel
            </Button>
            <Button 
              type="submit"
              variant="contained"
              disabled={formLoading}
              startIcon={<SaveIcon />}
              size="large"
              sx={{ minWidth: 150 }}
            >
              {formLoading ? 'Saving...' : 'Save Application'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteApplication)}
        onClose={() => setDeleteApplication(null)}
      >
        <DialogTitle>Delete Application</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the application "{deleteApplication?.name}"? 
            This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteApplication(null)}>
            Cancel
          </Button>
          <Button 
            onClick={confirmDelete}
            color="error"
            variant="contained"
            disabled={deleteLoading}
          >
            {deleteLoading ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Applications;
