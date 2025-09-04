const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { loadConfig } = require('./config');
const { logger } = require('./logger');

const config = loadConfig();

// Encryption key for SSH passwords (derived from JWT secret)
const ENCRYPTION_KEY = crypto.scryptSync(config.auth.jwt_secret, 'ssh-passwords', 32);
const IV_LENGTH = 16; // For AES, this is always 16

/**
 * Encrypt a password for SSH use
 */
function encryptPassword(password) {
  if (!password) return null;
  
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipher('aes-256-cbc', ENCRYPTION_KEY);
    let encrypted = cipher.update(password, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
  } catch (error) {
    logger.error(`Password encryption error: ${error.message}`);
    throw error;
  }
}

/**
 * Decrypt a password for SSH use
 */
function decryptPassword(encryptedPassword) {
  if (!encryptedPassword) return null;
  
  try {
    const parts = encryptedPassword.split(':');
    if (parts.length !== 2) {
      throw new Error('Invalid encrypted password format');
    }
    
    const iv = Buffer.from(parts[0], 'hex');
    const encryptedText = parts[1];
    const decipher = crypto.createDecipher('aes-256-cbc', ENCRYPTION_KEY);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    logger.error(`Password decryption error: ${error.message}`);
    throw error;
  }
}

/**
 * Hash a password using bcrypt
 */
async function hashPassword(password) {
  try {
    const salt = await bcrypt.genSalt(config.auth.bcrypt_rounds);
    return await bcrypt.hash(password, salt);
  } catch (error) {
    logger.error(`Password hashing error: ${error.message}`);
    throw error;
  }
}

/**
 * Compare a password with its hash
 */
async function comparePassword(password, hash) {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    logger.error(`Password comparison error: ${error.message}`);
    throw error;
  }
}

/**
 * Generate a JWT token
 */
function generateToken(payload) {
  try {
    return jwt.sign(payload, config.auth.jwt_secret, {
      expiresIn: config.auth.jwt_expires_in
    });
  } catch (error) {
    logger.error(`Token generation error: ${error.message}`);
    throw error;
  }
}

/**
 * Verify a JWT token
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, config.auth.jwt_secret);
  } catch (error) {
    logger.error(`Token verification error: ${error.message}`);
    throw error;
  }
}

/**
 * Middleware to authenticate requests
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

module.exports = {
  hashPassword,
  comparePassword,
  generateToken,
  verifyToken,
  authenticateToken,
  encryptPassword,
  decryptPassword
};
