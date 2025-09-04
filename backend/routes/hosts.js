const express = require('express');
const router = express.Router();
const { StatusCodes } = require('http-status-codes');
const database = require('../utils/db');
const { authenticateToken, hashPassword, encryptPassword, decryptPassword } = require('../utils/auth');
const { logger } = require('../utils/logger');

/**
 * @summary Get all hosts
 */
router.get('/hosts', authenticateToken, async (req, res) => {
  try {
    const hosts = await database.all(`
      SELECT id, name, ip, user, become, ssh_common_args, 
             upgrade_all_packages, caddy, nodejs, nodejs_version, python, python_version,
             created_at, updated_at 
      FROM hosts ORDER BY name
    `);
    res.json({ hosts });
  } catch (error) {
    logger.error(`Fetch hosts error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to fetch hosts'
    });
  }
});

/**
 * @summary Get a specific host
 */
router.get('/hosts/:id', authenticateToken, async (req, res) => {
  try {
    const host = await database.get(`
      SELECT id, name, ip, user, become, ssh_common_args,
             upgrade_all_packages, caddy, nodejs, nodejs_version, python, python_version,
             created_at, updated_at 
      FROM hosts WHERE id = ?
    `, [req.params.id]);

    if (!host) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Host not found'
      });
    }

    res.json({ host });
  } catch (error) {
    logger.error(`Fetch host error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to fetch host'
    });
  }
});

/**
 * @summary Create a new host
 */
router.post('/hosts', authenticateToken, async (req, res) => {
  try {
    const {
      name,
      ip,
      user,
      pass,
      ssh_key_path,
      become,
      become_pass,
      ssh_common_args,
      upgrade_all_packages,
      caddy,
      nodejs,
      nodejs_version,
      python,
      python_version
    } = req.body;

    // Validate required fields
    if (!name || !ip || !user) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Name, IP, and user are required'
      });
    }

    // Validate that either password or ssh key is provided
    if (!pass && !ssh_key_path) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Either password or SSH key path is required'
      });
    }

    // Check if host name already exists
    const existingHost = await database.get('SELECT id FROM hosts WHERE name = ?', [name]);
    if (existingHost) {
      return res.status(StatusCodes.CONFLICT).json({
        error: 'Host with this name already exists'
      });
    }

    // Hash passwords if provided (encrypt SSH passwords instead of hashing)
    const encryptedPass = pass ? encryptPassword(pass) : null;
    const hashedBecomePass = become_pass ? await hashPassword(become_pass) : null;

    // Create host
    const result = await database.run(
      `INSERT INTO hosts (
        name, ip, user, pass, ssh_key_path, become, become_pass, ssh_common_args,
        upgrade_all_packages, caddy, nodejs, nodejs_version, python, python_version, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, ip, user, encryptedPass, ssh_key_path || null, become || false, 
        hashedBecomePass, ssh_common_args || '-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null',
        upgrade_all_packages !== undefined ? upgrade_all_packages : true,
        caddy !== undefined ? caddy : true,
        nodejs !== undefined ? nodejs : true,
        nodejs_version || 20,
        python !== undefined ? python : false,
        python_version || '3.9',
        req.user.userId
      ]
    );

    // Fetch the created host (without sensitive data)
    const createdHost = await database.get(`
      SELECT id, name, ip, user, become, ssh_common_args,
             upgrade_all_packages, caddy, nodejs, nodejs_version, python, python_version,
             created_at 
      FROM hosts WHERE id = ?
    `, [result.lastID]);

    logger.info(`Host created: ${name} by user ${req.user.userId}`);

    res.status(StatusCodes.CREATED).json({
      message: 'Host created successfully',
      host: createdHost
    });

  } catch (error) {
    logger.error(`Create host error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to create host'
    });
  }
});

/**
 * @summary Update a host
 */
