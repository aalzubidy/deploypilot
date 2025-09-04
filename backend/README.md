# initPilot Backend

## Overview

initPilot is a Node.js backend application for managing Ansible playbook deployments. It provides a RESTful API for managing users, hosts, applications, and deployment history. The application was built from an existing Node.js template and modified to serve as the backend for an Ansible playbook management system.

## Project Structure

```
backend/
├── app.js                 # Main application entry point
├── config.json           # Application configuration
├── package.json          # Node.js dependencies and scripts
├── data/                 # SQLite database storage
│   └── initpilot.db     # SQLite database file
├── routes/              # API route handlers
│   ├── auth.js         # Authentication routes (register, login, profile)
│   ├── hosts.js        # Host management routes
│   ├── applications.js # Application management routes
│   ├── deployments.js  # Deployment history routes
│   └── system.js       # System routes (inherited from template)
├── utils/              # Utility modules
│   ├── auth.js        # Authentication utilities (JWT, bcrypt)
│   ├── config.js      # Configuration loader
│   ├── db.js          # Database connection and operations
│   └── logger.js      # Logging utilities (inherited)
├── views/             # EJS templates (inherited from template)
├── public/            # Static files (inherited from template)
└── test/              # Test files (inherited from template)
```

## Architecture Decisions

### 1. Database Choice
- **Decision**: SQLite with direct queries (no ORM)
- **Rationale**: 
  - Simplicity and ease of deployment
  - Direct SQL queries provide more control and transparency
  - No need for complex ORM setup
  - Sufficient for the application's scale

### 2. Authentication
- **JWT-based authentication** with bcrypt for password hashing
- Token expiration configurable via config.json
- Bearer token authentication for API endpoints

### 3. Configuration Management
- **External configuration file** (`config.json`)
- **Environment variable support**: `INITPILOT_BACKEND_CONFIG_FILE`
- Fallback to local config.json if environment variable not set

### 4. API Design
- RESTful API design with `/api/` prefix
- Consistent error handling with HTTP status codes
- JSON request/response format
- Authentication middleware for protected endpoints

## Database Schema

### Users Table
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Hosts Table
```sql
CREATE TABLE hosts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  ip TEXT NOT NULL,
  user TEXT NOT NULL,
  pass TEXT,
  become BOOLEAN DEFAULT false,
  become_pass TEXT,
  ssh_common_args TEXT,
  created_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users (id)
);
```

### Applications Table
```sql
CREATE TABLE applications (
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
);
```

### Deployment History Table
```sql
CREATE TABLE deployment_history (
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
);
```

## Configuration

The application uses a `config.json` file for configuration:

```json
{
  "server": {
    "port": 3030,
    "url": "localhost",
    "cors_origin": "http://localhost:3000"
  },
  "database": {
    "path": "./data/initpilot.db"
  },
  "auth": {
    "jwt_secret": "your-jwt-secret",
    "jwt_expires_in": "1d",
    "bcrypt_rounds": 12
  },
  "logging": {
    "level": "debug"
  }
}
```

### Configuration Loading
1. Check `INITPILOT_BACKEND_CONFIG_FILE` environment variable
2. If not set, use `./config.json` in the application directory
3. Fail if configuration file is not found

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get current user profile (requires auth)

### Hosts Management
- `GET /api/hosts` - List all hosts (requires auth)
- `GET /api/hosts/:id` - Get specific host (requires auth)
- `POST /api/hosts` - Create new host (requires auth)
- `PUT /api/hosts/:id` - Update host (requires auth)
- `DELETE /api/hosts/:id` - Delete host (requires auth)

### Applications Management
- `GET /api/applications` - List all applications (requires auth)
- `GET /api/applications/:id` - Get specific application (requires auth)
- `POST /api/applications` - Create new application (requires auth)
- `PUT /api/applications/:id` - Update application (requires auth)
- `DELETE /api/applications/:id` - Delete application (requires auth)

### Deployment History
- `GET /api/deployments` - List deployment history with pagination (requires auth)
- `GET /api/deployments/:id` - Get specific deployment (requires auth)
- `POST /api/deployments` - Create new deployment record (requires auth)
- `PUT /api/deployments/:id` - Update deployment record (requires auth)
- `DELETE /api/deployments/:id` - Delete deployment record (requires auth)

