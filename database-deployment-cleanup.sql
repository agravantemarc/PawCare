USE PawCareDB;
GO

BEGIN TRANSACTION;

DECLARE @DemoCustomerIds TABLE (Customer_ID INT PRIMARY KEY);
INSERT INTO @DemoCustomerIds (Customer_ID)
SELECT Customer_ID
FROM dbo.CUSTOMERS
WHERE Contact_Number IN ('09171234567', '09282345678', '09353456789', '09454567890');

DECLARE @DemoAppointmentIds TABLE (Appointment_ID INT PRIMARY KEY);
INSERT INTO @DemoAppointmentIds (Appointment_ID)
SELECT Appointment_ID
FROM dbo.APPOINTMENTS
WHERE Customer_ID IN (SELECT Customer_ID FROM @DemoCustomerIds);

DELETE td
FROM dbo.TRANSACTION_DETAILS td
JOIN dbo.TRANSACTION_HEADER th ON th.Transaction_Header_ID = td.Transaction_Header_ID
WHERE th.Appointment_ID IN (SELECT Appointment_ID FROM @DemoAppointmentIds);

DELETE FROM dbo.TRANSACTION_HEADER
WHERE Appointment_ID IN (SELECT Appointment_ID FROM @DemoAppointmentIds);

DELETE FROM dbo.APPOINTMENTS
WHERE Appointment_ID IN (SELECT Appointment_ID FROM @DemoAppointmentIds);

DELETE FROM dbo.PETS
WHERE Customer_ID IN (SELECT Customer_ID FROM @DemoCustomerIds);

DELETE FROM dbo.CUSTOMERS
WHERE Customer_ID IN (SELECT Customer_ID FROM @DemoCustomerIds);

DELETE g
FROM dbo.GROOMERS g
WHERE g.Email IN (
  'ben.santos@pawcare.ph',
  'grace.delacruz@pawcare.ph',
  'marco.villa@pawcare.ph',
  'ana.garcia@pawcare.ph'
)
AND NOT EXISTS (
  SELECT 1 FROM dbo.APPOINTMENTS a WHERE a.Groomer_ID = g.Groomer_ID
);

COMMIT TRANSACTION;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.APPOINTMENTS WHERE Confirmed_By IS NOT NULL)
   AND NOT EXISTS (SELECT 1 FROM dbo.TRANSACTION_HEADER)
  DELETE FROM dbo.USERS;
ELSE
  PRINT 'Warning: user accounts were retained because surviving appointments or transactions reference them.';
GO

IF EXISTS (
  SELECT 1 FROM dbo.USERS
  WHERE LEN(Password) <> 60 OR Password NOT LIKE '$2[aby]$%'
)
  THROW 50001, 'Existing user passwords are not all bcrypt hashes. Reset those accounts through the application before enabling the database constraint.', 1;
GO

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name = 'CK_USERS_Password_Bcrypt'
    AND parent_object_id = OBJECT_ID('dbo.USERS')
)
  ALTER TABLE dbo.USERS
    ADD CONSTRAINT CK_USERS_Password_Bcrypt
    CHECK (LEN(Password) = 60 AND Password LIKE '$2[aby]$%');
GO

IF EXISTS (
  SELECT 1 FROM dbo.CUSTOMERS
  WHERE Contact_Number IN ('09171234567', '09282345678', '09353456789', '09454567890')
)
  PRINT 'Warning: known sample customer contact numbers remain.';

IF EXISTS (
  SELECT 1 FROM dbo.GROOMERS
  WHERE Email IN ('ben.santos@pawcare.ph', 'grace.delacruz@pawcare.ph', 'marco.villa@pawcare.ph', 'ana.garcia@pawcare.ph')
)
  PRINT 'Warning: known sample groomer profiles remain because surviving appointments reference them.';

IF EXISTS (SELECT 1 FROM dbo.USERS)
  PRINT 'Warning: user accounts remain; the first-admin bootstrap cannot run until referenced records are handled.';
GO
