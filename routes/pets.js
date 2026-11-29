const express = require('express');
const sql = require('mssql');
const { friendlyDbError, statusFor } = require('../dbErrors');

const invalidWeight = (w) =>
  w !== undefined && w !== null && w !== '' && !(Number(w) > 0 && Number(w) <= 999.99);
const WEIGHT_MSG = 'Weight must be greater than 0 and not more than 999.99 kg.';
const futureDate = (d) => {
  if (!d) return false;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return String(d).slice(0, 10) > today;
};

const titleCase = (v) => String(v || '').trim().replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());

module.exports = (pool) => {
  const router = express.Router();

  // Get all pets
  router.get('/', async (req, res) => {
    try {
      const result = await pool.request()
        .query(`
          SELECT p.*, c.First_Name, c.Last_Name, s.Status_Name
          FROM Pets p
          LEFT JOIN Customers c ON p.Customer_ID = c.Customer_ID
          LEFT JOIN Status s ON p.Status_ID = s.Status_ID
          ORDER BY p.Pet_ID DESC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Get pets by customer ID
  router.get('/customer/:customerId', async (req, res) => {
    try {
      const result = await pool.request()
        .input('customerId', sql.Int, req.params.customerId)
        .query(`
          SELECT p.*, s.Status_Name
          FROM Pets p
          LEFT JOIN Status s ON p.Status_ID = s.Status_ID
          WHERE p.Customer_ID = @customerId
          ORDER BY p.Pet_ID DESC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Get pet by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT p.*, c.First_Name, c.Last_Name, s.Status_Name
          FROM Pets p
          LEFT JOIN Customers c ON p.Customer_ID = c.Customer_ID
          LEFT JOIN Status s ON p.Status_ID = s.Status_ID
          WHERE p.Pet_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Pet not found' });
      }
      res.json(result.recordset[0]);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Create pet
  router.post('/', async (req, res) => {
    try {
      const { customerId, petName, species, breed, gender, birthDate, color, weightKg, specialNotes } = req.body;
      if (!customerId || !petName || !species) {
        return res.status(400).json({ error: 'Customer, pet name and species are required' });
      }
      if (invalidWeight(weightKg)) return res.status(400).json({ error: WEIGHT_MSG });
      if (futureDate(birthDate)) return res.status(400).json({ error: 'Birth date cannot be in the future.' });
      const result = await pool.request()
        .input('Customer_ID', sql.Int, customerId)
        .input('Pet_Name', sql.VarChar, petName)
        .input('Species', sql.VarChar, titleCase(species))
        .input('Breed', sql.VarChar, breed || null)
        .input('Gender', sql.VarChar, gender || null)
        .input('Birth_Date', sql.Date, birthDate || null)
        .input('Color', sql.VarChar, color || null)
        .input('Weight_Kg', sql.Decimal(5,2), weightKg || null)
        .input('Special_Notes', sql.VarChar, specialNotes || null)
        .execute('sp_Pet_Insert');
      const petId = result.recordset[0].Pet_ID;
      res.status(201).json({ Pet_ID: petId, ...req.body });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Update pet
  router.put('/:id', async (req, res) => {
    try {
      const { petName, species, breed, gender, birthDate, color, weightKg, specialNotes } = req.body;
      if (invalidWeight(weightKg)) return res.status(400).json({ error: WEIGHT_MSG });
      if (futureDate(birthDate)) return res.status(400).json({ error: 'Birth date cannot be in the future.' });
      await pool.request()
        .input('Pet_ID', sql.Int, req.params.id)
        .input('Pet_Name', sql.VarChar, petName)
        .input('Species', sql.VarChar, titleCase(species))
        .input('Breed', sql.VarChar, breed || null)
        .input('Gender', sql.VarChar, gender || null)
        .input('Birth_Date', sql.Date, birthDate || null)
        .input('Color', sql.VarChar, color || null)
        .input('Weight_Kg', sql.Decimal(5,2), weightKg || null)
        .input('Special_Notes', sql.VarChar, specialNotes || null)
        .query(`EXEC sp_Pet_Update
          @Pet_ID = @Pet_ID, @Pet_Name = @Pet_Name, @Species = @Species, @Breed = @Breed,
          @Gender = @Gender, @Birth_Date = @Birth_Date, @Color = @Color,
          @Weight_Kg = @Weight_Kg, @Special_Notes = @Special_Notes`);
      res.json({ success: true, message: 'Pet updated' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Delete pet
  router.delete('/:id', async (req, res) => {
    try {
      await pool.request()
        .input('Pet_ID', sql.Int, req.params.id)
        .execute('sp_Pet_Deactivate');
      res.json({ success: true, message: 'Pet deactivated' });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  // Toggle pet between status 1 and 2
  router.patch('/:id/status', async (req, res) => {
    try {
      const cur = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query('SELECT Status_ID FROM Pets WHERE Pet_ID = @id');
      if (cur.recordset.length === 0) {
        return res.status(404).json({ error: 'Pet not found' });
      }
      const before = Number(cur.recordset[0].Status_ID);
      await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(before === 1
          ? 'EXEC sp_Pet_Deactivate @Pet_ID = @id'
          : 'EXEC sp_Pet_Reactivate @Pet_ID = @id');
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT p.*, st.Status_Name
          FROM Pets p
          LEFT JOIN Status st ON p.Status_ID = st.Status_ID
          WHERE p.Pet_ID = @id
        `);
      const updated = result.recordset[0];
      if (Number(updated.Status_ID) === before) {
        return res.status(500).json({ error: 'The pet status was not saved in the database. Run database-patch.sql in SSMS, then restart the backend.' });
      }
      res.json(updated);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  return router;
};
