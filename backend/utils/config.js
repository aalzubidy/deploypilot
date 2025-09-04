const fs = require('fs');
const path = require('path');
const { logger } = require('./logger');

/**
 * Load configuration from config.json file
 * First checks INITPILOT_BACKEND_CONFIG_FILE environment variable
 * If not set, defaults to config.json in the application directory
 */
function loadConfig() {
  const configPath = process.env.INITPILOT_BACKEND_CONFIG_FILE || path.join(__dirname, '..', 'config.json');
  
  try {
    if (!fs.existsSync(configPath)) {
      throw new Error(`Config file not found at ${configPath}`);
    }
    
    const configData = fs.readFileSync(configPath, 'utf8');
    const config = JSON.parse(configData);
    
    logger.info(`Configuration loaded from: ${configPath}`);
    return config;
  } catch (error) {
    logger.error(`Failed to load configuration: ${error.message}`);
    throw error;
  }
}

module.exports = { loadConfig };
