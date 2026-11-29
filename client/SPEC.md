# PawCare: Pet Grooming Appointment System — Specification

## 1. Concept & Vision

PawCare is a warm, professional pet grooming shop management system designed for Philippine-based groomers. It prioritizes ease of use for staff while maintaining data integrity for business operations. The aesthetic is calming and pet-friendly — think a modern veterinary clinic meets a cozy pet spa. Customers book without accounts; staff manage everything through a role-based dashboard.

## 2. Design Language

### Aesthetic Direction
Modern pet-care aesthetic inspired by premium veterinary clinics — clean, professional, with warm touches. Paw print motifs used sparingly as accents rather than overwhelming.

### Color Palette
- **Primary (Teal)**: `#0D9488` (calming, professional)
- **Primary Light**: `#5EEAD4`
- **Primary Dark**: `#0F766E`
- **Secondary (Sky)**: `#0EA5E9`
- **Accent (Amber)**: `#F59E0B` (warmth, action)
- **Success (Green)**: `#22C55E`
- **Warning (Amber)**: `#F59E0B`
- **Error (Red)**: `#EF4444`
- **Background**: `#F8FAFC`
- **Card Background**: `#FFFFFF`
- **Text Primary**: `#1E293B`
- **Text Secondary**: `#64748B`
- **Border**: `#E2E8F0`

### Typography
- **Primary Font**: Inter (Google Fonts) — clean, modern, excellent readability
- **Fallback**: system-ui, sans-serif
- **Headings**: Semi-bold (600), tracking tight
- **Body**: Regular (400), comfortable line-height

### Spatial System
- Base unit: 4px
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64px
- Border radius: rounded-lg (8px), rounded-xl (12px), rounded-2xl (16px)
- Card shadows: shadow-sm to shadow-lg depending on importance

### Motion Philosophy
- Transitions: 150-200ms ease-out for interactions
- Page transitions: subtle fade (150ms)
- Micro-interactions: button press scales to 0.98
- Loading states: skeleton shimmer animation

### Visual Assets
- Icons: Heroicons (outline style)
- Paw print motifs: SVG-based, used in logo, empty states, decorative accents
- Photo placeholders: Gradient backgrounds with initials

## 3. Layout & Structure

### Overall Architecture
- **Top Bar**: Logo, navigation breadcrumb, user info with role badge, logout
- **Side Navigation**: Collapsible, role-based menu items
- **Main Content**: Scrollable area with consistent padding
- **Modals/Drawers**: Slide-in from right (drawers) or center (modals)

### Responsive Strategy
- Desktop-first design (1280px+)
- Tablet-friendly (768px-1279px): condensed navigation
- Mobile (below 768px): hamburger menu, stacked layouts

### Page Structure
Each screen follows: Header → Filters/Actions → Data Table/Cards → Pagination

## 4. Features & Interactions

### A. Authentication (Login)
- Username/password form with validation
- Error states: invalid credentials, account locked
- Success: redirect to Dashboard with role badge
- Auto-inactive check: >1 year since Last_Login_Date blocks login

### B. Dashboard
- Today's appointment timeline grouped by groomer
- Status count cards (Pending, Confirmed, Completed, Declined)
- Revenue today widget
- Quick actions: New Booking, Open Cashier Queue

### C. Customer Management
- Searchable table (name, contact number)
- Detail drawer: profile + pets + booking history
- Add/Edit with inline validation
- Archive toggle (Active/Inactive), never delete

### D. Pet Management
- Inside customer drawer or global list
- Fields: name, species (dropdown), breed, gender, birth date, color, weight, special notes
- Weight validation: 0.00-999.99

### E. Services Management
- Card grid layout
- Fields: name, description, price, duration, availability toggle
- Price: ₱ format, 0.00-9,999,999.99
- Only Available services appear in booking

### F. Groomer Management
- Card layout with photo placeholder
- Specialization tags
- Status toggle (Available/Unavailable)
- Day-view strip of booked windows

