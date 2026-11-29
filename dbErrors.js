// Turns raw SQL Server / ODBC errors into messages that are safe to show to users.
const ODBC_PREFIX = /\[Microsoft\]\[ODBC Driver [^\]]*\]\[SQL Server\]/g;

const friendlyDbError = (error) => {
  const raw = String((error && error.message) || error || '');
  if (/CK_CUSTOMERS_PHONE|CK_GROOMERS_PHONE/.test(raw)) {
    return 'Contact number must contain digits only and be 10 to 11 digits long.';
  }
  if (/CK_PETS_WEIGHT/.test(raw)) return 'Weight must be greater than 0 and not more than 999.99 kg.';
  if (/CK_SERVICES_PRICE/.test(raw)) return 'Price is outside the allowed range.';
  if (/CK_SERVICES_DURATION/.test(raw)) return 'Duration is outside the allowed range.';
  if (/duplicate key/i.test(raw) && /USERS/i.test(raw)) return 'That username is already taken.';
  if (/UNIQUE KEY|duplicate key/i.test(raw)) return 'A record with the same value already exists.';
  if (/conflicted with the FOREIGN KEY/i.test(raw)) return 'This record is linked to other records and cannot be changed this way.';
  return raw.replace(ODBC_PREFIX, '').trim();
};

const statusFor = (error) =>
  /CK_|UNIQUE KEY|duplicate key|FOREIGN KEY/i.test(String((error && error.message) || '')) ? 400 : 500;

module.exports = { friendlyDbError, statusFor };