### System (Inherited)
- `GET /system/version` - Get system version
- `GET /system/ping` - System ping

## Installation and Setup

### Prerequisites
- Node.js (version 18 or higher recommended)
- npm

### Installation
```bash
cd backend
npm install
```

### Configuration
1. Copy and modify the configuration file if needed
2. Set the `INITPILOT_BACKEND_CONFIG_FILE` environment variable if using a custom config location

### Running the Application
```bash
# Development
npm run dev

# Production
npm start

# Direct execution
node app.js
```

### Default Admin User
For testing purposes, you can create an admin user:
```bash
curl -X POST http://localhost:3030/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Admin User",
    "email": "admin@test.com",
    "password": "admin"
  }'
```

## Data Models and Ansible Integration

### Application Model
The application model is designed to match the structure expected by the Ansible playbooks:

- **application_type**: Either 'backend' or 'static'
- **runtime_environment**: Matches Ansible runtime requirements
- **build_required/start_required**: Controls Ansible deployment behavior
- **health_check_endpoint**: Used by Ansible for post-deployment verification
- **environment_variables**: Passed to Ansible for application configuration

### Host Model
The host model corresponds to Ansible inventory entries:

- **become/become_pass**: Sudo privileges for Ansible
- **ssh_common_args**: SSH connection parameters
- **user/pass**: SSH credentials

### Deployment History
Tracks deployment operations for auditing and monitoring:

- **applications/hosts**: JSON arrays storing IDs of deployed items
- **status**: Tracks deployment lifecycle
- **ansible_output**: Stores Ansible playbook execution output

## Development Notes

### From Template Migration
This application was built from an existing Node.js template called "nodeapp". Key changes made:

1. **Renamed**: `nodeapp` → `initpilot-backend`
2. **Database**: PostgreSQL → SQLite
3. **Added**: Authentication system with JWT
4. **Added**: Resource management (hosts, applications, deployments)
5. **Added**: Configuration management system
6. **Retained**: Logging, basic middleware, and structure

### Code Organization
- **Modular route structure**: Each resource has its own route file
- **Utility separation**: Database, auth, and config utilities are separated
- **Middleware pattern**: Authentication middleware applied to protected routes
- **Error handling**: Consistent error responses with appropriate HTTP status codes

### Security Considerations
- Passwords hashed with bcrypt
- JWT tokens for stateless authentication
- SQL injection prevention through parameterized queries
- Input validation on all endpoints
- Sensitive data (passwords, tokens) excluded from responses

## Testing

### Manual API Testing
Use curl or a REST client to test endpoints:

```bash
# Register user
curl -X POST http://localhost:3030/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

# Login
curl -X POST http://localhost:3030/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# Use token for authenticated requests
curl -X GET http://localhost:3030/api/hosts \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Future Testing
The inherited test structure can be extended for:
- Unit tests for utilities
- Integration tests for API endpoints
- Database operation tests

## Future Enhancements

### Planned Features
1. **Ansible Integration**: Direct playbook execution from the API
2. **Real-time Updates**: WebSocket support for deployment status
3. **User Roles**: Admin/user role separation
4. **Audit Logging**: Enhanced logging for compliance
5. **Configuration Validation**: Schema validation for host/application configs

### Database Encryption
The application was initially planned to support SQLite encryption, but this was removed due to dependency issues. This can be added later with:
- SQLCipher integration
- Environment-based encryption keys
- Migration utilities for existing databases

## Troubleshooting

### Common Issues
1. **Database connection errors**: Check file permissions and directory existence
2. **Configuration not found**: Verify INITPILOT_BACKEND_CONFIG_FILE path or config.json existence
3. **Authentication failures**: Check JWT secret consistency and token expiration
4. **CORS issues**: Verify cors_origin setting in configuration

### Logs
Application logs include:
- Database operations with query details
- Authentication events
- API request/response logging
- Error details with stack traces

The logging level can be configured in config.json under `logging.level`.
