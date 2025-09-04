# initPilot Frontend

A React frontend application for managing Ansible playbook deployments through the initPilot backend.

## Features

- **Authentication**: Login system with JWT token management
- **Dashboard**: Overview of servers with ping and SSH test buttons
- **Host Management**: Add, edit, and delete server configurations
- **Application Management**: Manage deployable applications with full configuration
- **User Management**: Register new users and view current user information
- **Clean Design**: Minimal white background design with intuitive navigation

## Prerequisites

- Node.js (version 18 or higher)
- npm
- initPilot backend running on http://localhost:3030

## Installation

```bash
cd frontend
npm install
```

## Development

```bash
npm run dev
```

The application will start on http://localhost:5173 (or next available port).

## Production Build

```bash
npm run build
npm run preview
```

## Project Structure

```
frontend/
├── src/
│   ├── components/         # Reusable UI components
│   │   ├── Layout.jsx     # Main layout with navigation
│   │   └── ProtectedRoute.jsx  # Authentication wrapper
│   ├── contexts/          # React contexts
│   │   └── AuthContext.jsx    # Authentication state management
│   ├── pages/             # Page components
│   │   ├── Dashboard.jsx  # Home page with server overview
│   │   ├── Login.jsx      # Login form
│   │   ├── Hosts.jsx      # Server management
│   │   ├── Applications.jsx   # Application management
│   │   └── Users.jsx      # User management
│   ├── services/          # API services
│   │   └── api.js         # Backend API communication
│   ├── App.jsx            # Main application component
│   ├── main.jsx           # Application entry point
│   ├── App.css            # Application styles
│   └── index.css          # Global styles
├── public/                # Static assets
├── package.json           # Dependencies and scripts
└── vite.config.js         # Vite configuration
```

## API Integration

The frontend communicates with the initPilot backend running on http://localhost:3030. The API service (`src/services/api.js`) handles:

- Authentication (login, token management)
- Host management (CRUD operations)
- Application management (CRUD operations)
- User registration

## Authentication

- JWT tokens are stored in localStorage
- Tokens are automatically included in API requests
- Protected routes redirect to login if not authenticated
- Automatic logout when tokens are invalid

## Usage

### First Time Setup

1. Start the backend server (`npm run dev` in the backend directory)
2. Start the frontend (`npm run dev` in the frontend directory)
3. Navigate to http://localhost:5173
4. Create a user account using the backend API:
   ```bash
   curl -X POST http://localhost:3030/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"name":"Admin User","email":"admin@test.com","password":"admin"}'
   ```
5. Login using the credentials you created

### Navigation

- **Dashboard**: Overview of your servers with quick action buttons
- **Hosts**: Manage your server configurations
- **Applications**: Configure applications for deployment
- **Users**: Register additional users

### Managing Hosts

1. Click "Add Host" to create a new server configuration
2. Fill in the required information:
   - Host Name: Friendly name for the server
   - IP Address: Server IP or hostname
   - SSH User: Username for SSH connection
   - SSH Password: Password for SSH (optional if using keys)
   - Sudo privileges: Whether the user can use sudo
3. Click "Save Host" to add the server

### Managing Applications

1. Click "Add Application" to create a new application configuration
2. Fill in the application details:
   - Application Name: Unique name for the application
   - Type: Backend or Static application
   - Description: Optional description
   - Domain: Domain name where the app will be accessible
   - Port: Port number for backend applications
   - GitHub Repository: Git repository URL
   - Branch: Git branch to deploy (default: main)
   - Build/Start settings: Configure build and start commands
3. Click "Save Application" to add the application

### Managing Users

1. Click "Register User" to create a new user account
2. Fill in the user information:
   - Full Name: User's display name
   - Email: Login email address
   - Password: User password (minimum 6 characters)
3. Click "Create User" to register the new user

## Design Philosophy

The frontend follows a clean, minimal design approach:

- **White backgrounds** with subtle shadows for depth
- **Consistent color scheme** using blue (#007bff) for primary actions
- **Clear typography** with proper font weights and sizes
- **Intuitive navigation** with icon-labeled sidebar
- **Responsive design** that works on different screen sizes
- **Form validation** with clear error messages
- **Loading states** for better user experience

## Future Enhancements

- Real-time deployment status updates
- Deployment history visualization
- SSH and ping test implementations
- File upload for SSH keys
- Advanced user role management
- Dark mode toggle
- Mobile-responsive optimizations
- Deployment logs viewer
- Application health monitoring dashboard

## Troubleshooting

### Common Issues

1. **Login fails**: Check that the backend is running on http://localhost:3030
2. **CORS errors**: Verify the backend CORS configuration allows http://localhost:5173
3. **API calls fail**: Check browser network tab for error details
4. **Page not loading**: Clear browser cache and localStorage

### Development Tips

- Use browser developer tools to inspect API calls
- Check the browser console for JavaScript errors
- Verify localStorage contains the authentication token
- Test API endpoints directly using curl or Postman

## Contributing

When adding new features:

1. Follow the existing code structure and naming conventions
2. Maintain the clean, minimal design aesthetic
3. Add proper error handling and loading states
4. Update this README with new features
5. Test authentication and API integration thoroughly+ Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
