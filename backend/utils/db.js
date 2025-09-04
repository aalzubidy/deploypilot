const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const { logger } = require('./logger');
const { loadConfig } = require('./config');

class Database {
  constructor() {
    this.db = null;
    this.config = loadConfig();
  }

  async init() {
    try {
      // Ensure the data directory exists
      const dbPath = this.config.database.path;
      const dbDir = path.dirname(dbPath);
      
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
        logger.info(`Created database directory: ${dbDir}`);
      }

      // Create database connection
      this.db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
          logger.error(`Database connection error: ${err.message}`);
          throw err;
        }
        logger.info(`Connected to SQLite database: ${dbPath}`);
      });

      // Enable foreign keys
      await this.run('PRAGMA foreign_keys = ON');
      
      // Create tables
      await this.createTables();
      
    } catch (error) {
      logger.error(`Database initialization failed: ${error.message}`);
      throw error;
    }
  }

  async createTables() {
    try {
      // Users table
      await this.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Hosts table
      await this.run(`
        CREATE TABLE IF NOT EXISTS hosts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT UNIQUE NOT NULL,
          ip TEXT NOT NULL,
          user TEXT NOT NULL,
          pass TEXT,
          ssh_key_path TEXT,
          become BOOLEAN DEFAULT false,
          become_pass TEXT,
          ssh_common_args TEXT DEFAULT '-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null',
          upgrade_all_packages BOOLEAN DEFAULT true,
          caddy BOOLEAN DEFAULT true,
          nodejs BOOLEAN DEFAULT true,
          nodejs_version INTEGER DEFAULT 20,
          python BOOLEAN DEFAULT false,
          python_version TEXT DEFAULT '3.9',
          created_by INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (created_by) REFERENCES users (id)
        )
      `);

      // Applications table
      await this.run(`
        CREATE TABLE IF NOT EXISTS applications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT UNIQUE NOT NULL,
          description TEXT,
          application_type TEXT NOT NULL CHECK (application_type IN ('backend', 'static')),
          domain TEXT,
          port INTEGER,
          github_repository TEXT,
          git_token TEXT,
          branch TEXT DEFAULT 'main',
          ignore_patterns TEXT,
          runtime_environment TEXT,
          nodejs_version TEXT,
          build_required BOOLEAN DEFAULT false,
          build_command TEXT,
          build_directory TEXT,
          start_required BOOLEAN DEFAULT false,
          start_command TEXT,
          source_path TEXT DEFAULT '/',
          caddy_source_path TEXT,
          post_deploy_script TEXT,
          health_check_endpoint TEXT,
          health_check_timeout INTEGER DEFAULT 30,
          log_directory TEXT,
          environment_variables TEXT,
          extra_files_configuration TEXT,
          created_by INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (created_by) REFERENCES users (id)
        )
      `);

      // Deployment history table
      await this.run(`
        CREATE TABLE IF NOT EXISTS deployment_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          deployment_name TEXT,
          applications TEXT NOT NULL, -- JSON array of application IDs
          hosts TEXT NOT NULL, -- JSON array of host IDs
          status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'success', 'failed')),
          ansible_output TEXT,
          error_message TEXT,
          started_by INTEGER,
          started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          completed_at DATETIME,
          FOREIGN KEY (started_by) REFERENCES users (id)
        )
      `);

      logger.info('Database tables created successfully');
      
      // Run migrations for existing databases
      await this.runMigrations();
    } catch (error) {
      logger.error(`Failed to create tables: ${error.message}`);
      throw error;
    }
  }

  async runMigrations() {
    try {
      // Check if we need to add new columns to hosts table
      const hostTableInfo = await this.all("PRAGMA table_info(hosts)");
      const existingColumns = hostTableInfo.map(col => col.name);
      
      const newColumns = [
        { name: 'ssh_key_path', type: 'TEXT' },
        { name: 'upgrade_all_packages', type: 'BOOLEAN', default: 'true' },
        { name: 'caddy', type: 'BOOLEAN', default: 'true' },
        { name: 'nodejs', type: 'BOOLEAN', default: 'true' },
        { name: 'nodejs_version', type: 'INTEGER', default: '20' },
        { name: 'python', type: 'BOOLEAN', default: 'false' },
        { name: 'python_version', type: 'TEXT', default: "'3.9'" }
      ];

      for (const column of newColumns) {
        if (!existingColumns.includes(column.name)) {
          await this.run(`ALTER TABLE hosts ADD COLUMN ${column.name} ${column.type}${column.default ? ` DEFAULT ${column.default}` : ''}`);
          logger.info(`Added column ${column.name} to hosts table`);
        }
      }

      // Update ssh_common_args default if it's null
      await this.run(`UPDATE hosts SET ssh_common_args = '-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null' WHERE ssh_common_args IS NULL`);

      logger.info('Database migrations completed successfully');
    } catch (error) {
      logger.error(`Failed to run migrations: ${error.message}`);
      // Don't throw here, let the app continue
    }
  }

  async run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) {
          logger.error(`Database run error: ${err.message}`);
          reject(err);
        } else {
          resolve({ lastID: this.lastID, changes: this.changes });
        }
      });
    });
  }

  async get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          logger.error(`Database get error: ${err.message}`);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  async all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          logger.error(`Database all error: ${err.message}`);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  async close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            logger.error(`Database close error: ${err.message}`);
            reject(err);
          } else {
            logger.info('Database connection closed');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }
}

// Create a singleton instance
const database = new Database();

module.exports = database;