router.put('/hosts/:id', authenticateToken, async (req, res) => {
  try {
    const hostId = req.params.id;
    const {
      name,
      ip,
      user,
      pass,
      ssh_key_path,
      become,
      become_pass,
      ssh_common_args,
      upgrade_all_packages,
      caddy,
      nodejs,
      nodejs_version,
      python,
      python_version
    } = req.body;

    // Check if host exists
    const existingHost = await database.get('SELECT id FROM hosts WHERE id = ?', [hostId]);
    if (!existingHost) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Host not found'
      });
    }

    // Check if name conflicts with another host
    if (name) {
      const nameConflict = await database.get('SELECT id FROM hosts WHERE name = ? AND id != ?', [name, hostId]);
      if (nameConflict) {
        return res.status(StatusCodes.CONFLICT).json({
          error: 'Another host with this name already exists'
        });
      }
    }

    // Hash/encrypt passwords if provided and not empty
    const encryptedPass = pass ? encryptPassword(pass) : null;
    const hashedBecomePass = become_pass ? await hashPassword(become_pass) : null;

    // Update host
    await database.run(
      `UPDATE hosts SET 
       name = COALESCE(?, name),
       ip = COALESCE(?, ip),
       user = COALESCE(?, user),
       pass = ?,
       ssh_key_path = ?,
       become = COALESCE(?, become),
       become_pass = ?,
       ssh_common_args = COALESCE(?, ssh_common_args),
       upgrade_all_packages = COALESCE(?, upgrade_all_packages),
       caddy = COALESCE(?, caddy),
       nodejs = COALESCE(?, nodejs),
       nodejs_version = COALESCE(?, nodejs_version),
       python = COALESCE(?, python),
       python_version = COALESCE(?, python_version),
       updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        name, ip, user, encryptedPass, ssh_key_path, become, hashedBecomePass, ssh_common_args,
        upgrade_all_packages, caddy, nodejs, nodejs_version, python, python_version,
        hostId
      ]
    );

    // Fetch updated host
    const updatedHost = await database.get(`
      SELECT id, name, ip, user, become, ssh_common_args,
             upgrade_all_packages, caddy, nodejs, nodejs_version, python, python_version,
             updated_at 
      FROM hosts WHERE id = ?
    `, [hostId]);

    logger.info(`Host updated: ${hostId} by user ${req.user.userId}`);

    res.json({
      message: 'Host updated successfully',
      host: updatedHost
    });

  } catch (error) {
    logger.error(`Update host error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to update host'
    });
  }
});

/**
 * @summary Delete a host
 */
