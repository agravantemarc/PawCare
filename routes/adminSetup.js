const crypto = require('crypto');
const express = require('express');
const sql = require('mssql');
const bcrypt = require('bcryptjs');
const { friendlyDbError, statusFor } = require('../dbErrors');

const setupTokenMatches = (candidate, expected) => {
  if (typeof candidate !== 'string' || typeof expected !== 'string' || !expected) return false;
  const candidateBuffer = Buffer.from(candidate);
  const expectedBuffer = Buffer.from(expected);
  return candidateBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(candidateBuffer, expectedBuffer);
};

module.exports = (pool) => {
  const router = express.Router();

  router.get('/status', async (req, res) => {
    try {
      const result = await pool.request().query('SELECT COUNT(*) AS n FROM dbo.Users');
      res.json({ hasUsers: result.recordset[0].n > 0 });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  router.post('/register', async (req, res) => {
    let transaction;
    try {
      const { setupToken, username, password, firstName, lastName } = req.body;
      if (!setupTokenMatches(setupToken, process.env.ADMIN_SETUP_TOKEN)) {
        return res.status(403).json({ error: 'The private administrator setup link is invalid or has expired.' });
      }
      if (!username || !password || !firstName || !lastName) {
        return res.status(400).json({ error: 'All fields are required.' });
      }
      if (String(password).length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters.' });
      }
      if (String(username).trim().length > 30) {
        return res.status(400).json({ error: 'Username must be 30 characters or fewer.' });
      }

      transaction = new sql.Transaction(pool);
      await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
      const users = await new sql.Request(transaction)
        .query('SELECT COUNT(*) AS n FROM dbo.Users WITH (TABLOCKX, HOLDLOCK)');
      if (users.recordset[0].n > 0) {
        await transaction.rollback();
        return res.status(403).json({ error: 'Administrator setup is already complete. Sign in through the staff portal.' });
      }

      const result = await new sql.Request(transaction)
        .input('Username', sql.VarChar, String(username).trim())
        .input('Password', sql.VarChar, await bcrypt.hash(password, 10))
        .input('First_Name', sql.VarChar, String(firstName).trim())
        .input('Last_Name', sql.VarChar, String(lastName).trim())
        .input('Role', sql.VarChar, 'Admin')
        .execute('sp_User_Insert');
      await transaction.commit();

      res.status(201).json({
        User_ID: result.recordset[0].User_ID,
        Username: String(username).trim(),
        First_Name: String(firstName).trim(),
        Last_Name: String(lastName).trim(),
        Role: 'Admin',
        Status_ID: 1
      });
    } catch (error) {
      if (transaction) await transaction.rollback().catch(() => {});
      if (error.message && error.message.includes('UNIQUE KEY')) {
        return res.status(400).json({ error: 'That username is already taken.' });
      }
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  return router;
};
