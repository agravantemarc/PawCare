const express = require('express');
const sql = require('mssql');
const { friendlyDbError, statusFor } = require('../dbErrors');

module.exports = (pool) => {
  const router = express.Router();

  // Get all services
  router.get('/', async (req, res) => {
    try {
      const onlyAvailable = req.query.status === 'available';
      const result = await pool.request()
        .query(`
          SELECT s.*, st.Status_Name
          FROM Services s
          LEFT JOIN Status st ON s.Status_ID = st.Status_ID
          ${onlyAvailable ? 'WHERE s.Status_ID = 3' : ''}
          ORDER BY s.Service_ID DESC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Get service by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT s.*, st.Status_Name
          FROM Services s
          LEFT JOIN Status st ON s.Status_ID = st.Status_ID
          WHERE s.Service_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Service not found' });
      }
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Create service
  router.post('/', async (req, res) => {
    try {
      const { serviceName, description, price, durationMinutes } = req.body;
      if (!(Number(price) > 0)) return res.status(400).json({ error: 'Price must be greater than 0.' });
      if (!(Number(durationMinutes) >= 1)) return res.status(400).json({ error: 'Duration must be at least 1 minute.' });
      if (!serviceName || price == null || durationMinutes == null) {
        return res.status(400).json({ error: 'Service name, price and duration are required' });
      }
      const result = await pool.request()
        .input('Service_Name', sql.VarChar, serviceName)
        .input('Description', sql.VarChar, description || null)
        .input('Price', sql.Decimal(10,2), price)
        .input('Duration_Minutes', sql.Int, durationMinutes)
        .execute('sp_Service_Insert');
      const serviceId = result.recordset[0].Service_ID;
      res.status(201).json({ Service_ID: serviceId, ...req.body });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Update service
  router.put('/:id', async (req, res) => {
    try {
      const { serviceName, description, price, durationMinutes } = req.body;
      if (!(Number(price) > 0)) return res.status(400).json({ error: 'Price must be greater than 0.' });
      if (!(Number(durationMinutes) >= 1)) return res.status(400).json({ error: 'Duration must be at least 1 minute.' });
      await pool.request()
        .input('Service_ID', sql.Int, req.params.id)
        .input('Service_Name', sql.VarChar, serviceName)
        .input('Description', sql.VarChar, description || null)
        .input('Price', sql.Decimal(10,2), price)
        .input('Duration_Minutes', sql.Int, durationMinutes)
        .execute('sp_Service_Update');
      res.json({ success: true, message: 'Service updated' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Delete service
  router.delete('/:id', async (req, res) => {
    try {
      await pool.request()
        .input('Service_ID', sql.Int, req.params.id)
        .execute('sp_Service_Delete');
      res.json({ success: true, message: 'Service deleted' });
    } catch (error) {
      if (/REFERENCE constraint/i.test(error.message)) {
        return res.status(409).json({ error: 'This service is already used in invoices. Set it to Unavailable instead.' });
      }
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

    // Check whether a service can be disabled
  router.get('/:id/can-disable', async (req, res) => {
    res.json({ canDisable: true });
  });

  // Toggle service between Available (3) and Unavailable (4)
  router.patch('/:id/status', async (req, res) => {
    try {
      const cur = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query('SELECT Status_ID FROM Services WHERE Service_ID = @id');
      if (cur.recordset.length === 0) {
        return res.status(404).json({ error: 'Service not found' });
      }
      await pool.request()
        .input('Service_ID', sql.Int, req.params.id)
        .input('Is_Available', sql.Bit, cur.recordset[0].Status_ID === 3 ? 0 : 1)
        .execute('sp_Service_SetAvailability');
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT s.*, st.Status_Name
          FROM Services s
          LEFT JOIN Status st ON s.Status_ID = st.Status_ID
          WHERE s.Service_ID = @id
        `);
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  return router;
};
