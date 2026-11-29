# PawCare

PawCare serves the React application and Express API from one server:

- Application: `http://localhost:5000`
- API: `http://localhost:5000/api`
- Health check: `/api/health`

## Fresh installation and first admin

Follow these steps on the computer that will run PawCare:

1. Install Node.js, SQL Server (or SQL Server LocalDB), and the **ODBC Driver 17 for SQL Server**.
2. Extract the project ZIP. Do not copy or distribute an existing `.env` file; it contains private secrets and may contain computer-specific database settings.
3. Create a fresh database by opening `database-schema.sql` in SQL Server Management Studio (SSMS) and executing it. This script creates the database if needed, plus reference statuses, payment methods, and the service catalog. It does not create user accounts, groomers, customers, pets, appointments, or transactions. Run this script only once for a fresh database; it is not a reseed script.
4. Generate two different secrets in PowerShell, running this command twice:

   ```powershell
   node -p "require('crypto').randomBytes(32).toString('hex')"
   ```

   Use one value for `SESSION_SECRET` and the other for `ADMIN_SETUP_TOKEN`. Keep both private.

5. Create a `.env` file in the project root:

   ```env
   DB_HOST=(localdb)\MSSQLLocalDB
   DB_NAME=PawCareDB
   API_PORT=5000
   SESSION_SECRET=<first-generated-value>
   ADMIN_SETUP_TOKEN=<second-generated-value>
   ```

   Replace the placeholder values. If you use a SQL Server instance other than LocalDB, set `DB_HOST` to that instance name. Production requires both secrets.

6. Open PowerShell in the project folder and install dependencies:

   ```powershell
   npm install
   ```

7. Start PawCare and leave the terminal open:

   ```powershell
   npm start
   ```

   The application will be available at `http://localhost:5000`.

8. In a second PowerShell window, open the project folder and run this command to print the private first-admin setup link:

   ```powershell
   node -e "require('dotenv').config(); console.log('http://localhost:'+(process.env.API_PORT||5000)+'/admin-setup#token='+process.env.ADMIN_SETUP_TOKEN)"
   ```

   Open the printed link in a browser. Keep it private. The setup link only works while the database has no users.

9. Create the first admin account in the setup page, then sign in at `http://localhost:5000/login`. Use **User Management** to add groomers and cashiers; an admin can promote a cashier to admin. Staff all sign in through the Staff Login page.

The setup page removes the token fragment from the address bar after loading. The backend checks the token against `ADMIN_SETUP_TOKEN` and refuses first-admin registration after any user exists. Passwords are bcrypt-hashed before being stored in the database.

### Existing prototype database

Back up an existing database before running `database-deployment-cleanup.sql` in SSMS. The cleanup script removes known sample customers, pets, appointments, and groomers while preserving unrelated business records. It clears user accounts only if there are no surviving appointments or transactions that reference them, then adds a database constraint requiring bcrypt-formatted user passwords.

## Run

```sh
npm start
```

Development mode runs the API with automatic restarts and the frontend with Vite hot reload:

```sh
npm run dev
```

Other useful command:

```sh
npm run build
```

Customer bookings are public. Customer, pet, and appointment records are created through the booking API and stored in SQL Server. There are no seeded demo accounts or booking/customer/pet records.

Requires the **ODBC Driver 17 for SQL Server**.
