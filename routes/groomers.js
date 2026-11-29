const express = require('express');
const sql = require('mssql');
const { friendlyDbError, statusFor } = require('../dbErrors');

module.exports = (pool) => {
  const router = express.Router();

  // Get all groomers
  router.get('/', async (req, res) => {
    try {
      const result = await pool.request()
        .query(`
          SELECT g.*, s.Status_Name
          FROM Groomers g
          LEFT JOIN Status s ON g.Status_ID = s.Status_ID
          ORDER BY g.Groomer_ID DESC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Get groomer by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT g.*, s.Status_Name
          FROM Groomers g
          LEFT JOIN Status s ON g.Status_ID = s.Status_ID
          WHERE g.Groomer_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Groomer not found' });
      }
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Create groomer
  router.post('/', async (req, res) => {
    try {
      const { firstName, lastName, contactNumber, email, specialization } = req.body;
      if (!firstName || !lastName || !contactNumber) {
        return res.status(400).json({ error: 'First name, last name and contact number are required' });
      }
      const result = await pool.request()
        .input('First_Name', sql.VarChar, firstName)
        .input('Last_Name', sql.VarChar, lastName)
        .input('Contact_Number', sql.VarChar, contactNumber)
        .input('Email', sql.VarChar, email || null)
        .input('Specialization', sql.VarChar, specialization || null)
        .execute('sp_Groomer_Insert');
      const groomerId = result.recordset[0].Groomer_ID;
      res.status(201).json({ Groomer_ID: groomerId, ...req.body });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Update groomer
  router.put('/:id', async (req, res) => {
    try {
      const { firstName, lastName, contactNumber, email, specialization } = req.body;
      await pool.request()
        .input('Groomer_ID', sql.Int, req.params.id)
        .input('First_Name', sql.VarChar, firstName)
        .input('Last_Name', sql.VarChar, lastName)
        .input('Contact_Number', sql.VarChar, contactNumber)
        .input('Email', sql.VarChar, email || null)
        .input('Specialization', sql.VarChar, specialization || null)
        .execute('sp_Groomer_Update');
      res.json({ success: true, message: 'Groomer updated' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Delete groomer
  router.delete('/:id', async (req, res) => {
    try {
      await pool.request()
        .input('Groomer_ID', sql.Int, req.params.id)
        .input('Is_Available', sql.Bit, 0)
        .execute('sp_Groomer_SetAvailability');
      res.json({ success: true, message: 'Groomer set to unavailable' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Toggle groomer between status 3 and 4
  router.patch('/:id/status', async (req, res) => {
    try {
      const cur = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query('SELECT Status_ID FROM Groomers WHERE Groomer_ID = @id');
      if (cur.recordset.length === 0) {
        return res.status(404).json({ error: 'Groomer not found' });
      }
      await pool.request()
        .input('Groomer_ID', sql.Int, req.params.id)
        .input('Is_Available', sql.Bit, cur.recordset[0].Status_ID === 3 ? 0 : 1)
        .execute('sp_Groomer_SetAvailability');

      // Keep an enrolled groomer's login account in step with availability.
      const g = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query('SELECT First_Name, Last_Name, Status_ID FROM Groomers WHERE Groomer_ID = @id');
      const { First_Name, Last_Name, Status_ID } = g.recordset[0];
      const nowAvailable = Number(Status_ID) === 3;
      const existing = await pool.request()
        .input('f', sql.VarChar, First_Name)
        .input('l', sql.VarChar, Last_Name)
        .query("SELECT User_ID FROM Users WHERE Role = 'Groomer' AND First_Name = @f AND Last_Name = @l");
      if (existing.recordset.length > 0) {
        await pool.request()
          .input('f', sql.VarChar, First_Name)
          .input('l', sql.VarChar, Last_Name)
          .input('s', sql.Int, nowAvailable ? 1 : 2)
          .query("UPDATE Users SET Status_ID = @s WHERE Role = 'Groomer' AND First_Name = @f AND Last_Name = @l");
      }

      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT g.*, st.Status_Name
          FROM Groomers g
          LEFT JOIN Status st ON g.Status_ID = st.Status_ID
          WHERE g.Groomer_ID = @id
        `);
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  return router;
};
