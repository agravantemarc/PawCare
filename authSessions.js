const crypto = require('crypto');
const sql = require('mssql');

const SESSION_TTL_SECONDS = 8 * 60 * 60;
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be configured in production.');
}

if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not configured; sessions will expire when the server restarts.');
}

const encode = (value) => Buffer.from(value).toString('base64')
  .replace(/=/g, '')
  .replace(/\+/g, '-')
  .replace(/\//g, '_');

const sign = (value) => crypto.createHmac('sha256', sessionSecret).update(value).digest();

const createSession = (userId) => {
  const payload = encode(JSON.stringify({
    userId: Number(userId),
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  }));
  return `${payload}.${encode(sign(payload))}`;
};

const readSession = (token) => {
  if (typeof token !== 'string') return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return null;

  const expected = sign(payload);
  const actual = Buffer.from(signature.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
    if (!Number.isInteger(session.userId) || session.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
};

const authenticate = (pool) => async (req, res, next) => {
  const match = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '');
  const session = match && readSession(match[1]);
  if (!session) return res.status(401).json({ error: 'Please sign in again.' });

  try {
    const result = await pool.request()
      .input('User_ID', sql.Int, session.userId)
      .query(`
        SELECT User_ID, Username, First_Name, Last_Name, Role, Status_ID
        FROM dbo.Users
        WHERE User_ID = @User_ID AND Status_ID = 1
      `);
    if (result.recordset.length === 0) {
      return res.status(401).json({ error: 'Your account is inactive. Please contact an administrator.' });
    }
    req.authUser = result.recordset[0];
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { createSession, authenticate };
