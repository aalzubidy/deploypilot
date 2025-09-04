const API_BASE_URL = 'http://localhost:3030/api';

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` })
    };
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: this.getAuthHeaders(),
      ...options
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Authentication
  async login(email, password) {
    const response = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    
    if (response.token) {
      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));
    }
    
    return response;
  }

  async register(name, email, password) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
  }

  async getProfile() {
    return this.request('/auth/profile');
  }

  // Hosts
  async getHosts() {
    const response = await this.request('/hosts');
    return response.hosts || [];
  }

  async getHost(id) {
    const response = await this.request(`/hosts/${id}`);
    return response.host;
  }

  async createHost(hostData) {
    return this.request('/hosts', {
      method: 'POST',
      body: JSON.stringify(hostData)
    });
  }

  async updateHost(id, hostData) {
    return this.request(`/hosts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(hostData)
    });
  }

  async deleteHost(id) {
    return this.request(`/hosts/${id}`, {
      method: 'DELETE'
    });
  }

  async testPing(hostId) {
    return this.request(`/hosts/${hostId}/test-ping`, {
      method: 'POST'
    });
  }

  async testSSH(hostId) {
    return this.request(`/hosts/${hostId}/test-ssh`, {
      method: 'POST'
    });
  }

  async discoverDeployments(hostId) {
    return this.request(`/hosts/${hostId}/discover-deployments`, {
      method: 'POST'
    });
  }

  async testCaddyfile(hostId) {
    return this.request(`/hosts/${hostId}/test-caddyfile`, {
      method: 'POST'
    });
  }

  // Applications
  async getApplications() {
    const response = await this.request('/applications');
    return response.applications || [];
  }

  async getApplication(id) {
    const response = await this.request(`/applications/${id}`);
    return response.application;
  }

  async createApplication(appData) {
    return this.request('/applications', {
      method: 'POST',
      body: JSON.stringify(appData)
    });
  }

  async updateApplication(id, appData) {
    return this.request(`/applications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(appData)
    });
  }

  async deleteApplication(id) {
    return this.request(`/applications/${id}`, {
      method: 'DELETE'
    });
  }

  // Users (for admin functionality)
  async getUsers() {
    return this.request('/users');
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  isAuthenticated() {
    return !!localStorage.getItem('token');
  }

  getCurrentUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  }
}

export default new ApiService();