router.delete('/hosts/:id', authenticateToken, async (req, res) => {
  try {
    const hostId = req.params.id;

    // Check if host exists
    const existingHost = await database.get('SELECT id, name FROM hosts WHERE id = ?', [hostId]);
    if (!existingHost) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Host not found'
      });
    }

    // Delete host
    await database.run('DELETE FROM hosts WHERE id = ?', [hostId]);

    logger.info(`Host deleted: ${existingHost.name} (${hostId}) by user ${req.user.userId}`);

    res.json({
      message: 'Host deleted successfully'
    });

  } catch (error) {
    logger.error(`Delete host error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to delete host'
    });
  }
});

/**
 * @summary Test ping connectivity to a host
 */
router.post('/hosts/:id/test-ping', authenticateToken, async (req, res) => {
  try {
    const hostId = req.params.id;
    
    // Get host information
    const host = await database.get('SELECT id, name, ip FROM hosts WHERE id = ?', [hostId]);
    if (!host) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Host not found'
      });
    }

    const { spawn } = require('child_process');
    
    // Use ping command based on OS - simplified for better reliability
    const isWindows = process.platform === 'win32';
    const isMac = process.platform === 'darwin';
    
    let pingCommand, pingArgs;
    
    if (isWindows) {
      pingCommand = 'ping';
      pingArgs = ['-n', '2', host.ip]; // 2 pings on Windows
    } else if (isMac) {
      pingCommand = 'ping';
      pingArgs = ['-c', '2', '-W', '5000', host.ip]; // 2 pings, 5 second timeout on Mac
    } else {
      pingCommand = 'ping';
      pingArgs = ['-c', '2', '-W', '5', host.ip]; // 2 pings, 5 second timeout on Linux
    }
    
    logger.info(`Running ping command: ${pingCommand} ${pingArgs.join(' ')}`);
    
    const pingProcess = spawn(pingCommand, pingArgs);
    let output = '';
    let errorOutput = '';
    
    // Set a timeout for the ping process
    const timeout = setTimeout(() => {
      pingProcess.kill('SIGTERM');
    }, 10000); // 10 second timeout
    
    pingProcess.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    pingProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });
    
    pingProcess.on('close', (code) => {
      clearTimeout(timeout);
      const success = code === 0;
      logger.info(`Ping test for ${host.name} (${host.ip}): ${success ? 'SUCCESS' : 'FAILED'} - Exit code: ${code}`);
      
      if (errorOutput) {
        logger.info(`Ping stderr: ${errorOutput}`);
      }
      
      // If ping fails, try a simple TCP connection test on common ports
      if (!success) {
        logger.info('Ping failed, trying TCP connectivity test...');
        const { exec } = require('child_process');
        
        // Test common ports: SSH (22), HTTP (80), HTTPS (443)
        const testPorts = [22, 80, 443];
        let tcpTestPromises = testPorts.map(port => {
          return new Promise((resolve) => {
            const ncCommand = `nc -z -w3 ${host.ip} ${port}`;
            exec(ncCommand, (error) => {
              resolve({ port, success: !error });
            });
          });
        });
        
        Promise.all(tcpTestPromises).then(results => {
          const openPorts = results.filter(r => r.success).map(r => r.port);
          const tcpSuccess = openPorts.length > 0;
          
          if (tcpSuccess) {
            logger.info(`TCP connectivity successful on ports: ${openPorts.join(', ')}`);
            res.json({
              success: false, // Still false for ping, but we have connectivity
              message: `Ping failed but TCP connectivity available on ports: ${openPorts.join(', ')}`,
              output: output,
              error: `ICMP ping blocked/filtered. TCP ports accessible: ${openPorts.join(', ')}`,
              tcpTest: { success: true, openPorts },
              host: {
                id: host.id,
                name: host.name,
                ip: host.ip
              }
            });
          } else {
            res.json({
              success: false,
              message: `Host unreachable (ICMP ping and TCP connections failed)`,
              output: output,
              error: errorOutput || 'No response to ping and no open TCP ports detected',
              tcpTest: { success: false, openPorts: [] },
              host: {
                id: host.id,
                name: host.name,
                ip: host.ip
              }
            });
          }
        });
      } else {
        res.json({
          success,
          message: 'Ping test successful',
          output: output,
          error: errorOutput,
          host: {
            id: host.id,
            name: host.name,
            ip: host.ip
          }
        });
      }
    });
    
    pingProcess.on('error', (error) => {
      clearTimeout(timeout);
      logger.error(`Ping test error for ${host.name} (${host.ip}): ${error.message}`);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to execute ping test',
        message: error.message
      });
    });

  } catch (error) {
    logger.error(`Ping test error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: 'Failed to test ping connectivity'
    });
  }
});

/**
 * @summary Test SSH connectivity to a host
 */
