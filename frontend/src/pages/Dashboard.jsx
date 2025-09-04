import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Computer as ComputerIcon,
  Apps as AppsIcon,
  People as PeopleIcon,
  AccountCircle,
  Logout as LogoutIcon,
  NetworkPing as PingIcon,
  VpnKey as SSHIcon,
  Add as AddIcon,
  Circle as CircleIcon,
  Search as DiscoverIcon,
  Language as DomainIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import apiService from '../services/api';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  // States
  const [hosts, setHosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [anchorEl, setAnchorEl] = useState(null);
  const [hostStatuses, setHostStatuses] = useState({});
  const [pingLoading, setPingLoading] = useState({});
  const [sshLoading, setSSHLoading] = useState({});
  const [discoverLoading, setDiscoverLoading] = useState({});
  const [hostDeployments, setHostDeployments] = useState(() => {
    // Initialize from localStorage if available
    const saved = localStorage.getItem('hostDeployments');
    return saved ? JSON.parse(saved) : {};
  });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deploymentToDelete, setDeploymentToDelete] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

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

  // Auto-ping hosts when component loads
  useEffect(() => {
    if (hosts.length > 0) {
      hosts.forEach(host => {
        handlePing(host, true); // true parameter for silent operation
      });
    }
  }, [hosts]);

  const fetchHosts = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiService.getHosts();
      setHosts(Array.isArray(data) ? data : []);
      
      // Initialize host statuses
      const statuses = {};
      if (Array.isArray(data)) {
        data.forEach(host => {
          statuses[host.id] = { ping: 'unknown', ssh: 'unknown' };
        });
      }
      setHostStatuses(statuses);
    } catch (err) {
      setError('Failed to fetch hosts: ' + err.message);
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
    handleProfileMenuClose();
    logout();
    navigate('/login');
  };

  const handlePing = async (host, silent = false) => {
    setPingLoading(prev => ({ ...prev, [host.id]: true }));
    
    try {
      const result = await apiService.testPing(host.id);
      
      // Check if we have TCP connectivity even if ping failed
      const hasConnectivity = result.success || (result.tcpTest && result.tcpTest.success);
      
      setHostStatuses(prev => ({
        ...prev,
        [host.id]: {
          ...prev[host.id],
          ping: hasConnectivity ? 'online' : 'offline'
        }
      }));

      if (!silent) {
        if (result.success) {
          showSuccess(`Ping test successful for ${host.name}`);
        } else if (result.tcpTest && result.tcpTest.success) {
          showSuccess(`${host.name} is reachable via TCP (ports: ${result.tcpTest.openPorts.join(', ')}) - ICMP ping blocked`);
        } else {
          // Provide more detailed error message
          const errorMsg = result.error || result.message || 'Unknown error';
          if (errorMsg.includes('100.0% packet loss') || errorMsg.includes('Request timeout')) {
            showError(`${host.name} doesn't respond to ping (ICMP may be disabled for security)`);
          } else {
            showError(`Connectivity test failed for ${host.name}: ${errorMsg}`);
          }
        }
      }
    } catch (err) {
      setHostStatuses(prev => ({
        ...prev,
        [host.id]: {
          ...prev[host.id],
          ping: 'offline'
        }
      }));
      if (!silent) {
        showError(`Connectivity test failed for ${host.name}: ${err.message}`);
      }
    } finally {
      setPingLoading(prev => ({ ...prev, [host.id]: false }));
    }
  };

  const handleSSHTest = async (host) => {
    setSSHLoading(prev => ({ ...prev, [host.id]: true }));
    
    try {
      const result = await apiService.testSSH(host.id);
      
      setHostStatuses(prev => ({
        ...prev,
        [host.id]: {
          ...prev[host.id],
          ssh: result.success ? 'online' : 'offline'
        }
      }));

      if (result.success) {
        showSuccess(`SSH test successful for ${host.name}`);
      } else {
        // Provide more detailed error message
        const errorMsg = result.error || result.message || 'Unknown error';
        if (errorMsg.includes('Connection refused')) {
          showError(`SSH connection refused for ${host.name} (check if SSH is running on port 22)`);
        } else if (errorMsg.includes('timeout') || errorMsg.includes('No route to host')) {
          showError(`Cannot reach ${host.name} (network/firewall issue)`);
        } else if (errorMsg.includes('Permission denied') || errorMsg.includes('Authentication failed')) {
          showError(`SSH authentication failed for ${host.name} (check credentials/keys)`);
        } else {
          showError(`SSH failed for ${host.name}: ${errorMsg}`);
        }
      }
    } catch (err) {
      setHostStatuses(prev => ({
        ...prev,
        [host.id]: {
          ...prev[host.id],
          ssh: 'offline'
        }
      }));
      showError(`SSH test failed for ${host.name}: ${err.message}`);
    } finally {
      setSSHLoading(prev => ({ ...prev, [host.id]: false }));
    }
  };

  const handleDiscoverDeployments = async (host) => {
    setDiscoverLoading(prev => ({ ...prev, [host.id]: true }));
    
    try {
      const result = await apiService.discoverDeployments(host.id);
      
      if (result.success) {
        const newDeployments = {
          ...hostDeployments,
          [host.id]: result.deployments
        };
        setHostDeployments(newDeployments);
        // Save to localStorage
        localStorage.setItem('hostDeployments', JSON.stringify(newDeployments));
        showSuccess(`Discovered ${result.deployments.length} deployments on ${host.name}`);
      } else {
        showError(`Failed to discover deployments on ${host.name}: ${result.message}`);
      }
    } catch (err) {
      showError(`Failed to discover deployments on ${host.name}: ${err.message}`);
    } finally {
      setDiscoverLoading(prev => ({ ...prev, [host.id]: false }));
    }
  };

  const handleRediscoverDeployments = async () => {
    // Rediscover deployments for all hosts that have deployments
    const hostsWithDeployments = Object.keys(hostDeployments);
    for (const hostId of hostsWithDeployments) {
      const host = hosts.find(h => h.id.toString() === hostId);
      if (host) {
        await handleDiscoverDeployments(host);
      }
    }
  };

  const handleDeleteDeployment = (deployment, hostId) => {
    setDeploymentToDelete({ deployment, hostId });
    setDeleteDialogOpen(true);
    setDeleteConfirmText('');
  };

  const confirmDeleteDeployment = () => {
    if (deleteConfirmText === deploymentToDelete.deployment.domain) {
      if (window.confirm('This action cannot be reversed. Are you sure you want to delete this deployment?')) {
        // TODO: Implement actual delete functionality
        showError('Delete deployment functionality will be implemented');
        setDeleteDialogOpen(false);
        setDeploymentToDelete(null);
        setDeleteConfirmText('');
      }
    }
  };

  const handleTestCaddyfile = async (host) => {
    setDiscoverLoading(prev => ({ ...prev, [host.id]: true }));
    
    try {
      const result = await apiService.testCaddyfile(host.id);
      
      if (result.success) {
        const newDeployments = {
          ...hostDeployments,
          [host.id]: result.deployments
        };
        setHostDeployments(newDeployments);
        // Save to localStorage
        localStorage.setItem('hostDeployments', JSON.stringify(newDeployments));
        showSuccess(`Parsed sample Caddyfile - found ${result.deployments.length} deployments`);
      } else {
        showError(`Failed to parse sample Caddyfile: ${result.message}`);
      }
    } catch (err) {
      showError(`Failed to test Caddyfile parsing: ${err.message}`);
    } finally {
      setDiscoverLoading(prev => ({ ...prev, [host.id]: false }));
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'online': return 'success';
      case 'offline': return 'error';
      default: return 'default';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'online': return 'Online';
      case 'offline': return 'Offline';
      default: return 'Unknown';
    }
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
                {navItems.find(item => item.path === location.pathname)?.label || 'Dashboard'}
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
              Dashboard
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Overview of your servers and infrastructure
            </Typography>
          </Box>

          {/* Error Alert */}
          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          {/* Servers Section */}
          <Box sx={{ 
            backgroundColor: 'white', 
            borderRadius: 2, 
            p: 2.5, 
            border: '1px solid', 
            borderColor: 'grey.200'
          }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2.5}>
              <Box>
                <Typography variant="h5" component="h2" gutterBottom sx={{ fontWeight: 500 }}>
                  Servers
                </Typography>
              </Box>
            </Box>

            {loading ? (
              <Box display="flex" justifyContent="center" alignItems="center" py={8}>
                <CircularProgress size={40} />
              </Box>
            ) : hosts.length === 0 ? (
              <Box 
                display="flex" 
                flexDirection="column" 
                alignItems="center" 
                justifyContent="center" 
                py={8}
                textAlign="center"
              >
                <ComputerIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  No servers configured yet
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={3}>
                  Get started by adding your first server to manage your infrastructure.
                </Typography>
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => navigate('/hosts')}
                >
                  Add Your First Server
                </Button>
              </Box>
            ) : (
              <Grid container spacing={3} justifyContent="center">
                {hosts.map((host) => (
                  <Grid item xs={12} sm={6} md={4} lg={3} key={host.id}>
                    <Card 
                      sx={{ 
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        backgroundColor: 'white',
                        border: '1px solid',
                        borderColor: 'grey.200',
                        borderRadius: 2,
                        transition: 'all 0.2s ease-in-out',
                        '&:hover': {
                          transform: 'translateY(-4px)',
                          boxShadow: '0 8px 25px rgba(0,0,0,0.1)',
                          borderColor: 'primary.light'
                        }
                      }}
                    >
                      <CardContent sx={{ flexGrow: 1, p: 3 }}>
                        {/* Server Header */}
                        <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                          <Box display="flex" alignItems="center">
                            <ComputerIcon sx={{ mr: 1, color: 'primary.main' }} />
                            <Typography variant="h6" component="h3" noWrap sx={{ fontWeight: 500, mr: 1 }}>
                              {host.name}
                            </Typography>
                          </Box>
                          <Box display="flex" gap={1}>
                            <Chip
                              icon={<CircleIcon sx={{ fontSize: '0.8rem !important' }} />}
                              label={`Ping: ${getStatusText(hostStatuses[host.id]?.ping || 'unknown')}`}
                              size="small"
                              color={getStatusColor(hostStatuses[host.id]?.ping || 'unknown')}
                              variant="outlined"
                            />
                            <Chip
                              icon={<CircleIcon sx={{ fontSize: '0.8rem !important' }} />}
                              label={`SSH: ${getStatusText(hostStatuses[host.id]?.ssh || 'unknown')}`}
                              size="small"
                              color={getStatusColor(hostStatuses[host.id]?.ssh || 'unknown')}
                              variant="outlined"
                            />
                          </Box>
                        </Box>
                        
                        {/* Server Details */}
                        <Box mb={3}>
                          <Typography variant="body2" color="text.secondary" gutterBottom>
                            <strong>IP Address:</strong> {host.ip}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" gutterBottom>
                            <strong>User:</strong> {host.user}
                          </Typography>
                        </Box>
                      </CardContent>

                      {/* Action Buttons */}
                      <Box sx={{ p: 2, pt: 0, backgroundColor: 'grey.50' }}>
                        <Grid container spacing={1}>
                          <Grid item xs={4}>
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={pingLoading[host.id] ? <CircularProgress size={16} /> : <PingIcon />}
                              onClick={() => handlePing(host)}
                              disabled={pingLoading[host.id]}
                              fullWidth
                              sx={{ 
                                textTransform: 'none',
                                color: hostStatuses[host.id]?.ping === 'online' ? 'success.main' : 
                                       hostStatuses[host.id]?.ping === 'offline' ? 'error.main' : 'inherit',
                                borderColor: hostStatuses[host.id]?.ping === 'online' ? 'success.main' : 
                                            hostStatuses[host.id]?.ping === 'offline' ? 'error.main' : 'inherit'
                              }}
                            >
                              Test Ping
                            </Button>
                          </Grid>
                          <Grid item xs={4}>
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={sshLoading[host.id] ? <CircularProgress size={16} /> : <SSHIcon />}
                              onClick={() => handleSSHTest(host)}
                              disabled={sshLoading[host.id]}
                              fullWidth
                              sx={{ 
                                textTransform: 'none',
                                color: hostStatuses[host.id]?.ssh === 'online' ? 'success.main' : 
                                       hostStatuses[host.id]?.ssh === 'offline' ? 'error.main' : 'inherit',
                                borderColor: hostStatuses[host.id]?.ssh === 'online' ? 'success.main' : 
                                            hostStatuses[host.id]?.ssh === 'offline' ? 'error.main' : 'inherit'
                              }}
                            >
                              Test SSH
                            </Button>
                          </Grid>
                          <Grid item xs={4}>
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={discoverLoading[host.id] ? <CircularProgress size={16} /> : <DiscoverIcon />}
                              onClick={() => handleDiscoverDeployments(host)}
                              disabled={discoverLoading[host.id]}
                              fullWidth
                              sx={{ 
                                textTransform: 'none',
                                color: 'primary.main',
                                borderColor: 'primary.main'
                              }}
                            >
                              Discover Deployments
                            </Button>
                          </Grid>
                        </Grid>
                      </Box>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>

          {/* Deployments Section */}
          {Object.keys(hostDeployments).length > 0 && (
            <Box sx={{ 
              backgroundColor: 'white', 
              borderRadius: 2, 
              p: 3, 
              border: '1px solid', 
              borderColor: 'grey.200',
              mt: 4
            }}>
              <Box mb={3} display="flex" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="h5" component="h2" gutterBottom sx={{ fontWeight: 500 }}>
                    Discovered Deployments
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Deployments discovered from Caddy configuration files
                  </Typography>
                </Box>
                <Button
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  onClick={handleRediscoverDeployments}
                  sx={{ 
                    textTransform: 'none',
                    color: 'primary.main',
                    borderColor: 'primary.main'
                  }}
                >
                  Rediscover Deployments
                </Button>
              </Box>

              {Object.entries(hostDeployments).map(([hostId, deployments]) => {
                const host = hosts.find(h => h.id.toString() === hostId);
                if (!host || !deployments || deployments.length === 0) return null;

                return (
                  <Box key={hostId} sx={{ mb: 4 }}>
                    <Typography variant="h6" gutterBottom sx={{ 
                      display: 'flex', 
                      alignItems: 'center',
                      color: 'primary.main',
                      mb: 2
                    }}>
                      <ComputerIcon sx={{ mr: 1 }} />
                      {host.name} ({host.ip})
                    </Typography>
                    
                    <Grid container spacing={2}>
                      {deployments.map((deployment, index) => (
                        <Grid item xs={12} sm={6} md={4} key={index}>
                          <Card sx={{ 
                            border: '1px solid',
                            borderColor: 'grey.200',
                            borderRadius: 2,
                            transition: 'all 0.2s ease-in-out',
                            '&:hover': {
                              transform: 'translateY(-2px)',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                              borderColor: 'primary.light'
                            }
                          }}>
                            <CardContent sx={{ p: 2 }}>
                              <Box display="flex" alignItems="center" mb={1}>
                                <DomainIcon sx={{ mr: 1, color: 'primary.main' }} />
                                <Typography variant="h6" component="h3" noWrap sx={{ fontWeight: 500 }}>
                                  {deployment.domain}
                                </Typography>
                              </Box>
                              
                              <Box mb={2}>
                                <Chip
                                  label={deployment.type.toUpperCase()}
                                  size="small"
                                  color={
                                    deployment.type === 'backend' ? 'primary' :
                                    deployment.type === 'frontend' || deployment.type === 'spa' || deployment.type === 'static' ? 'secondary' :
                                    deployment.type === 'php' ? 'warning' :
                                    deployment.type === 'proxy' ? 'info' :
                                    deployment.type === 'redirect' ? 'error' : 'default'
                                  }
                                  sx={{ mb: 1 }}
                                />
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                  <strong>Domain:</strong> {deployment.domain}
                                </Typography>
                              </Box>
                              
                              {deployment.port && (
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                  <strong>Port:</strong> {deployment.port}
                                </Typography>
                              )}
                              
                              {deployment.path && (
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                  <strong>Root Path:</strong> {deployment.path}
                                </Typography>
                              )}
                              
                              {deployment.aliases && deployment.aliases.length > 0 && (
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                  <strong>Aliases:</strong> {deployment.aliases.join(', ')}
                                </Typography>
                              )}
                              
                              {deployment.directives && deployment.directives.length > 0 && (
                                <Typography variant="body2" color="text.secondary">
                                  <strong>Features:</strong> {deployment.directives.join(', ')}
                                </Typography>
                              )}
                            </CardContent>
                            
                            {/* Action Buttons */}
                            <Box sx={{ p: 2, pt: 0, backgroundColor: 'grey.50' }}>
                              <Grid container spacing={1}>
                                <Grid item xs={12}>
                                  <Button
                                    variant="outlined"
                                    size="small"
                                    color="error"
                                    fullWidth
                                    sx={{ 
                                      textTransform: 'none',
                                      fontSize: '0.75rem'
                                    }}
                                    onClick={() => handleDeleteDeployment(deployment, hostId)}
                                  >
                                    Delete Deployment
                                  </Button>
                                </Grid>
                              </Grid>
                            </Box>
                          </Card>
                        </Grid>
                      ))}
                    </Grid>
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>
      </Box>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ backgroundColor: 'error.main', color: 'white' }}>
          Danger Zone - Delete Deployment
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            This action will permanently delete the deployment and all its files. This action cannot be reversed.
          </Alert>
          {deploymentToDelete && (
            <>
              <Typography variant="body1" gutterBottom>
                You are about to delete the deployment: <strong>{deploymentToDelete.deployment.domain}</strong>
              </Typography>
              <Typography variant="body2" color="text.secondary" gutterBottom sx={{ mb: 2 }}>
                To confirm, please type the deployment domain name below:
              </Typography>
              <TextField
                fullWidth
                label={`Type "${deploymentToDelete.deployment.domain}" to confirm`}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                variant="outlined"
                size="small"
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>
            Cancel
          </Button>
          <Button 
            onClick={confirmDeleteDeployment}
            color="error"
            variant="contained"
            disabled={!deploymentToDelete || deleteConfirmText !== deploymentToDelete.deployment.domain}
          >
            Delete Deployment
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Dashboard;
