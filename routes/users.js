const express = require('express');
const sql = require('mssql');
const bcrypt = require('bcryptjs');
const { friendlyDbError, statusFor } = require('../dbErrors');
const { authenticate, createSession } = require('../authSessions');

const otherActiveAdmins = async (pool, excludeId) => {
  const r = await pool.request()
    .input('id', sql.Int, excludeId)
    .query("SELECT COUNT(*) AS n FROM Users WHERE Role = 'Admin' AND Status_ID = 1 AND User_ID <> @id");
  return r.recordset[0].n;
};

module.exports = (pool) => {
  const router = express.Router();

  router.use((req, res, next) => {
    if (req.method === 'POST' && req.path === '/login') return next();
    return authenticate(pool)(req, res, next);
  });
  router.use((req, res, next) => {
    if (req.method === 'POST' && req.path === '/login') return next();
    const passwordPath = req.method === 'PUT' && /^\/\d+\/password$/.test(req.path);
    const ownPassword = passwordPath && Number(req.path.split('/')[1]) === req.authUser.User_ID;
    if (ownPassword || req.authUser.Role === 'Admin') return next();
    return res.status(403).json({ error: 'Administrator access is required.' });
  });

  // Get all users
  router.get('/', async (req, res) => {
    try {
      const result = await pool.request()
        .query(`
             SELECT u.User_ID, u.Username, u.First_Name, u.Last_Name, u.Role, u.Status_ID, s.Status_Name, u.Date_Created, u.Last_Login_Date,
               (SELECT TOP 1 g.Contact_Number FROM GROOMERS g WHERE g.First_Name = u.First_Name AND g.Last_Name = u.Last_Name) AS Contact_Number,
               (SELECT TOP 1 g.Groomer_ID FROM GROOMERS g WHERE g.First_Name = u.First_Name AND g.Last_Name = u.Last_Name) AS Groomer_ID
          FROM Users u
          LEFT JOIN Status s ON u.Status_ID = s.Status_ID
          ORDER BY u.User_ID DESC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Get user by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
             SELECT u.User_ID, u.Username, u.First_Name, u.Last_Name, u.Role, u.Status_ID, s.Status_Name, u.Date_Created, u.Last_Login_Date,
               (SELECT TOP 1 g.Contact_Number FROM GROOMERS g WHERE g.First_Name = u.First_Name AND g.Last_Name = u.Last_Name) AS Contact_Number,
               (SELECT TOP 1 g.Groomer_ID FROM GROOMERS g WHERE g.First_Name = u.First_Name AND g.Last_Name = u.Last_Name) AS Groomer_ID
          FROM Users u
          LEFT JOIN Status s ON u.Status_ID = s.Status_ID
          WHERE u.User_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Login endpoint
  router.post('/login', async (req, res) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      const result = await pool.request()
        .input('username', sql.VarChar, username)
        .query(`
             SELECT u.User_ID, u.Username, u.First_Name, u.Last_Name, u.Role, u.Status_ID, s.Status_Name, u.Date_Created, u.Last_Login_Date,
               (SELECT TOP 1 g.Groomer_ID FROM GROOMERS g WHERE g.First_Name = u.First_Name AND g.Last_Name = u.Last_Name) AS Groomer_ID
          FROM Users u
          LEFT JOIN Status s ON u.Status_ID = s.Status_ID
          WHERE u.Username = @username
        `);

      if (result.recordset.length === 0) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = result.recordset[0];

      const pwdResult = await pool.request()
        .input('username', sql.VarChar, username)
        .query('SELECT Password FROM Users WHERE Username = @username');
      const passwordOk = await bcrypt.compare(password, pwdResult.recordset[0].Password);
            if (!passwordOk) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      if (Number(user.Status_ID) !== 1) {
        return res.status(401).json({ error: 'Your account has been deactivated. Please contact an administrator.' });
      }
      try {
        await pool.request()
          .input('Username', sql.VarChar, username)
          .execute('sp_User_Authenticate');
      } catch (authError) {
        return res.status(401).json({ error: 'Account is inactive.' });
      }

      res.json({ ...user, token: createSession(user.User_ID) });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Create user
  router.post('/', async (req, res) => {
    let transaction;
    try {
      const { username, password, firstName, lastName, role, contactNumber } = req.body;
      if (!username || !password || !firstName || !lastName || !role) {
        return res.status(400).json({ error: 'All fields are required' });
      }
      if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
      if (!['Admin', 'Cashier', 'Groomer'].includes(role)) return res.status(400).json({ error: 'Invalid staff role' });
      if (role === 'Groomer' && !/^\d{10,11}$/.test(String(contactNumber || ''))) {
        return res.status(400).json({ error: 'A valid contact number is required for groomers' });
      }

      transaction = new sql.Transaction(pool);
      await transaction.begin();
      const userRequest = new sql.Request(transaction);
      const result = await userRequest
        .input('Username', sql.VarChar, username)
        .input('Password', sql.VarChar, await bcrypt.hash(password, 10))
        .input('First_Name', sql.VarChar, firstName)
        .input('Last_Name', sql.VarChar, lastName)
        .input('Role', sql.VarChar, role)
        .execute('sp_User_Insert');
      const userId = result.recordset[0].User_ID;
      if (role === 'Groomer') {
        await new sql.Request(transaction)
          .input('First_Name', sql.VarChar, firstName)
          .input('Last_Name', sql.VarChar, lastName)
          .input('Contact_Number', sql.VarChar, contactNumber)
          .input('Email', sql.VarChar, null)
          .input('Specialization', sql.VarChar, null)
          .execute('sp_Groomer_Insert');
      }
      await transaction.commit();
      res.status(201).json({ User_ID: userId, Username: username, First_Name: firstName, Last_Name: lastName, Role: role, Status_ID: 1 });
    } catch (error) {
      if (transaction) await transaction.rollback().catch(() => {});
      if (error.message.includes('UNIQUE KEY')) {
        res.status(400).json({ error: 'Username already exists' });
      } else {
        res.status(statusFor(error)).json({ error: friendlyDbError(error) });
      }
    }
  });

  // Change own password (requires current password)
  router.put('/:id/password', async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Current and new password are required' });
      }
      if (newPassword.length < 8) {
        return res.status(400).json({ error: 'New password must be at least 8 characters' });
      }
      const r = await pool.request()
        .input('User_ID', sql.Int, req.params.id)
        .query('SELECT Password FROM USERS WHERE User_ID = @User_ID');
      if (r.recordset.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      const ok = await bcrypt.compare(currentPassword, r.recordset[0].Password);
      if (!ok) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }
      await pool.request()
        .input('User_ID', sql.Int, req.params.id)
        .input('Password', sql.VarChar, await bcrypt.hash(newPassword, 10))
        .query('EXEC sp_User_ChangePassword @User_ID = @User_ID, @Password = @Password');
      res.json({ success: true, message: 'Password changed' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Update user
  router.put('/:id', async (req, res) => {
    let transaction;
    try {
      const { username, firstName, lastName, role, password, contactNumber } = req.body;
      if (!username || !String(username).trim() || !firstName || !lastName) {
        return res.status(400).json({ error: 'Username, first name and last name are required' });
      }
      if (password && password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' });
      }
      const current = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`SELECT u.Role, u.Status_ID, u.First_Name, u.Last_Name,
          (SELECT TOP 1 g.Groomer_ID FROM GROOMERS g WHERE g.First_Name = u.First_Name AND g.Last_Name = u.Last_Name) AS Groomer_ID
          FROM Users u WHERE u.User_ID = @id`);
      if (current.recordset.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (current.recordset[0].Role === 'Admin' && role !== 'Admin' &&
          Number(current.recordset[0].Status_ID) === 1 &&
          (await otherActiveAdmins(pool, req.params.id)) === 0) {
        return res.status(400).json({ error: 'You cannot change the role of the last active admin. Create or activate another admin first.' });
      }
      if (!['Admin', 'Cashier', 'Groomer'].includes(role)) return res.status(400).json({ error: 'Invalid staff role' });
      if (role === 'Groomer' && (!current.recordset[0].Groomer_ID || contactNumber) &&
          !/^\d{10,11}$/.test(String(contactNumber || ''))) {
        return res.status(400).json({ error: 'A valid contact number is required for groomers' });
      }
      transaction = new sql.Transaction(pool);
      await transaction.begin();
      await new sql.Request(transaction)
        .input('User_ID', sql.Int, req.params.id)
        .input('Username', sql.VarChar, String(username).trim())
        .input('First_Name', sql.VarChar, String(firstName).trim())
        .input('Last_Name', sql.VarChar, String(lastName).trim())
        .input('Role', sql.VarChar, role)
        .execute('sp_User_Update');
      const groomerId = current.recordset[0].Groomer_ID;
      if (role === 'Groomer' && groomerId) {
        await new sql.Request(transaction)
          .input('Groomer_ID', sql.Int, groomerId)
          .input('First_Name', sql.VarChar, String(firstName).trim())
          .input('Last_Name', sql.VarChar, String(lastName).trim())
          .input('Contact_Number', sql.VarChar, contactNumber || null)
          .query(`UPDATE GROOMERS SET First_Name = @First_Name, Last_Name = @Last_Name,
            Contact_Number = COALESCE(@Contact_Number, Contact_Number) WHERE Groomer_ID = @Groomer_ID`);
      } else if (role === 'Groomer') {
        await new sql.Request(transaction)
          .input('First_Name', sql.VarChar, String(firstName).trim())
          .input('Last_Name', sql.VarChar, String(lastName).trim())
          .input('Contact_Number', sql.VarChar, contactNumber)
          .input('Email', sql.VarChar, null)
          .input('Specialization', sql.VarChar, null)
          .execute('sp_Groomer_Insert');
      } else if (current.recordset[0].Role === 'Groomer' && groomerId) {
        await new sql.Request(transaction)
          .input('Groomer_ID', sql.Int, groomerId)
          .query('UPDATE GROOMERS SET Status_ID = 4 WHERE Groomer_ID = @Groomer_ID');
      }
      // Admin reset: only change the password when a new one was typed
      if (password) {
        await new sql.Request(transaction)
          .input('User_ID', sql.Int, req.params.id)
          .input('Password', sql.VarChar, await bcrypt.hash(password, 10))
          .query('EXEC sp_User_ChangePassword @User_ID = @User_ID, @Password = @Password');
      }
      await transaction.commit();
      res.json({ success: true, message: 'User updated' });
    } catch (error) {
      if (transaction) await transaction.rollback().catch(() => {});
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Delete user
  router.delete('/:id', async (req, res) => {
    try {
      const current = await pool.request()
        .input('User_ID', sql.Int, req.params.id)
        .query('SELECT Role, Status_ID FROM Users WHERE User_ID = @User_ID');
      if (current.recordset.length === 0) return res.status(404).json({ error: 'User not found' });
      if (current.recordset[0].Role === 'Admin' && Number(current.recordset[0].Status_ID) === 1 &&
          (await otherActiveAdmins(pool, req.params.id)) === 0) {
        return res.status(400).json({ error: 'At least one active admin account is required. Promote another staff account first.' });
      }
      await pool.request()
        .input('User_ID', sql.Int, req.params.id)
        .execute('sp_User_Deactivate');
      res.json({ success: true, message: 'User deactivated' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Toggle user between status 1 and 2
  router.patch('/:id/status', async (req, res) => {
    try {
      const cur = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query('SELECT Role, Status_ID, First_Name, Last_Name FROM Users WHERE User_ID = @id');
      if (cur.recordset.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      const isActive = Number(cur.recordset[0].Status_ID) === 1;
      if (isActive && cur.recordset[0].Role === 'Admin' &&
          (await otherActiveAdmins(pool, req.params.id)) === 0) {
        return res.status(400).json({ error: 'At least one active admin account is required. Create or activate another admin first.' });
      }
      await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(isActive
          ? 'EXEC sp_User_Deactivate @User_ID = @id'
          : 'EXEC sp_User_Reactivate @User_ID = @id');

      // Keep the matching groomer in step: Active -> Available (3), Inactive -> Unavailable (4)
      if (cur.recordset[0].Role === 'Groomer') {
        await pool.request()
          .input('f', sql.VarChar, cur.recordset[0].First_Name)
          .input('l', sql.VarChar, cur.recordset[0].Last_Name)
          .input('s', sql.Int, isActive ? 4 : 3)
          .query('UPDATE Groomers SET Status_ID = @s WHERE First_Name = @f AND Last_Name = @l');
      }
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT u.User_ID, u.Username, u.First_Name, u.Last_Name, u.Role, u.Status_ID, st.Status_Name
          FROM Users u
          LEFT JOIN Status st ON u.Status_ID = st.Status_ID
          WHERE u.User_ID = @id
        `);
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  return router;
};
