const express = require('express');
const router = express.Router();
const { StatusCodes } = require('http-status-codes');
const database = require('../utils/db');
const { authenticateToken } = require('../utils/auth');
const { logger } = require('../utils/logger');

/**
 * @summary Get deployment history
 */
router.get('/deployments', authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const deployments = await database.all(
      `SELECT d.*, u.name as started_by_name, u.email as started_by_email
       FROM deployment_history d
       LEFT JOIN users u ON d.started_by = u.id
       ORDER BY d.started_at DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    // Parse JSON fields
    const formattedDeployments = deployments.map(deployment => ({
      ...deployment,
      applications: JSON.parse(deployment.applications || '[]'),
      hosts: JSON.parse(deployment.hosts || '[]')
    }));

    // Get total count for pagination
    const totalResult = await database.get('SELECT COUNT(*) as total FROM deployment_history');
    const total = totalResult.total;

    res.json({
      deployments: formattedDeployments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    logger.error(`Fetch deployments error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to fetch deployment history'
    });
  }
});

/**
 * @summary Get a specific deployment
 */
router.get('/deployments/:id', authenticateToken, async (req, res) => {
  try {
    const deployment = await database.get(
      `SELECT d.*, u.name as started_by_name, u.email as started_by_email
       FROM deployment_history d
       LEFT JOIN users u ON d.started_by = u.id
       WHERE d.id = ?`,
      [req.params.id]
    );

    if (!deployment) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Deployment not found'
      });
    }

    // Parse JSON fields
    const formattedDeployment = {
      ...deployment,
      applications: JSON.parse(deployment.applications || '[]'),
      hosts: JSON.parse(deployment.hosts || '[]')
    };

    res.json({ deployment: formattedDeployment });
  } catch (error) {
    logger.error(`Fetch deployment error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to fetch deployment'
    });
  }
});

/**
 * @summary Create a new deployment record
 */
router.post('/deployments', authenticateToken, async (req, res) => {
  try {
    const {
      deployment_name,
      applications,
      hosts,
      status = 'pending'
    } = req.body;

    // Validate required fields
    if (!applications || !hosts || !Array.isArray(applications) || !Array.isArray(hosts)) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Applications and hosts arrays are required'
      });
    }

    if (applications.length === 0 || hosts.length === 0) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'At least one application and one host are required'
      });
    }

    // Validate status
    const validStatuses = ['pending', 'running', 'success', 'failed'];
    if (!validStatuses.includes(status)) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
      });
    }

    // Verify applications exist
    for (const appId of applications) {
      const app = await database.get('SELECT id FROM applications WHERE id = ?', [appId]);
      if (!app) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          error: `Application with ID ${appId} not found`
        });
      }
    }

    // Verify hosts exist
    for (const hostId of hosts) {
      const host = await database.get('SELECT id FROM hosts WHERE id = ?', [hostId]);
      if (!host) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          error: `Host with ID ${hostId} not found`
        });
      }
    }

    // Create deployment record
    const result = await database.run(
      `INSERT INTO deployment_history (deployment_name, applications, hosts, status, started_by)
       VALUES (?, ?, ?, ?, ?)`,
      [
        deployment_name,
        JSON.stringify(applications),
        JSON.stringify(hosts),
        status,
        req.user.userId
      ]
    );

    // Fetch the created deployment
    const createdDeployment = await database.get(
      `SELECT d.*, u.name as started_by_name, u.email as started_by_email
       FROM deployment_history d
       LEFT JOIN users u ON d.started_by = u.id
       WHERE d.id = ?`,
      [result.lastID]
    );

    // Parse JSON fields
    const formattedDeployment = {
      ...createdDeployment,
      applications: JSON.parse(createdDeployment.applications || '[]'),
      hosts: JSON.parse(createdDeployment.hosts || '[]')
    };

    logger.info(`Deployment created: ${result.lastID} by user ${req.user.userId}`);

    res.status(StatusCodes.CREATED).json({
      message: 'Deployment record created successfully',
      deployment: formattedDeployment
    });

  } catch (error) {
    logger.error(`Create deployment error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to create deployment record'
    });
  }
});

/**
 * @summary Update a deployment record
 */
router.put('/deployments/:id', authenticateToken, async (req, res) => {
  try {
    const deploymentId = req.params.id;
    const {
      status,
      ansible_output,
      error_message,
      completed_at
    } = req.body;

    // Check if deployment exists
    const existingDeployment = await database.get(
      'SELECT id FROM deployment_history WHERE id = ?',
      [deploymentId]
    );
    if (!existingDeployment) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Deployment not found'
      });
    }

    // Validate status if provided
    if (status) {
      const validStatuses = ['pending', 'running', 'success', 'failed'];
      if (!validStatuses.includes(status)) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
        });
      }
    }

    // Build dynamic update query
    const updateFields = [];
    const updateValues = [];
    
    if (status !== undefined) {
      updateFields.push('status = ?');
      updateValues.push(status);
    }
    
    if (ansible_output !== undefined) {
      updateFields.push('ansible_output = ?');
      updateValues.push(ansible_output);
    }
    
    if (error_message !== undefined) {
      updateFields.push('error_message = ?');
      updateValues.push(error_message);
    }
    
    if (completed_at !== undefined) {
      updateFields.push('completed_at = ?');
      updateValues.push(completed_at);
    }

    if (updateFields.length === 0) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'No valid fields to update'
      });
    }

    updateValues.push(deploymentId);

    // Update deployment
    await database.run(
      `UPDATE deployment_history SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Fetch updated deployment
    const updatedDeployment = await database.get(
      `SELECT d.*, u.name as started_by_name, u.email as started_by_email
       FROM deployment_history d
       LEFT JOIN users u ON d.started_by = u.id
       WHERE d.id = ?`,
      [deploymentId]
    );

    // Parse JSON fields
    const formattedDeployment = {
      ...updatedDeployment,
      applications: JSON.parse(updatedDeployment.applications || '[]'),
      hosts: JSON.parse(updatedDeployment.hosts || '[]')
    };

    logger.info(`Deployment updated: ${deploymentId} by user ${req.user.userId}`);

    res.json({
      message: 'Deployment updated successfully',
      deployment: formattedDeployment
    });

  } catch (error) {
    logger.error(`Update deployment error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to update deployment'
    });
  }
});

/**
 * @summary Delete a deployment record
 */
router.delete('/deployments/:id', authenticateToken, async (req, res) => {
  try {
    const deploymentId = req.params.id;

    // Check if deployment exists
    const existingDeployment = await database.get(
      'SELECT id FROM deployment_history WHERE id = ?',
      [deploymentId]
    );
    if (!existingDeployment) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Deployment not found'
      });
    }

    // Delete deployment
    await database.run('DELETE FROM deployment_history WHERE id = ?', [deploymentId]);

    logger.info(`Deployment deleted: ${deploymentId} by user ${req.user.userId}`);

    res.json({
      message: 'Deployment record deleted successfully'
    });

  } catch (error) {
    logger.error(`Delete deployment error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to delete deployment record'
    });
  }
});

module.exports = router;
