# Frontend-Backend Integration Guide

This guide explains how to switch the PawCare frontend from using mock localStorage data to using the real MS SQL backend API.

## Current State

The frontend is currently using:
- **Storage**: Browser `localStorage`
- **API**: Mock API (`src/api/mockApi.js`)
- **Database**: None (client-side only)

## New Setup with Backend

### Prerequisites
1. Backend API running on `http://localhost:5000`
2. MS SQL Server database created
3. All API routes set up and working

## Step 1: Update Frontend .env

Create or update `.env` file in the frontend root:

```env
VITE_API_URL=http://localhost:5000/api
```

## Step 2: Create API Service Layer

Use the new `src/api/apiConfig.js` that was created:

```javascript
import { apiGet, apiPost, apiPut, apiDelete } from './apiConfig';

export const getCustomers = () => apiGet(`${API_BASE_URL}/customers`);
export const createCustomer = (data) => apiPost(`${API_BASE_URL}/customers`, data);
// ... and so on for other endpoints
```

## Step 3: Update Components

### Before (Using Mock API):
```javascript
import * as api from '../api/mockApi';

const customers = api.getCustomers();
```

### After (Using Real API):
```javascript
import { apiGet, apiConfig } from '../api/apiConfig';

const response = await apiGet(`${apiConfig.endpoints.customers}`);
const customers = response;
```

## Step 4: Update Context Files

Update `src/context/AuthContext.jsx`:

```javascript
// Replace mock login
const login = async (username, password) => {
  try {
    const response = await fetch('http://localhost:5000/api/users/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    
    if (!response.ok) throw new Error('Login failed');
    const user = await response.json();
    setUser(user);
    localStorage.setItem('user', JSON.stringify(user));
  } catch (error) {
    // Handle error
  }
};
```

## API Endpoint Mapping

### Customers
```javascript
// Get all
GET http://localhost:5000/api/customers

// Get one
GET http://localhost:5000/api/customers/1

// Create
POST http://localhost:5000/api/customers
Body: { firstName, lastName, contactNumber, email, address }

// Update
PUT http://localhost:5000/api/customers/1
Body: { firstName, lastName, contactNumber, email, address, statusId }

// Delete
DELETE http://localhost:5000/api/customers/1
```

### Login
```javascript
POST http://localhost:5000/api/users/login
Body: { username, password }

Response: {
  User_ID: "<created user id>",
  Username: "<configured username>",
  First_Name: "<first name>",
  Last_Name: "<last name>",
  Role: "Admin",
  Status_ID: 1,
  Status_Name: "Active",
  token: "<session token>"
}
```

## Testing the Connection

### Test 1: Health Check
```bash
curl http://localhost:5000/api/health
```

### Test 2: Get Customers
```bash
curl http://localhost:5000/api/customers
```

### Test 3: Login
```bash
curl -X POST http://localhost:5000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"username":"<configured username>","password":"<configured password>"}'
```

## Common Issues

### 1. CORS Error
**Error**: `Access to XMLHttpRequest blocked by CORS policy`

**Solution**: Make sure `.env` has correct CORS origin:
```env
CORS_ORIGIN=http://localhost:5173
```

### 2. Connection Refused
**Error**: `Error: connect ECONNREFUSED 127.0.0.1:5000`

**Solution**: 
- Backend is not running
- Start with: `npm run dev` in backend folder

### 3. Database Error
**Error**: `Connection failed to MS SQL Server`

**Solution**:
- Check `.env` credentials
- Verify SQL Server is running
- Check database exists: `PawCareDB`

## Migration Checklist

- [ ] Backend API is running
- [ ] MS SQL database is created
- [ ] Frontend `.env` has `VITE_API_URL=http://localhost:5000/api`
- [ ] Test health endpoint works
- [ ] Test login endpoint works
- [ ] Update AuthContext to use API login
- [ ] Update all CRUD operations to use API
- [ ] Test each page with real data
- [ ] Verify all features work

## File Structure

```
PawCare-Frontend/
├── .env (set VITE_API_URL)
├── src/
│   ├── api/
│   │   ├── apiConfig.js (NEW - API helper)
│   │   ├── mockApi.js (can be deleted or kept for reference)
│   ├── context/
│   │   ├── AuthContext.jsx (update to use API)
│   │   └── AppContext.jsx
│   └── pages/
│       ├── LoginPage.jsx (update)
│       └── ... other pages

PawCare-Backend/
├── .env (DB credentials)
├── server.js (Express server)
├── routes/
│   ├── customers.js
│   ├── pets.js
│   ├── appointments.js
│   └── ... other routes
└── database-schema.sql
```

## Next Steps

1. Start the backend: `npm run dev` (in backend folder)
2. Update frontend files to use API
3. Test each endpoint
4. Deploy to production when ready

## Production setup

- Configure `SESSION_SECRET` and `ADMIN_SETUP_TOKEN` in the backend environment.
- Create the first administrator only through the private `/admin-setup#token=...` URL.
- User-management endpoints require an authenticated administrator session.
- Passwords are bcrypt-hashed in the backend and the database rejects non-bcrypt password values.
- ✅ Use HTTPS
- ✅ Add error handling
- ✅ Set up database backups
