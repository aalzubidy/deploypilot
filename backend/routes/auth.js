const express = require('express');
const router = express.Router();
const { StatusCodes } = require('http-status-codes');
const database = require('../utils/db');
const { hashPassword, comparePassword, generateToken, authenticateToken } = require('../utils/auth');
const { logger } = require('../utils/logger');

/**
 * @summary Register a new user
 */
router.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validate input
    if (!name || !email || !password) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Name, email, and password are required'
      });
    }

    // Check if user already exists
    const existingUser = await database.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return res.status(StatusCodes.CONFLICT).json({
        error: 'User with this email already exists'
      });
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const result = await database.run(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, passwordHash]
    );

    // Generate token
    const token = generateToken({ userId: result.lastID, email });

    logger.info(`New user registered: ${email}`);

    res.status(StatusCodes.CREATED).json({
      message: 'User registered successfully',
      token,
      user: {
        id: result.lastID,
        name,
        email
      }
    });

  } catch (error) {
    logger.error(`Registration error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Registration failed'
    });
  }
});

/**
 * @summary Login user
 */
router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Email and password are required'
      });
    }

    // Find user
    const user = await database.get('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        error: 'Invalid credentials'
      });
    }

    // Verify password
    const isValidPassword = await comparePassword(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        error: 'Invalid credentials'
      });
    }

    // Generate token
    const token = generateToken({ userId: user.id, email: user.email });

    logger.info(`User logged in: ${email}`);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Login failed'
    });
  }
});

/**
 * @summary Get current user profile
 */
router.get('/auth/profile', authenticateToken, async (req, res) => {
  try {
    const user = await database.get(
      'SELECT id, name, email, created_at FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: 'User not found'
      });
    }

    res.json({ user });

  } catch (error) {
    logger.error(`Profile fetch error: ${error.message}`);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Failed to fetch profile'
    });
  }
});

module.exports = router;
