const express = require('express');
const sql = require('mssql');
const { friendlyDbError, statusFor } = require('../dbErrors');

module.exports = (pool) => {
  const router = express.Router();

  // Get all customers
  router.get('/', async (req, res) => {
    try {
      const result = await pool.request()
        .query(`
          SELECT c.*, s.Status_Name
          FROM Customers c
          LEFT JOIN Status s ON c.Status_ID = s.Status_ID
          ORDER BY c.Customer_ID DESC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Get customer by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT c.*, s.Status_Name
          FROM Customers c
          LEFT JOIN Status s ON c.Status_ID = s.Status_ID
          WHERE c.Customer_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  const EMAIL_RE = /^(?!.*\.\.)[A-Za-z0-9](?:[A-Za-z0-9._%+-]*[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;
  const emailOk = (e) => !e || (String(e).trim().length <= 254 && EMAIL_RE.test(String(e).trim()));

  // Create customer
  router.post('/', async (req, res) => {
    try {
      const { firstName, lastName, contactNumber, email, address } = req.body;
      if (!firstName || !lastName || !contactNumber) {
        return res.status(400).json({ error: 'First name, last name and contact number are required' });
      }
      if (!emailOk(email)) {
        return res.status(400).json({ error: 'Invalid email address' });
      }
      const result = await pool.request()
        .input('First_Name', sql.VarChar, firstName)
        .input('Last_Name', sql.VarChar, lastName)
        .input('Contact_Number', sql.VarChar, contactNumber)
        .input('Email', sql.VarChar, email || null)
        .input('Address', sql.VarChar, address || null)
        .execute('sp_Customer_Insert');
      const customerId = result.recordset[0].Customer_ID;
      res.status(201).json({ 
        Customer_ID: customerId,
        First_Name: firstName,
        Last_Name: lastName,
        Contact_Number: contactNumber,
        Email: email,
        Address: address,
        Status_ID: 1,
        Status_Name: 'Active'
      });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Update customer
  router.put('/:id', async (req, res) => {
    try {
      const { firstName, lastName, contactNumber, email, address } = req.body;
      if (!emailOk(email)) {
        return res.status(400).json({ error: 'Invalid email address' });
      }
      await pool.request()
        .input('Customer_ID', sql.Int, req.params.id)
        .input('First_Name', sql.VarChar, firstName)
        .input('Last_Name', sql.VarChar, lastName)
        .input('Contact_Number', sql.VarChar, contactNumber)
        .input('Email', sql.VarChar, email || null)
        .input('Address', sql.VarChar, address || null)
        .query(`EXEC sp_Customer_Update
          @Customer_ID = @Customer_ID, @First_Name = @First_Name, @Last_Name = @Last_Name,
          @Contact_Number = @Contact_Number, @Email = @Email, @Address = @Address`);
      res.json({ success: true, message: 'Customer updated' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Delete customer
  router.delete('/:id', async (req, res) => {
    try {
      await pool.request()
        .input('Customer_ID', sql.Int, req.params.id)
        .execute('sp_Customer_Deactivate');
      res.json({ success: true, message: 'Customer deactivated' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Toggle customer between status 1 and 2
  router.patch('/:id/status', async (req, res) => {
    try {
      const cur = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query('SELECT Status_ID FROM Customers WHERE Customer_ID = @id');
      if (cur.recordset.length === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }
      const before = Number(cur.recordset[0].Status_ID);
      await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(before === 1
          ? 'EXEC sp_Customer_Deactivate @Customer_ID = @id'
          : 'EXEC sp_Customer_Reactivate @Customer_ID = @id');
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT c.*, st.Status_Name
          FROM Customers c
          LEFT JOIN Status st ON c.Status_ID = st.Status_ID
          WHERE c.Customer_ID = @id
        `);
      const updated = result.recordset[0];
      if (Number(updated.Status_ID) === before) {
        return res.status(500).json({ error: 'The customer status was not saved in the database. Run database-patch.sql in SSMS, then restart the backend.' });
      }
      res.json(updated);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  return router;
};
