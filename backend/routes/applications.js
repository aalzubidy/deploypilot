const express = require('express');
const router = express.Router();
const { StatusCodes } = require('http-status-codes');
const database = require('../utils/db');
const { authenticateToken } = require('../utils/auth');
const { logger } = require('../utils/logger');

/**
 * @summary Get all applications
 */
router.get('/applications', authenticateToken, async (req, res) => {
  try {
    const applications = await database.all(
      'SELECT * FROM applications ORDER BY name'
    );
    res.json({ applications });
  } catch (error) {
    logger.error(`Fetch applications error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to fetch applications'
    });
  }
});

/**
 * @summary Get a specific application
 */
router.get('/applications/:id', authenticateToken, async (req, res) => {
  try {
    const application = await database.get(
      'SELECT * FROM applications WHERE id = ?',
      [req.params.id]
    );

    if (!application) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Application not found'
      });
    }

    res.json({ application });
  } catch (error) {
    logger.error(`Fetch application error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to fetch application'
    });
  }
});

/**
 * @summary Create a new application
 */
router.post('/applications', authenticateToken, async (req, res) => {
  try {
    const {
      name,
      description,
      application_type,
      domain,
      port,
      github_repository,
      git_token,
      branch,
      ignore_patterns,
      runtime_environment,
      nodejs_version,
      build_required,
      build_command,
      build_directory,
      start_required,
      start_command,
      source_path,
      caddy_source_path,
      post_deploy_script,
      health_check_endpoint,
      health_check_timeout,
      log_directory,
      environment_variables,
      extra_files_configuration
    } = req.body;

    // Validate required fields
    if (!name || !application_type) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Name and application_type are required'
      });
    }

    // Validate application_type
    if (!['backend', 'static'].includes(application_type)) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'application_type must be either "backend" or "static"'
      });
    }

    // Check if application name already exists
    const existingApp = await database.get('SELECT id FROM applications WHERE name = ?', [name]);
    if (existingApp) {
      return res.status(StatusCodes.CONFLICT).json({
        error: 'Application with this name already exists'
      });
    }

    // Create application
    const result = await database.run(
      `INSERT INTO applications (
        name, description, application_type, domain, port, github_repository, git_token,
        branch, ignore_patterns, runtime_environment, nodejs_version, build_required,
        build_command, build_directory, start_required, start_command, source_path,
        caddy_source_path, post_deploy_script, health_check_endpoint, health_check_timeout,
        log_directory, environment_variables, extra_files_configuration, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, description, application_type, domain, port, github_repository, git_token,
        branch || 'main', ignore_patterns, runtime_environment, nodejs_version,
        build_required || false, build_command, build_directory, start_required || false,
        start_command, source_path || '/', caddy_source_path, post_deploy_script,
        health_check_endpoint, health_check_timeout || 30, log_directory,
        environment_variables, extra_files_configuration, req.user.userId
      ]
    );

    // Fetch the created application
    const createdApplication = await database.get(
      'SELECT * FROM applications WHERE id = ?',
      [result.lastID]
    );

    logger.info(`Application created: ${name} by user ${req.user.userId}`);

    res.status(StatusCodes.CREATED).json({
      message: 'Application created successfully',
      application: createdApplication
    });

  } catch (error) {
    logger.error(`Create application error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to create application'
    });
  }
});

/**
 * @summary Update an application
 */
router.put('/applications/:id', authenticateToken, async (req, res) => {
  try {
    const applicationId = req.params.id;
    const updateData = req.body;

    // Check if application exists
    const existingApp = await database.get('SELECT id FROM applications WHERE id = ?', [applicationId]);
    if (!existingApp) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Application not found'
      });
    }

    // Validate application_type if provided
    if (updateData.application_type && !['backend', 'static'].includes(updateData.application_type)) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'application_type must be either "backend" or "static"'
      });
    }

    // Check if name conflicts with another application
    if (updateData.name) {
      const nameConflict = await database.get(
        'SELECT id FROM applications WHERE name = ? AND id != ?',
        [updateData.name, applicationId]
      );
      if (nameConflict) {
        return res.status(StatusCodes.CONFLICT).json({
          error: 'Another application with this name already exists'
        });
      }
    }

    // Build dynamic update query
    const updateFields = [];
    const updateValues = [];
    
    const allowedFields = [
      'name', 'description', 'application_type', 'domain', 'port', 'github_repository',
      'git_token', 'branch', 'ignore_patterns', 'runtime_environment', 'nodejs_version',
      'build_required', 'build_command', 'build_directory', 'start_required', 'start_command',
      'source_path', 'caddy_source_path', 'post_deploy_script', 'health_check_endpoint',
      'health_check_timeout', 'log_directory', 'environment_variables', 'extra_files_configuration'
    ];

    allowedFields.forEach(field => {
      if (updateData.hasOwnProperty(field)) {
        updateFields.push(`${field} = ?`);
        updateValues.push(updateData[field]);
      }
    });

    if (updateFields.length === 0) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'No valid fields to update'
      });
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(applicationId);

    // Update application
    await database.run(
      `UPDATE applications SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Fetch updated application
    const updatedApplication = await database.get(
      'SELECT * FROM applications WHERE id = ?',
      [applicationId]
    );

    logger.info(`Application updated: ${applicationId} by user ${req.user.userId}`);

    res.json({
      message: 'Application updated successfully',
      application: updatedApplication
    });

  } catch (error) {
    logger.error(`Update application error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to update application'
    });
  }
});

/**
 * @summary Delete an application
 */
router.delete('/applications/:id', authenticateToken, async (req, res) => {
  try {
    const applicationId = req.params.id;

    // Check if application exists
    const existingApp = await database.get('SELECT id, name FROM applications WHERE id = ?', [applicationId]);
    if (!existingApp) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'Application not found'
      });
    }

    // Delete application
    await database.run('DELETE FROM applications WHERE id = ?', [applicationId]);

    logger.info(`Application deleted: ${existingApp.name} (${applicationId}) by user ${req.user.userId}`);

    res.json({
      message: 'Application deleted successfully'
    });

  } catch (error) {
    logger.error(`Delete application error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to delete application'
    });
  }
});

module.exports = router;