### G. User Management (Admin)
- List with role filter
- Add/Edit modal
- Activate/Deactivate (archive, don't delete)
- Last login display
- Password hashed display (never plain text)

### H. New Booking Wizard (5 steps)
**Step 1 - Select Services**
- Multi-select service cards
- Sticky summary bar: "N services • Total: X min • ₱XXX.XX"
- Cannot proceed with 0 services

**Step 2 - Customer & Pet**
- Search existing customer OR create new inline
- Select existing pet OR add new pet inline
- One pet per appointment

**Step 3 - Groomer & Schedule**
- Date picker + start time
- Select Active groomer
- Availability check against total duration
- Conflict: red panel with conflict details, reassign/change options
- Available: green panel with confirmation

**Step 4 - Confirmation**
- Review: customer, pet, services, groomer, date/time, pricing
- Confirm creates an APPOINTMENTS row (selected services only drive the total-duration availability check; service lines are saved in TRANSACTION_DETAILS when the appointment is invoiced)

**Step 5 - Success**
- Booking reference number
- Service lines with prices
- Computed time window
- Print/Close options

### I. Appointments
- List view + calendar view
- Filters: date, groomer, status
- Detail view: customer, pet, services, timeline
- Actions: Confirm, Complete, Decline, Reschedule

### J. Cashier Queue
**Flow:**
1. List today's/approaching appointments
2. Open completed appointment
3. Generate Invoice (creates TRANSACTION_HEADER + DETAILS)
4. Process Payment
5. Record and show receipt

**Guards:**
- Cannot invoice non-completed appointment
- Cannot invoice same appointment twice (1:1)
- Cannot overpay without showing change

### K. Reports
**Tabs:**
- Detailed: Transactions by date range, filterable
- Summary: Revenue by day/week, service, payment method
- Statistical: Top services, top groomers, decline rate, avg ticket

**Charts:** Simple bar charts + CSV export

### L. Status Admin
- Read-only reference list of the 8 STATUS values (Active, Inactive, Available, Unavailable, Pending, Confirmed, Declined, Completed)

## 5. Component Inventory

### Buttons
- **Primary**: Teal bg, white text, hover darken
- **Secondary**: White bg, teal border/text
- **Danger**: Red bg, white text
- **Ghost**: Transparent, text only
- States: default, hover (scale 0.98), active, disabled (opacity 50%)

### Form Inputs
- Text/Number: Border, focus ring teal
- Select: Dropdown with chevron
- Date/Time: Native picker with custom styling
- Checkbox/Radio: Custom styled, teal accent
- Validation: Red border + message below

### Cards
- White bg, rounded-2xl, shadow-sm
- Hover: shadow-md transition

### Tables
- Striped rows (subtle)
- Sortable columns
- Pagination footer

### Modals
- Centered, backdrop blur
- Header + body + footer actions
- Close on escape/ backdrop click

### Drawers
- Slide from right
- Full height
- Close button + click outside

### Status Badges
- Pending: amber bg/text
- Confirmed: blue bg/text
- Completed: green bg/text
- Declined: red bg/text
- Inactive: gray bg/text

### Toasts
- Success: green left border
- Error: red left border
- Info: blue left border
- Auto-dismiss 4s

### Empty States
- Paw print icon
- Helpful message
- Action button if applicable

### Skeleton Loaders
- Gray shimmer animation
- Match component shapes

## 6. Technical Approach

### Framework
- React 18 + Vite
- Tailwind CSS for styling
- React Router for navigation
- Zustand or Context for state management

### Data Layer
- Mock API module using localStorage
- Collections mirror the 10 database tables exactly
- Seed data on first load
- FK integrity checks in mock layer

### Key Modules
```
/src
  /api
    mockApi.js       - All CRUD operations
    (no seeded customer, pet, staff, or appointment records)
    validation.js    - Business rule validation
  /components
    /common          - Reusable UI components
    /layout          - Shell, nav, topbar
  /pages             - Screen components
  /hooks             - Custom hooks
  /utils             - Formatters, helpers
  App.jsx
  main.jsx
```

### Data Flow
1. UI calls mockApi functions
2. mockApi validates business rules
3. localStorage persisted
4. State updated, UI re-renders

### Validation Rules
- Required fields marked
- Max lengths enforced
- Numeric ranges checked
- Email/phone format validation
- FK integrity before disabling
