const express = require('express');
const sql = require('mssql');

module.exports = (pool) => {
  const router = express.Router();

  // Attach the services picked at booking (APPOINTMENTS.Service_IDs, e.g. '2,3') to appointment rows.
  const attachServices = async (rows) => {
    const idsOf = (r) => String(r.Service_IDs || '').split(',').map(Number).filter(Number.isInteger);
    const all = [...new Set(rows.flatMap(idsOf))];
    const catalog = all.length
      ? (await pool.request().query(`SELECT Service_ID, Service_Name, Description, Price, Duration_Minutes FROM SERVICES WHERE Service_ID IN (${all.join(',')})`)).recordset
      : [];
    return rows.map(r => {
      const services = idsOf(r).map(id => catalog.find(x => x.Service_ID === id)).filter(Boolean)
        .map(x => ({ ...x, Unit_Price: x.Price }));
      return {
        ...r,
        Services: services,
        Total_Price: services.reduce((n, x) => n + Number(x.Price), 0),
        Total_Duration: services.reduce((n, x) => n + Number(x.Duration_Minutes), 0)
      };
    });
  };

  // Get all appointments
  router.get('/', async (req, res) => {
    try {
      const result = await pool.request()
        .query(`
          SELECT a.*, 
                 c.First_Name AS Customer_First_Name, c.Last_Name AS Customer_Last_Name,
                 p.Pet_Name,
                 g.First_Name AS Groomer_First_Name, g.Last_Name AS Groomer_Last_Name,
                 s.Status_Name
          FROM Appointments a
          LEFT JOIN Customers c ON a.Customer_ID = c.Customer_ID
          LEFT JOIN Pets p ON a.Pet_ID = p.Pet_ID
          LEFT JOIN Groomers g ON a.Groomer_ID = g.Groomer_ID
          LEFT JOIN Status s ON a.Status_ID = s.Status_ID
          ORDER BY a.Appointment_Date DESC
        `);
      res.json(await attachServices(result.recordset));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Completed appointments that do not have an invoice yet.
  router.get('/completed/uninvoiced', async (req, res) => {
    try {
      const result = await pool.request().query(`
        SELECT a.*,
               c.First_Name AS Customer_First_Name, c.Last_Name AS Customer_Last_Name,
               p.Pet_Name,
               g.First_Name AS Groomer_First_Name, g.Last_Name AS Groomer_Last_Name,
               s.Status_Name
        FROM Appointments a
        LEFT JOIN Customers c ON a.Customer_ID = c.Customer_ID
        LEFT JOIN Pets p ON a.Pet_ID = p.Pet_ID
        LEFT JOIN Groomers g ON a.Groomer_ID = g.Groomer_ID
        LEFT JOIN Status s ON a.Status_ID = s.Status_ID
        WHERE s.Status_Name = 'Completed'
          AND NOT EXISTS (
            SELECT 1 FROM TRANSACTION_HEADER th WHERE th.Appointment_ID = a.Appointment_ID
          )
        ORDER BY a.Appointment_Date DESC, a.Appointment_Time ASC
      `);
      res.json(await attachServices(result.recordset));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get appointment by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT a.*, 
                 c.First_Name AS Customer_First_Name, c.Last_Name AS Customer_Last_Name,
                 p.Pet_Name,
                 g.First_Name AS Groomer_First_Name, g.Last_Name AS Groomer_Last_Name,
                 s.Status_Name
          FROM Appointments a
          LEFT JOIN Customers c ON a.Customer_ID = c.Customer_ID
          LEFT JOIN Pets p ON a.Pet_ID = p.Pet_ID
          LEFT JOIN Groomers g ON a.Groomer_ID = g.Groomer_ID
          LEFT JOIN Status s ON a.Status_ID = s.Status_ID
          WHERE a.Appointment_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Appointment not found' });
      }
      res.json((await attachServices([result.recordset[0]]))[0]);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get appointments by date
  router.get('/date/:date', async (req, res) => {
    try {
      const result = await pool.request()
        .input('date', sql.Date, req.params.date)
        .query(`
          SELECT a.*, 
                 c.First_Name AS Customer_First_Name, c.Last_Name AS Customer_Last_Name,
                 p.Pet_Name,
                 g.First_Name AS Groomer_First_Name, g.Last_Name AS Groomer_Last_Name,
                 s.Status_Name
          FROM Appointments a
          LEFT JOIN Customers c ON a.Customer_ID = c.Customer_ID
          LEFT JOIN Pets p ON a.Pet_ID = p.Pet_ID
          LEFT JOIN Groomers g ON a.Groomer_ID = g.Groomer_ID
          LEFT JOIN Status s ON a.Status_ID = s.Status_ID
          WHERE a.Appointment_Date = @date
          ORDER BY a.Appointment_Time ASC
        `);
      res.json(await attachServices(result.recordset));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Check groomer availability
  router.post('/check-availability', async (req, res) => {
    try {
      const { Groomer_ID, Appointment_Date, Appointment_Time, Total_Minutes } = req.body;
      if (!Total_Minutes || Number(Total_Minutes) < 1) {
        return res.status(400).json({ error: 'Total_Minutes (sum of the selected services\' duration) is required' });
      }

      const result = await pool.request()
        .input('Groomer_ID', sql.Int, Groomer_ID)
        .input('Date', sql.VarChar, Appointment_Date)
        .input('Start', sql.VarChar, Appointment_Time)
        .input('TotalMinutes', sql.Int, Number(Total_Minutes))
        .query(`
          SELECT a.Appointment_ID,
                 CONVERT(VARCHAR(5), a.Appointment_Time, 108) AS Confirmed_Start,
                 CONVERT(VARCHAR(5), DATEADD(MINUTE, ISNULL(NULLIF(SUM(sv.Duration_Minutes), 0), 60), a.Appointment_Time), 108) AS Confirmed_End
          FROM APPOINTMENTS a
          LEFT JOIN SERVICES sv ON sv.Service_ID IN (SELECT CAST(value AS INT) FROM STRING_SPLIT(a.Service_IDs, ','))
          WHERE a.Groomer_ID = @Groomer_ID
            AND a.Appointment_Date = CAST(@Date AS DATE)
            AND a.Status_ID IN (5, 6)
          GROUP BY a.Appointment_ID, a.Appointment_Time
          HAVING a.Appointment_Time < DATEADD(MINUTE, @TotalMinutes, CAST(@Start AS TIME))
             AND DATEADD(MINUTE, ISNULL(NULLIF(SUM(sv.Duration_Minutes), 0), 60), a.Appointment_Time) > CAST(@Start AS TIME)
        `);

      console.log('check-availability:', req.body, '-> conflicts:', result.recordset.length);

      res.json({
        available: result.recordset.length === 0,
        conflicts: result.recordset
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Create appointment
  router.post('/', async (req, res) => {
      try {
          const { 
              Customer_ID, 
              Pet_ID, 
              Groomer_ID, 
              Appointment_Date, 
              Appointment_Time, 
              Services = [] 
          } = req.body;

          // Reject appointments that start in the past (server local time)
          const startAt = new Date(`${String(Appointment_Date).slice(0, 10)}T${String(Appointment_Time).slice(0, 5)}:00`);
          if (isNaN(startAt.getTime()) || startAt < new Date()) {
              return res.status(400).json({ error: 'Appointment date and time cannot be in the past' });
          }

          // Accepts IDs or {Service_ID} objects
          const serviceIds = [...new Set((Services || []).map(x => Number(typeof x === 'object' ? x.Service_ID : x)).filter(Number.isInteger))];

          const result = await pool.request()
              .input('Customer_ID', sql.Int, Customer_ID)
              .input('Pet_ID', sql.Int, Pet_ID)
              .input('Groomer_ID', sql.Int, Groomer_ID)
              .input('Appointment_Date', sql.Date, Appointment_Date)
              .input('AppointmentTime', sql.VarChar, Appointment_Time)
              .input('Service_IDs', sql.VarChar, serviceIds.join(',') || null)
              .execute('sp_Appointment_Create');

          const appointmentId = result.recordset[0].Appointment_ID;

          // Fetch and return the full appointment details to satisfy BookingPage.jsx Step 4
          const detailsResult = await pool.request()
              .input('Appointment_ID', sql.Int, appointmentId)
              .query(`
                  SELECT 
                      a.Appointment_ID,
                      a.Appointment_Date,
                      CONVERT(VARCHAR(5), a.Appointment_Time, 108) AS Appointment_Time,
                      CONCAT(c.First_Name, ' ', c.Last_Name) AS Customer_Name,
                      p.Pet_Name,
                      CONCAT(g.First_Name, ' ', g.Last_Name) AS Groomer_Name,
                      s.Status_Name, a.Service_IDs
                  FROM APPOINTMENTS a
                  JOIN CUSTOMERS c ON c.Customer_ID = a.Customer_ID
                  JOIN PETS p ON p.Pet_ID = a.Pet_ID
                  JOIN GROOMERS g ON g.Groomer_ID = a.Groomer_ID
                  JOIN STATUS s ON s.Status_ID = a.Status_ID
                  WHERE a.Appointment_ID = @Appointment_ID
              `);

          res.json((await attachServices([detailsResult.recordset[0]]))[0]);

      } catch (error) {
          if (/double booking/i.test(error.message)) {
              return res.status(409).json({ error: 'This groomer is already booked at this time slot.' });
          }
          res.status(500).json({ error: error.message });
      }
  });

  // Update appointment
  router.put('/:id', async (req, res) => {
    try {
      const b = req.body;
      const statusId = Number(b.statusId ?? b.Status_ID);
      const statusProcs = { 6: 'sp_Appointment_Confirm', 7: 'sp_Appointment_Cancel', 8: 'sp_Appointment_Complete' };
      if (statusProcs[statusId]) {
        const procReq = pool.request().input('Appointment_ID', sql.Int, req.params.id);
          if (statusId === 6) procReq.input('Confirmed_By', sql.Int, b.confirmedBy ?? b.Confirmed_By ?? null);
          await procReq.execute(statusProcs[statusId]);
        const check = await pool.request()
          .input('id', sql.Int, req.params.id)
          .query('SELECT Status_ID FROM Appointments WHERE Appointment_ID = @id');
        if (check.recordset.length === 0 || check.recordset[0].Status_ID !== statusId) {
          return res.status(400).json({ error: 'That status change is not allowed for the current appointment status.' });
        }
        return res.json({ success: true, message: 'Appointment updated' });
      }
      const date = b.appointmentDate ?? b.Appointment_Date;
      const time = b.appointmentTime ?? b.Appointment_Time;
      const groomer = b.groomerId ?? b.Groomer_ID;
      if (!date || !time || !groomer) {
        return res.status(400).json({ error: 'Date, time and groomer are required' });
      }
      await pool.request()
        .input('Appointment_ID', sql.Int, req.params.id)
        .input('New_Date', sql.Date, String(date).slice(0, 10))
        .input('New_Time', sql.VarChar, String(time).slice(0, 5))
        .input('New_Groomer_ID', sql.Int, groomer)
        .execute('sp_Appointment_Reschedule');
      res.json({ success: true, message: 'Appointment updated' });
    } catch (error) {
      if (/double booking/i.test(error.message)) {
        return res.status(409).json({ error: 'This groomer is already booked at this time slot.' });
      }
      res.status(error.number === 50000 ? 400 : 500).json({ error: error.message });
    }
  });

  // Delete appointment
  router.delete('/:id', async (req, res) => {
    try {
      const chk = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`SELECT a.Status_ID, (SELECT COUNT(*) FROM TRANSACTION_HEADER th WHERE th.Appointment_ID = a.Appointment_ID) AS Invoices
                FROM APPOINTMENTS a WHERE a.Appointment_ID = @id`);
      if (chk.recordset.length === 0) return res.status(404).json({ error: 'Appointment not found' });
      const { Status_ID, Invoices } = chk.recordset[0];
      if (![5, 7].includes(Status_ID) || Invoices > 0) {
        return res.status(409).json({ error: 'Only Pending or Declined appointments without an invoice can be deleted.' });
      }
      await pool.request()
        .input('id', sql.Int, req.params.id)
        .query('DELETE FROM APPOINTMENTS WHERE Appointment_ID = @id');
      res.json({ success: true, message: 'Appointment deleted' });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};
