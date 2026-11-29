# PawCare - Pet Grooming Appointment System

A complete, working front-end for a pet grooming shop management system built with React, Vite, and Tailwind CSS.

## Features

### Core Modules Implemented

1. **Authentication (Login)** - `src/pages/LoginPage.jsx`
   - User login with username/password
   - Role-based access (Admin, Groomer, Cashier)
   - Auto-inactive check for accounts not logged in for >1 year
   - Session persistence via localStorage
   - Link for customers to book online

2. **Dashboard** - `src/pages/DashboardPage.jsx`
   - Today's appointment timeline grouped by groomer
   - Status counts (Pending, Confirmed, Completed, Cancelled)
   - Revenue today widget
   - Quick actions for New Booking and Cashier Queue

3. **Customer Booking (Public)** - `src/pages/CustomerBookingPage.jsx`
   - **No login required** - customers can book directly
   - Step 1: Select services with running total
   - Step 2: Enter customer and pet information
   - Step 3: Choose date, time, and groomer
   - Step 4: Confirmation with booking reference
   - Available at `/book` route

4. **Customers** - `src/pages/CustomersPage.jsx`
   - Searchable customer list
   - Add/Edit customer with inline validation
   - Detail drawer showing profile, pets, and appointments
   - Archive/restore (never delete)

5. **Pets** - `src/pages/PetsPage.jsx`
   - Global pet list with species filter
   - Full CRUD operations
   - Weight validation (0.00-999.99 kg)
   - Special notes for handling instructions

6. **Services** - `src/pages/ServicesPage.jsx`
   - Card grid layout with pricing
   - Duration in minutes
   - Availability toggle (Active/Unavailable)
   - FK integrity check before disabling

7. **Groomers** - `src/pages/GroomersPage.jsx`
   - Card layout with specialization
   - Day-view of booked appointments
   - Status toggle

8. **Users (Admin)** - `src/pages/UsersPage.jsx`
   - User management with role filter
   - Password handling (hashed display)
   - Activate/deactivate
   - Last login display

9. **New Booking Wizard** - `src/pages/BookingPage.jsx`
   - Step 1: Multi-select services with running total
   - Step 2: Search/create customer, select/create pet
   - Step 3: Groomer selection with availability check
   - Conflict detection with overlap warning
   - Creates APPOINTMENTS + APPOINTMENT_SERVICES with snapped prices

10. **Appointments** - `src/pages/AppointmentsPage.jsx`
    - List view and calendar view
    - Filters by date, groomer, status
    - Detail drawer with full info
    - Actions: Confirm, Complete, Cancel

11. **Cashier Queue** - `src/pages/CashierPage.jsx`
    - List of completed appointments ready for payment
    - Generate invoice (creates TRANSACTION_HEADER + DETAILS)
    - Process payment with split payment support
    - Overpayment → change computation
    - Receipt generation

12. **Reports** - `src/pages/ReportsPage.jsx`
    - Detailed: Transactions in date range
    - Summary: Revenue by day, service, payment method
    - Statistical: Top services, top groomers, cancel rate, avg ticket
    - CSV export

13. **Status Admin** - `src/pages/StatusPage.jsx`
    - Status values grouped by Applies_To
    - Visual legend

## Business Rules Implemented

1. ✅ No service → cannot confirm booking
2. ✅ Total duration = sum of selected service durations
3. ✅ Availability check against CONFIRMED appointments only
4. ✅ Conflict blocks confirmation with reassign option
5. ✅ APPOINTMENT_SERVICES.Unit_Price = snapshot at confirmation
6. ✅ Transaction only from Completed appointment
7. ✅ Invoice 1:1 with appointment (cannot double-invoice)
8. ✅ Split payments until balance = 0
9. ✅ Overpayment → show change
10. ✅ Auto-inactive for users not logged in >1 year
11. ✅ Archive (Active/Inactive) instead of delete
12. ✅ FK integrity warning before disabling referenced statuses
13. ✅ Only Active groomers shown in booking
14. ✅ Only Available services shown in booking

## Accounts

There are no demo accounts. The first administrator is created through the private setup URL configured by the system operator. Administrators create staff accounts through User Management.

## How to Run

### Prerequisites
- Node.js 18+ installed

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The application will be available at:
- **Staff Portal**: `http://localhost:5173/login`
- **Customer Booking**: `http://localhost:5173/book`

### Building for Production

```bash
npm run build
```

Production files will be in the `dist/` folder.

## Project Structure

```
src/
├── api/
│   ├── mockApi.js       # All CRUD operations with business logic
│   └── validation.js    # Form validation rules
├── components/
│   ├── common/          # Reusable UI components
│   │   ├── Button.jsx
│   │   ├── Input.jsx
│   │   ├── Modal.jsx
│   │   ├── Drawer.jsx
│   │   ├── Badge.jsx
│   │   ├── Card.jsx
│   │   ├── Table.jsx
│   │   ├── Toast.jsx
│   │   └── Loading.jsx
│   └── layout/          # App shell components
│       ├── TopBar.jsx
│       ├── Sidebar.jsx
│       └── Shell.jsx
├── context/
│   ├── AuthContext.jsx  # Authentication state
│   └── AppContext.jsx   # Global app state (toasts, sidebar)
├── pages/              # Screen components
│   ├── LoginPage.jsx
│   ├── CustomerBookingPage.jsx  # Public booking page (no login required)
│   ├── DashboardPage.jsx
│   ├── CustomersPage.jsx
│   ├── PetsPage.jsx
│   ├── ServicesPage.jsx
│   ├── GroomersPage.jsx
│   ├── BookingPage.jsx
│   ├── AppointmentsPage.jsx
│   ├── CashierPage.jsx
│   ├── ReportsPage.jsx
│   ├── UsersPage.jsx
│   └── StatusPage.jsx
├── App.jsx             # Router configuration
└── main.jsx            # Entry point
```

## Data Layer

The mock API (`src/api/mockApi.js`) implements all 11 tables:

- CUSTOMERS
- PETS
- GROOMERS
- SERVICES
- USERS
- STATUS
- APPOINTMENTS
- APPOINTMENT_SERVICES
- TRANSACTION_HEADERS
- TRANSACTION_DETAILS
- PAYMENTS

Business data is stored in SQL Server through the backend API. Only login/session state and minor UI preferences are stored in the browser.

## Currency & Date Format

- Currency: Philippine Peso (₱), formatted as `₱1,250.00`
- Dates: `yyyy-mm-dd`
- Times: 24-hour format (`hh:mm`)

## Role-Based Access

| Role | Access |
|------|--------|
| Admin | Dashboard, full CRUD for Customers, Pets, Services, Groomers, Appointments, Users, Cashier Queue, Reports, Status Admin |
| Groomer | Dashboard, read-only Customers, Pets, Services, Groomers, and own Appointments; confirm or decline appointments |
| Cashier | Dashboard, read-only Customers, Pets, Services, Groomers, Appointments; mark appointments complete and process payments in Cashier Queue |

## Initial Database Records

New databases include only system statuses, payment methods, and the service catalog. Customers, pets, groomers, staff accounts, appointments, and transactions are created during normal use and are not seeded.