router.post('/hosts/:id/test-ssh', authenticateToken, async (req, res) => {
  try {
    const hostId = req.params.id;
    
    // Get host information including encrypted passwords
    const host = await database.get(`
      SELECT id, name, ip, user, pass, ssh_key_path, ssh_common_args 
      FROM hosts WHERE id = ?
    `, [hostId]);
    
    if (!host) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Host not found'
      });
    }

    const { spawn } = require('child_process');
    
    // Decrypt the password if it exists
    const plainPassword = host.pass ? decryptPassword(host.pass) : null;
    
    let sshCommand, sshArgs;
    
    if (plainPassword && !host.ssh_key_path) {
      // Use sshpass for password authentication
      sshCommand = 'sshpass';
      sshArgs = [
        '-p', plainPassword, // The decrypted password
        'ssh',
        '-o', 'ConnectTimeout=10',
        '-o', 'StrictHostKeyChecking=no',
        '-o', 'UserKnownHostsFile=/dev/null',
        '-o', 'LogLevel=ERROR',
        '-o', 'PasswordAuthentication=yes'
      ];
    } else {
      // Use regular SSH with key authentication
      sshCommand = 'ssh';
      sshArgs = [
        '-o', 'ConnectTimeout=10',
        '-o', 'StrictHostKeyChecking=no',
        '-o', 'UserKnownHostsFile=/dev/null',
        '-o', 'LogLevel=ERROR',
        '-o', 'BatchMode=yes'
      ];
    }
    
    if (host.ssh_common_args) {
      // Parse additional SSH arguments
      const additionalArgs = host.ssh_common_args.split(' ').filter(arg => arg.length > 0);
      sshArgs.push(...additionalArgs);
    }
    
    if (host.ssh_key_path) {
      sshArgs.push('-i', host.ssh_key_path);
    }
    
    sshArgs.push(`${host.user}@${host.ip}`, 'echo "SSH connection successful"');
    
    logger.info(`Running SSH command: ${sshCommand} ${sshArgs.filter(arg => arg !== plainPassword).join(' ')}`);
    
    const sshProcess = spawn(sshCommand, sshArgs);
    let output = '';
    let errorOutput = '';
    
    // Set a timeout for the SSH process
    const timeout = setTimeout(() => {
      sshProcess.kill('SIGTERM');
    }, 15000); // 15 second timeout
    
    sshProcess.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    sshProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });
    
    sshProcess.on('close', (code) => {
      clearTimeout(timeout);
      const success = code === 0;
      logger.info(`SSH test for ${host.name} (${host.user}@${host.ip}): ${success ? 'SUCCESS' : 'FAILED'} - Exit code: ${code}`);
      
      if (errorOutput) {
        logger.info(`SSH stderr: ${errorOutput}`);
      }
      
      let message = success ? 'SSH connection successful' : 'SSH connection failed';
      let error = errorOutput;
      
      // Provide more specific error messages
      if (!success) {
        if (errorOutput.includes('Permission denied')) {
          if (plainPassword && !host.ssh_key_path) {
            message = 'SSH authentication failed - incorrect password';
            error = 'The password provided is incorrect';
          } else {
            message = 'SSH authentication failed - check SSH key or credentials';
            error = 'Authentication failed with the provided SSH key or credentials';
          }
        } else if (errorOutput.includes('Connection refused')) {
          message = 'SSH connection refused';
          error = 'SSH service is not running or accessible on port 22';
        } else if (errorOutput.includes('No route to host') || errorOutput.includes('Network is unreachable')) {
          message = 'Network unreachable';
          error = 'Cannot reach the host - check network connectivity';
        } else if (errorOutput.includes('Connection timed out')) {
          message = 'SSH connection timed out';
          error = 'Connection attempt timed out - check firewall settings';
        }
      }
      
      res.json({
        success,
        message,
        output: output,
        error: error,
        host: {
          id: host.id,
          name: host.name,
          ip: host.ip,
          user: host.user
        }
      });
    });
    
    sshProcess.on('error', (error) => {
      clearTimeout(timeout);
      
      // Check if sshpass is not available
      if (error.code === 'ENOENT' && sshCommand === 'sshpass') {
        logger.error(`sshpass not found - falling back to port check`);
        
        // Fall back to checking if SSH port is accessible
        const { exec } = require('child_process');
        const ncCommand = `nc -z -w5 ${host.ip} 22`;
        
        exec(ncCommand, (ncError, stdout, stderr) => {
          if (ncError) {
            res.json({
              success: false,
              message: 'SSH port is not accessible',
              error: `Cannot connect to SSH port 22: ${ncError.message}`,
              host: {
                id: host.id,
                name: host.name,
                ip: host.ip,
                user: host.user
              }
            });
          } else {
            res.json({
              success: false,
              message: 'SSH port is accessible but sshpass is required for password authentication',
              error: 'Install sshpass to test password-based SSH connections',
              host: {
                id: host.id,
                name: host.name,
                ip: host.ip,
                user: host.user
              }
            });
          }
        });
      } else {
        logger.error(`SSH test error for ${host.name} (${host.user}@${host.ip}): ${error.message}`);
        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
          success: false,
          error: 'Failed to execute SSH test',
          message: error.message
        });
      }
    });

  } catch (error) {
    logger.error(`SSH test error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: 'Failed to test SSH connectivity'
    });
  }
});

/**
 * @summary Discover deployments from Caddy configuration
 */
router.post('/hosts/:id/discover-deployments', authenticateToken, async (req, res) => {
  try {
    const hostId = req.params.id;
    
    // Get host information including encrypted passwords
    const host = await database.get(`
      SELECT id, name, ip, user, pass, ssh_key_path, ssh_common_args 
      FROM hosts WHERE id = ?
    `, [hostId]);
    
    if (!host) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Host not found'
      });
    }

    const { spawn } = require('child_process');
    
    let command, args;
    
    if (host.pass) {
      // Check if sshpass is available
      const { execSync } = require('child_process');
      try {
        execSync('which sshpass', { stdio: 'ignore' });
      } catch (error) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'sshpass is not installed. Please install sshpass to use password authentication.'
        });
      }
      
      // Use sshpass for password authentication
      const decryptedPassword = decryptPassword(host.pass);
      command = 'sshpass';
      args = ['-p', decryptedPassword, 'ssh'];
      
      // Add SSH options
      args.push(
        '-o', 'ConnectTimeout=10',
        '-o', 'StrictHostKeyChecking=no',
        '-o', 'UserKnownHostsFile=/dev/null'
      );
      
      if (host.ssh_common_args) {
        const additionalArgs = host.ssh_common_args.split(' ').filter(arg => arg.length > 0);
        args.push(...additionalArgs);
      }
      
      args.push(`${host.user}@${host.ip}`, 'cat /etc/caddy/Caddyfile');
    } else if (host.ssh_key_path) {
      // Use SSH key authentication
      command = 'ssh';
      args = [
        '-o', 'ConnectTimeout=10',
        '-o', 'BatchMode=yes',
        '-o', 'StrictHostKeyChecking=no',
        '-o', 'UserKnownHostsFile=/dev/null',
        '-i', host.ssh_key_path
      ];
      
      if (host.ssh_common_args) {
        const additionalArgs = host.ssh_common_args.split(' ').filter(arg => arg.length > 0);
        args.push(...additionalArgs);
      }
      
      args.push(`${host.user}@${host.ip}`, 'cat /etc/caddy/Caddyfile');
    } else {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        error: 'No authentication method configured for this host'
      });
    }
    
    const sshProcess = spawn(command, args);
    let output = '';
    let errorOutput = '';
    
    sshProcess.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    sshProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });
    
    sshProcess.on('close', (code) => {
      const success = code === 0;
      logger.info(`Deployment discovery for ${host.name} (${host.user}@${host.ip}): ${success ? 'SUCCESS' : 'FAILED'}`);
      
      if (success) {
        // Log the raw Caddyfile content for debugging
        logger.info(`Caddyfile content length: ${output.length} characters`);
        logger.info(`Caddyfile content preview: ${output.substring(0, 200)}...`);
        
        // Parse Caddyfile content
        const deployments = parseCaddyfile(output);
        logger.info(`Parsed ${deployments.length} deployments from Caddyfile`);
        
        // Log each deployment for debugging
        deployments.forEach((deployment, index) => {
          logger.info(`Deployment ${index + 1}: ${JSON.stringify(deployment)}`);
        });
        
        res.json({
          success: true,
          message: `Discovered ${deployments.length} deployments from Caddyfile`,
          deployments: deployments,
          host: {
            id: host.id,
            name: host.name,
            ip: host.ip
          }
        });
      } else {
        // Provide more specific error messages
        let errorMessage = 'Failed to read Caddyfile';
        
        if (errorOutput.includes('No such file or directory') || errorOutput.includes('/etc/caddy/Caddyfile')) {
          errorMessage = 'Caddyfile not found at /etc/caddy/Caddyfile. Make sure Caddy is installed and configured.';
        } else if (errorOutput.includes('Permission denied')) {
          errorMessage = 'Permission denied accessing Caddyfile. The user may not have sufficient privileges.';
        } else if (errorOutput.includes('Connection refused') || errorOutput.includes('No route to host')) {
          errorMessage = 'Cannot connect to the server. Check network connectivity and SSH service.';
        } else if (errorOutput.includes('Authentication failed') || errorOutput.includes('Permission denied (publickey,password)')) {
          errorMessage = 'SSH authentication failed. Check credentials and authentication method.';
        } else if (errorOutput.trim()) {
          errorMessage = `SSH Error: ${errorOutput.trim()}`;
        }
        
        res.json({
          success: false,
          message: errorMessage,
          error: errorOutput,
          deployments: [],
          host: {
            id: host.id,
            name: host.name,
            ip: host.ip
          }
        });
      }
    });
    
    sshProcess.on('error', (error) => {
      logger.error(`Deployment discovery error for ${host.name} (${host.user}@${host.ip}): ${error.message}`);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to execute deployment discovery',
        message: error.message
      });
    });

  } catch (error) {
    logger.error(`Deployment discovery error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: 'Failed to discover deployments'
    });
  }
});

