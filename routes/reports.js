const express = require('express');
const sql = require('mssql');
const { authenticate } = require('../authSessions');
const { friendlyDbError, statusFor } = require('../dbErrors');

const isDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const dateRange = (req, res) => {
  const { startDate, endDate } = req.query;
  if (!isDate(startDate) || !isDate(endDate)) {
    res.status(400).json({ error: 'Valid startDate and endDate query parameters are required (YYYY-MM-DD).' });
    return null;
  }
  if (startDate > endDate) {
    res.status(400).json({ error: 'startDate must be on or before endDate.' });
    return null;
  }
  return { startDate, endDate };
};

module.exports = (pool) => {
  const router = express.Router();

  router.use(authenticate(pool), (req, res, next) => {
    if (req.authUser.Role !== 'Admin') {
      return res.status(403).json({ error: 'Administrator access is required.' });
    }
    next();
  });

  router.get('/detailed', async (req, res) => {
    const range = dateRange(req, res);
    if (!range) return;

    try {
      const request = pool.request()
        .input('startDate', sql.Date, range.startDate)
        .input('endDate', sql.Date, range.endDate);
      const result = await request.query(`
        SELECT th.Transaction_Header_ID, th.Service_Invoice_Number,
               th.Invoice_Date AS Transaction_Date, th.Invoice_Date,
               th.Payment_Date, th.Payment_ID, th.Status_ID, st.Status_Name,
               COALESCE(SUM(td.Unit_Price), 0) AS Total_Amount,
               CASE WHEN st.Status_Name = 'Completed' THEN COALESCE(SUM(td.Unit_Price), 0) ELSE 0 END AS Paid_Amount,
               CONCAT(c.First_Name, ' ', c.Last_Name) AS Customer_Name,
               p.Pet_Name
        FROM dbo.TRANSACTION_HEADER th
        LEFT JOIN dbo.TRANSACTION_DETAILS td ON td.Transaction_Header_ID = th.Transaction_Header_ID
        LEFT JOIN dbo.APPOINTMENTS a ON a.Appointment_ID = th.Appointment_ID
        LEFT JOIN dbo.CUSTOMERS c ON c.Customer_ID = a.Customer_ID
        LEFT JOIN dbo.PETS p ON p.Pet_ID = a.Pet_ID
        LEFT JOIN dbo.STATUS st ON st.Status_ID = th.Status_ID
        WHERE th.Invoice_Date >= @startDate
          AND th.Invoice_Date < DATEADD(DAY, 1, @endDate)
        GROUP BY th.Transaction_Header_ID, th.Service_Invoice_Number, th.Invoice_Date,
                 th.Payment_Date, th.Payment_ID, th.Status_ID, st.Status_Name,
                 c.First_Name, c.Last_Name, p.Pet_Name
        ORDER BY th.Invoice_Date DESC, th.Transaction_Header_ID DESC
      `);

      const detailResult = await pool.request()
        .input('startDate', sql.Date, range.startDate)
        .input('endDate', sql.Date, range.endDate)
        .query(`
          SELECT td.Transaction_Header_ID, td.Transaction_Detail_ID, td.Service_ID,
                 td.Unit_Price, sv.Service_Name
          FROM dbo.TRANSACTION_DETAILS td
          JOIN dbo.TRANSACTION_HEADER th ON th.Transaction_Header_ID = td.Transaction_Header_ID
          LEFT JOIN dbo.SERVICES sv ON sv.Service_ID = td.Service_ID
          WHERE th.Invoice_Date >= @startDate
            AND th.Invoice_Date < DATEADD(DAY, 1, @endDate)
          ORDER BY td.Transaction_Detail_ID
        `);

      const detailsByTransaction = new Map();
      for (const detail of detailResult.recordset) {
        const details = detailsByTransaction.get(detail.Transaction_Header_ID) || [];
        details.push(detail);
        detailsByTransaction.set(detail.Transaction_Header_ID, details);
      }

      res.json(result.recordset.map(transaction => {
        const total = Number(transaction.Total_Amount) || 0;
        const paid = Number(transaction.Paid_Amount) || 0;
        return {
          ...transaction,
          Total_Amount: total,
          Paid_Amount: paid,
          Balance: Math.max(0, total - paid),
          Appointment: {
            Customer_Name: transaction.Customer_Name || '',
            Pet_Name: transaction.Pet_Name || ''
          },
          Details: detailsByTransaction.get(transaction.Transaction_Header_ID) || []
        };
      }));
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  router.get('/summary', async (req, res) => {
    const range = dateRange(req, res);
    if (!range) return;

    try {
      const result = await pool.request()
        .input('startDate', sql.Date, range.startDate)
        .input('endDate', sql.Date, range.endDate)
        .query(`
          SELECT CONVERT(VARCHAR(10), th.Invoice_Date, 23) AS Report_Date,
                 pm.Payment_Method, sv.Service_Name, td.Unit_Price
          FROM dbo.TRANSACTION_HEADER th
          JOIN dbo.TRANSACTION_DETAILS td ON td.Transaction_Header_ID = th.Transaction_Header_ID
          JOIN dbo.SERVICES sv ON sv.Service_ID = td.Service_ID
          JOIN dbo.PAYMENTS pm ON pm.Payment_ID = th.Payment_ID
          WHERE th.Status_ID = 8
            AND th.Invoice_Date >= @startDate
            AND th.Invoice_Date < DATEADD(DAY, 1, @endDate)
        `);

      const summary = { byDay: {}, byService: {}, byPaymentMethod: {} };
      for (const row of result.recordset) {
        const amount = Number(row.Unit_Price) || 0;
        summary.byDay[row.Report_Date] = (summary.byDay[row.Report_Date] || 0) + amount;
        summary.byService[row.Service_Name] = (summary.byService[row.Service_Name] || 0) + amount;
        summary.byPaymentMethod[row.Payment_Method] = (summary.byPaymentMethod[row.Payment_Method] || 0) + amount;
      }
      res.json(summary);
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  router.get('/statistical', async (req, res) => {
    try {
      const [serviceResult, groomerResult, metricResult] = await Promise.all([
        pool.request().query(`
          SELECT sv.Service_Name AS name,
                 COUNT(DISTINCT th.Transaction_Header_ID) AS count,
                 SUM(td.Unit_Price) AS revenue
          FROM dbo.TRANSACTION_HEADER th
          JOIN dbo.TRANSACTION_DETAILS td ON td.Transaction_Header_ID = th.Transaction_Header_ID
          JOIN dbo.SERVICES sv ON sv.Service_ID = td.Service_ID
          WHERE th.Status_ID = 8
          GROUP BY sv.Service_Name
          ORDER BY SUM(td.Unit_Price) DESC
        `),
        pool.request().query(`
          SELECT CONCAT(g.First_Name, ' ', g.Last_Name) AS name,
                 COUNT(*) AS count
          FROM dbo.APPOINTMENTS a
          JOIN dbo.GROOMERS g ON g.Groomer_ID = a.Groomer_ID
          WHERE a.Status_ID = 8
          GROUP BY g.Groomer_ID, g.First_Name, g.Last_Name
          ORDER BY COUNT(*) DESC
        `),
        pool.request().query(`
          SELECT
            (SELECT COUNT(*) FROM dbo.APPOINTMENTS) AS Total_Appointments,
            (SELECT COUNT(*) FROM dbo.APPOINTMENTS WHERE Status_ID = 7) AS Declined_Appointments,
            (SELECT COUNT(*) FROM dbo.TRANSACTION_HEADER WHERE Status_ID = 8) AS Completed_Transactions,
            (SELECT COALESCE(SUM(td.Unit_Price), 0)
             FROM dbo.TRANSACTION_HEADER th
             JOIN dbo.TRANSACTION_DETAILS td ON td.Transaction_Header_ID = th.Transaction_Header_ID
             WHERE th.Status_ID = 8) AS Total_Revenue
        `)
      ]);

      const metrics = metricResult.recordset[0];
      const totalRevenue = Number(metrics.Total_Revenue) || 0;
      const totalAppointments = Number(metrics.Total_Appointments) || 0;
      res.json({
        topServices: serviceResult.recordset.map(row => ({
          ...row,
          count: Number(row.count),
          revenue: Number(row.revenue) || 0
        })),
        topGroomers: groomerResult.recordset.map(row => ({
          ...row,
          count: Number(row.count)
        })),
        cancelRate: totalAppointments
          ? Number(((Number(metrics.Declined_Appointments) / totalAppointments) * 100).toFixed(2))
          : 0,
        avgTicket: Number(metrics.Completed_Transactions)
          ? totalRevenue / Number(metrics.Completed_Transactions)
          : 0,
        totalRevenue,
        totalAppointments
      });
    } catch (error) {
      res.status(statusFor(error)).json({ error: friendlyDbError(error) });
    }
  });

  return router;
};
