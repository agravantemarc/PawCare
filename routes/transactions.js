const express = require('express');
const sql = require('mssql');

module.exports = (pool) => {
  const router = express.Router();

  // Get all transactions
  router.get('/', async (req, res) => {
    try {
      const result = await pool.request()
        .query(`
             SELECT th.*,
               th.Invoice_Date AS Transaction_Date,
               (SELECT COALESCE(SUM(td.Unit_Price), 0) FROM TRANSACTION_DETAILS td WHERE td.Transaction_Header_ID = th.Transaction_Header_ID) AS Total_Amount,
               CASE WHEN th.Status_ID = 8 THEN (SELECT COALESCE(SUM(td.Unit_Price), 0) FROM TRANSACTION_DETAILS td WHERE td.Transaction_Header_ID = th.Transaction_Header_ID) ELSE 0 END AS Paid_Amount,
               (SELECT Payment_Method FROM PAYMENTS pm WHERE pm.Payment_ID = th.Payment_ID) AS Payment_Method,
                 a.Appointment_Date, c.First_Name, c.Last_Name, p.Pet_Name,
                 u.First_Name AS Processed_By_First, u.Last_Name AS Processed_By_Last,
                 s.Status_Name
          FROM TRANSACTION_HEADER th
          LEFT JOIN Appointments a ON th.Appointment_ID = a.Appointment_ID
          LEFT JOIN Customers c ON a.Customer_ID = c.Customer_ID
          LEFT JOIN Pets p ON a.Pet_ID = p.Pet_ID
          LEFT JOIN Users u ON th.Processed_By = u.User_ID
          LEFT JOIN Status s ON th.Status_ID = s.Status_ID
          ORDER BY th.Transaction_Header_ID DESC
        `);
      res.json(result.recordset);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get transaction by ID
  router.get('/:id', async (req, res) => {
    try {
      const result = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
             SELECT th.*,
               th.Invoice_Date AS Transaction_Date,
               (SELECT COALESCE(SUM(td.Unit_Price), 0) FROM TRANSACTION_DETAILS td WHERE td.Transaction_Header_ID = th.Transaction_Header_ID) AS Total_Amount,
               CASE WHEN th.Status_ID = 8 THEN (SELECT COALESCE(SUM(td.Unit_Price), 0) FROM TRANSACTION_DETAILS td WHERE td.Transaction_Header_ID = th.Transaction_Header_ID) ELSE 0 END AS Paid_Amount,
               (SELECT Payment_Method FROM PAYMENTS pm WHERE pm.Payment_ID = th.Payment_ID) AS Payment_Method,
                 a.Appointment_Date, c.First_Name, c.Last_Name, p.Pet_Name,
                 u.First_Name AS Processed_By_First, u.Last_Name AS Processed_By_Last,
                 s.Status_Name
          FROM TRANSACTION_HEADER th
          LEFT JOIN Appointments a ON th.Appointment_ID = a.Appointment_ID
          LEFT JOIN Customers c ON a.Customer_ID = c.Customer_ID
          LEFT JOIN Pets p ON a.Pet_ID = p.Pet_ID
          LEFT JOIN Users u ON th.Processed_By = u.User_ID
          LEFT JOIN Status s ON th.Status_ID = s.Status_ID
          WHERE th.Transaction_Header_ID = @id
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      // Get transaction details
      const detailsResult = await pool.request()
        .input('id', sql.Int, req.params.id)
        .query(`
          SELECT td.*, srv.Service_Name
          FROM TRANSACTION_DETAILS td
          LEFT JOIN Services srv ON td.Service_ID = srv.Service_ID
          WHERE td.Transaction_Header_ID = @id
        `);

      const transaction = result.recordset[0];
      transaction.Details = detailsResult.recordset;

      res.json(transaction);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get transaction by appointment ID
  router.get('/appointment/:appointmentId', async (req, res) => {
    try {
      const result = await pool.request()
        .input('appointmentId', sql.Int, req.params.appointmentId)
        .query(`
             SELECT th.*,
               th.Invoice_Date AS Transaction_Date,
               (SELECT COALESCE(SUM(td.Unit_Price), 0) FROM TRANSACTION_DETAILS td WHERE td.Transaction_Header_ID = th.Transaction_Header_ID) AS Total_Amount,
               CASE WHEN th.Status_ID = 8 THEN (SELECT COALESCE(SUM(td.Unit_Price), 0) FROM TRANSACTION_DETAILS td WHERE td.Transaction_Header_ID = th.Transaction_Header_ID) ELSE 0 END AS Paid_Amount,
               (SELECT Payment_Method FROM PAYMENTS pm WHERE pm.Payment_ID = th.Payment_ID) AS Payment_Method,
                 a.Appointment_Date, c.First_Name, c.Last_Name, p.Pet_Name,
                 u.First_Name AS Processed_By_First, u.Last_Name AS Processed_By_Last,
                 s.Status_Name
          FROM TRANSACTION_HEADER th
          LEFT JOIN Appointments a ON th.Appointment_ID = a.Appointment_ID
          LEFT JOIN Customers c ON a.Customer_ID = c.Customer_ID
          LEFT JOIN Pets p ON a.Pet_ID = p.Pet_ID
          LEFT JOIN Users u ON th.Processed_By = u.User_ID
          LEFT JOIN Status s ON th.Status_ID = s.Status_ID
          WHERE th.Appointment_ID = @appointmentId
        `);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json(result.recordset[0]);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Create transaction (invoice)
  router.post('/', async (req, res) => {
    try {
      const { appointmentId, processedBy, services } = req.body;
      if (!appointmentId || !processedBy) {
        return res.status(400).json({ error: 'Appointment ID and processed by are required' });
      }
      if (!services || services.length === 0) {
        return res.status(400).json({ error: 'At least one service is required to create an invoice' });
      }
      const created = await pool.request()
        .input('Appointment_ID', sql.Int, appointmentId)
        .input('Processed_By', sql.Int, processedBy)
        .input('Payment_ID', sql.Int, 1) // Cash by default; payment is settled later
        .input('Service_ID', sql.Int, services[0].Service_ID)
        .execute('sp_Transaction_Create');
      const header = created.recordset[0];
      for (const service of services.slice(1)) {
        await pool.request()
          .input('Transaction_Header_ID', sql.Int, header.Transaction_Header_ID)
          .input('Service_ID', sql.Int, service.Service_ID)
          .execute('sp_TransactionDetail_Add');
      }
      const pending = await pool.request().query("SELECT Status_ID FROM STATUS WHERE Status_Name = 'Pending'");
      res.status(201).json({
        Transaction_Header_ID: header.Transaction_Header_ID,
        Service_Invoice_Number: header.Service_Invoice_Number,
        Status_ID: pending.recordset[0].Status_ID
      });
    } catch (error) {
      if (/UQ_TH_APPOINTMENT/i.test(error.message)) {
        return res.status(409).json({ error: 'This appointment already has an invoice.' });
      }
      res.status(error.number === 50000 ? 400 : 500).json({ error: error.message });
    }
  });

  // Update transaction status
  router.put('/:id', async (req, res) => {
    try {
      const { statusId, paymentId } = req.body;

      await pool.request()
        .input('id', sql.Int, req.params.id)
        .input('statusId', sql.Int, statusId)
        .input('paymentId', sql.Int, paymentId || null)
        .query(`
          UPDATE TRANSACTION_HEADER
          SET Status_ID = @statusId,
              Payment_ID = COALESCE(@paymentId, Payment_ID),
              Payment_Date = CASE WHEN @statusId = 8 THEN GETDATE() ELSE Payment_Date END
          WHERE Transaction_Header_ID = @id
        `);

      res.json({ success: true, message: 'Transaction updated' });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};