/**
 * @summary Test Caddyfile parsing with sample data
 */
router.post('/hosts/:id/test-caddyfile', authenticateToken, async (req, res) => {
  try {
    const hostId = req.params.id;
    
    // Get host information
    const host = await database.get('SELECT id, name, ip FROM hosts WHERE id = ?', [hostId]);
    if (!host) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Host not found'
      });
    }

    // Sample Caddyfile content based on your example
    const sampleCaddyfile = `# Marketing website
carledgr.com, www.carledgr.com {
    root * /var/www/carledgr/website
    file_server
    encode gzip
    
    # Enable logging
    log {
        output file /var/log/carledgr/website-access.log
    }
}

# Production frontend
app.carledgr.com {
    root * /var/www/carledgr/frontend/dist
    file_server
    encode gzip
    
    # Handle SPA routing
    try_files {path} /index.html
    
    # Enable logging
    log {
        output file /var/log/carledgr/frontend-access.log
    }
}

# Production backend API
api.carledgr.com {
    reverse_proxy localhost:3002
    encode gzip
    
    # Enable logging
    log {
        output file /var/log/carledgr/backend-access.log
    }
}

# Demo frontend
demo.carledgr.com {
    root * /var/www/carledgr-demo/frontend/dist
    file_server
    encode gzip
    
    # Handle SPA routing
    try_files {path} /index.html
    
    # Enable logging
    log {
        output file /var/log/carledgr-demo/frontend-access.log
    }
}

# Demo backend API
demo-api.carledgr.com {
    reverse_proxy localhost:3001
    encode gzip
    
    # Enable logging
    log {
        output file /var/log/carledgr-demo/backend-access.log
    }
}`;

    // Parse the sample Caddyfile
    const deployments = parseCaddyfile(sampleCaddyfile);
    
    res.json({
      success: true,
      message: 'Sample Caddyfile parsed successfully',
      deployments: deployments,
      host: {
        id: host.id,
        name: host.name,
        ip: host.ip
      }
    });

  } catch (error) {
    logger.error(`Caddyfile test error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: 'Failed to test Caddyfile parsing'
    });
  }
});

/**
 * Parse Caddyfile content to extract deployment information
 */
function parseCaddyfile(content) {
  const deployments = [];
  const lines = content.split('\n');
  
  logger.info(`Parsing Caddyfile with ${lines.length} lines`);
  
  let currentDeployment = null;
  let inBlock = false;
  let braceCount = 0;
  let blockContent = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Skip empty lines and comments
    if (!line || line.startsWith('#')) continue;
    
    logger.debug(`Processing line ${i + 1}: "${line}"`);
    
    // Count braces to track block depth
    const openBraces = (line.match(/{/g) || []).length;
    const closeBraces = (line.match(/}/g) || []).length;
    braceCount += openBraces - closeBraces;
    
    logger.debug(`Brace count: ${braceCount}, inBlock: ${inBlock}`);
    
    // If we're not in a block, check for domain definition
    if (!inBlock && braceCount <= 1) {
      // This could be a domain line like "carledgr.com, www.carledgr.com {"
      // or "api.carledgr.com {" or ":80 {"
      const domainMatch = line.match(/^((?:[a-zA-Z0-9.-]+(?:\.[a-zA-Z]{2,})?|:\d+)(?:\s*,\s*(?:[a-zA-Z0-9.-]+(?:\.[a-zA-Z]{2,})?|:\d+))*)\s*\{?/);
      if (domainMatch) {
        logger.info(`Found domain line: "${line}"`);
        
        // Extract primary domain (first one if multiple)
        const addresses = domainMatch[1].split(',').map(d => d.trim());
        const primaryAddress = addresses[0];
        
        currentDeployment = {
          domain: primaryAddress,
          aliases: addresses.length > 1 ? addresses.slice(1) : [],
          path: null,
          port: null,
          type: 'unknown',
          directives: []
        };
        
        logger.info(`Created deployment for address: ${primaryAddress}`);
        
        blockContent = [];
        
        // Check if there's an opening brace on the same line
        if (line.includes('{')) {
          inBlock = true;
          logger.debug(`Entered block for ${primaryAddress}`);
        }
      } else if (line === '{' && currentDeployment) {
        // Handle case where opening brace is on a separate line
        inBlock = true;
        logger.debug(`Entered block for ${currentDeployment.domain} (separate brace line)`);
      } else {
        logger.debug(`Line did not match domain pattern: "${line}"`);
      }
    } else if (inBlock && currentDeployment) {
      // We're inside a domain block, collect content
      if (!line.includes('}') || braceCount > 1) {
        blockContent.push(line);
        logger.debug(`Added to block content: "${line}"`);
      }
      
      // Parse specific directives
      if (line.includes('reverse_proxy')) {
        const proxyMatch = line.match(/reverse_proxy\s+([^\s{]+)/);
        if (proxyMatch) {
          const target = proxyMatch[1].trim();
          if (target.includes('localhost:') || target.includes('127.0.0.1:')) {
            const portMatch = target.match(/:(\d+)/);
            if (portMatch) {
              currentDeployment.port = parseInt(portMatch[1]);
              currentDeployment.type = 'backend';
              logger.debug(`Set as backend with port ${currentDeployment.port}`);
            }
          } else {
            // External proxy
            currentDeployment.type = 'proxy';
            currentDeployment.port = target;
            logger.debug(`Set as proxy to ${target}`);
          }
        }
        currentDeployment.directives.push('reverse_proxy');
      } else if (line.includes('file_server')) {
        currentDeployment.type = 'frontend';
        currentDeployment.directives.push('file_server');
        logger.debug(`Set as frontend (file_server)`);
      } else if (line.includes('root ')) {
        const rootMatch = line.match(/root\s+\*\s+(.+)|root\s+(.+)/);
        if (rootMatch) {
          currentDeployment.path = (rootMatch[1] || rootMatch[2]).trim();
          logger.debug(`Set root path: ${currentDeployment.path}`);
        }
        currentDeployment.directives.push('root');
      } else if (line.includes('php_fastcgi')) {
        currentDeployment.type = 'php';
        const phpMatch = line.match(/php_fastcgi\s+([^\s{]+)/);
        if (phpMatch) {
          currentDeployment.port = phpMatch[1].trim();
        }
        currentDeployment.directives.push('php_fastcgi');
        logger.debug(`Set as PHP application`);
      } else if (line.includes('try_files')) {
        currentDeployment.directives.push('try_files');
        logger.debug(`Added try_files directive`);
      } else if (line.includes('encode gzip')) {
        currentDeployment.directives.push('gzip');
        logger.debug(`Added gzip directive`);
      } else if (line.includes('log {')) {
        currentDeployment.directives.push('logging');
        logger.debug(`Added logging directive`);
      } else if (line.includes('handle_path')) {
        currentDeployment.directives.push('handle_path');
      } else if (line.includes('redir')) {
        currentDeployment.type = 'redirect';
        currentDeployment.directives.push('redirect');
      }
    }
    
    // If we close all braces, we're done with this deployment
    if (braceCount === 0 && inBlock && currentDeployment) {
      logger.info(`Completing deployment for ${currentDeployment.domain}`);
      
      // Final type determination
      if (currentDeployment.type === 'frontend' && currentDeployment.directives.includes('try_files')) {
        currentDeployment.type = 'spa';
      } else if (currentDeployment.type === 'unknown' && currentDeployment.directives.includes('file_server')) {
        currentDeployment.type = 'static';
      } else if (currentDeployment.type === 'unknown' && currentDeployment.directives.includes('redirect')) {
        currentDeployment.type = 'redirect';
      }
      
      // Add raw configuration for reference
      currentDeployment.rawConfig = blockContent.join('\n');
      
      logger.info(`Final deployment: ${JSON.stringify(currentDeployment)}`);
      
      deployments.push(currentDeployment);
      currentDeployment = null;
      inBlock = false;
      blockContent = [];
    }
  }
  
  logger.info(`Parsing complete. Found ${deployments.length} deployments`);
  
  return deployments;
}

module.exports = router;
