const express = require('express');
const sql = require('mssql');

module.exports = (pool) => {
  const router = express.Router();

  // Get all statuses
  router.get('/', async (req, res) => {
    try {
      const result = await pool.request()
        .query(`
          SELECT * FROM Status
          ORDER BY Status_ID ASC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get status by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT * FROM Status
          WHERE Status_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Status not found' });
      }
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};
