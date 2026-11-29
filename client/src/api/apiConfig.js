// API Configuration
const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export const apiConfig = {
  baseUrl: API_BASE_URL,
  endpoints: {
    customers: `${API_BASE_URL}/customers`,
    pets: `${API_BASE_URL}/pets`,
    groomers: `${API_BASE_URL}/groomers`,
    services: `${API_BASE_URL}/services`,
    users: `${API_BASE_URL}/users`,
    appointments: `${API_BASE_URL}/appointments`,
    statuses: `${API_BASE_URL}/statuses`,
    transactions: `${API_BASE_URL}/transactions`,
  }
};

/**
 * NetworkError — thrown when the server cannot be reached at all.
 * Components can check `error.isNetworkError` to distinguish offline
 * from HTTP error responses (e.g. 401 wrong password).
 */
export class NetworkError extends Error {
  constructor(message = 'Unable to reach the server. Please check that the backend is running.') {
    super(message);
    this.name = 'NetworkError';
    this.isNetworkError = true;
  }
}

const getApiErrorMessage = async (response) => {
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    try {
      const error = await response.json();
      if (error?.error) return error.error;
      if (error?.message) return error.message;
    } catch {
      // fall through to fallback handling below
    }
  }

  if (response.status === 401) {
    return 'Invalid username or password.';
  }

  if (response.status === 403) {
    return 'Access denied.';
  }

  if (response.status === 404) {
    return 'Requested resource was not found.';
  }

  return `API Error: ${response.status}`;
};

// Helper function for API calls
export const apiCall = async (url, options = {}) => {
  try {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };
    const token = typeof localStorage !== 'undefined' && localStorage.getItem('pawcare_token');
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(url, { ...options, headers });

    if (!response.ok) {
      throw new Error(await getApiErrorMessage(response));
    }

    return await response.json();
  } catch (error) {
    // TypeError is thrown by fetch when the network is unreachable
    if (error instanceof TypeError || error.message === 'Failed to fetch') {
      throw new NetworkError();
    }
    console.error('API Call Error:', error);
    throw error;
  }
};

// GET request
export const apiGet = (url) => {
  return apiCall(url, { method: 'GET' });
};

// POST request
export const apiPost = (url, data) => {
  return apiCall(url, {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

// PUT request
export const apiPut = (url, data) => {
  return apiCall(url, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

// DELETE request
export const apiDelete = (url) => {
  return apiCall(url, { method: 'DELETE' });
};
