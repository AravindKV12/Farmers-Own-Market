import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { authenticateToken, signToken } from '../middleware/auth.js';

const router = express.Router();

const PUBLIC_USER_COLUMNS =
  'id, name, username, email, role, phone, location, farm_name, bio, verified, created_at';

const DEMO_EMAIL_BY_ROLE = {
  customer: 'ananya@example.com',
  farmer: 'ramesh@greenvalley.in',
  admin: 'admin@farmersmarket.in',
};

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

router.post('/register', (req, res) => {
  const {
    name,
    username,
    email,
    password,
    confirm_password,
    role = 'customer',
    phone = '',
    location = '',
    farm_name = '',
    bio = '',
  } = req.body;

  const cleanName = String(name || '').trim();
  const cleanUsername = String(username || '').trim().toLowerCase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const phoneDigits = normalizePhoneDigits(cleanPhone);

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Full Name is required (min 2 characters).' });
  }
  if (!USERNAME_REGEX.test(cleanUsername)) {
    return res.status(400).json({
      error: 'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.',
    });
  }
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    return res.status(400).json({
      error: 'Please enter a valid mobile number (10–15 digits).',
    });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }
  if (confirm_password !== undefined && password !== confirm_password) {
    return res.status(400).json({ error: 'Password and Confirm Password do not match.' });
  }

  const normalizedRole = role === 'farmer' ? 'farmer' : 'customer';

  if (normalizedRole === 'farmer' && (!farm_name?.trim() || !location?.trim())) {
    return res.status(400).json({
      error: 'Farm name and location are required for farmer accounts.',
    });
  }

  const existingUsername = db
    .prepare('SELECT id FROM users WHERE LOWER(TRIM(username)) = ?')
    .get(cleanUsername);
  if (existingUsername) {
    return res.status(409).json({
      error: `Username "${cleanUsername}" is already taken. Please choose another.`,
    });
  }

  const existingEmail = db
    .prepare('SELECT id FROM users WHERE LOWER(TRIM(email)) = ?')
    .get(cleanEmail);
  if (existingEmail) {
    return res.status(409).json({
      error: `An account with email "${cleanEmail}" already exists.`,
    });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  // New farmers start pending verification until approved by Admin
  const verified = normalizedRole === 'farmer' ? 0 : 1;

  const info = db
    .prepare(`
      INSERT INTO users (name, username, email, password_hash, role, phone, location, farm_name, bio, verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      cleanName,
      cleanUsername,
      cleanEmail,
      passwordHash,
      normalizedRole,
      cleanPhone,
      location.trim(),
      normalizedRole === 'farmer' ? farm_name.trim() : '',
      bio.trim(),
      verified
    );

  const user = db
    .prepare(`SELECT ${PUBLIC_USER_COLUMNS} FROM users WHERE id = ?`)
    .get(info.lastInsertRowid);

  res.status(201).json({
    message: 'Account created successfully! Please log in with your username and password.',
    user,
  });
});

router.post('/login', (req, res) => {
  const rawIdentifier = req.body.username || req.body.email || req.body.identifier || '';
  const { password, rememberMe = true } = req.body;

  const identifier = String(rawIdentifier).trim().toLowerCase();
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Username (or email) and password are required.' });
  }

  const userRecord = db
    .prepare('SELECT * FROM users WHERE LOWER(TRIM(username)) = ? OR LOWER(TRIM(email)) = ?')
    .get(identifier, identifier);

  if (!userRecord || !bcrypt.compareSync(password, userRecord.password_hash)) {
    return res.status(401).json({
      error: 'Invalid username or password. Please check your credentials and try again.',
    });
  }

  const { password_hash: _ignored, ...user } = userRecord;
  const token = signToken(user, rememberMe ? '30d' : '1d');
  res.json({ token, user });
});

router.post('/forgot-password', (req, res) => {
  const { username_or_email, email, phone, new_password, confirm_password } = req.body;
  const identifier = String(username_or_email || '').trim().toLowerCase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhoneDigits = normalizePhoneDigits(phone);

  if (!identifier || !cleanEmail || !cleanPhoneDigits) {
    return res.status(400).json({
      error: 'Username, registered email address, and mobile number are required.',
    });
  }
  if (!new_password || String(new_password).length < 6) {
    return res.status(400).json({
      error: 'New password must be at least 6 characters long.',
    });
  }
  if (new_password !== confirm_password) {
    return res.status(400).json({ error: 'New password and confirm password do not match.' });
  }

  const userRecord = db
    .prepare('SELECT * FROM users WHERE LOWER(TRIM(username)) = ? OR LOWER(TRIM(email)) = ?')
    .get(identifier, identifier);

  if (
    !userRecord ||
    userRecord.email.trim().toLowerCase() !== cleanEmail ||
    normalizePhoneDigits(userRecord.phone) !== cleanPhoneDigits
  ) {
    return res.status(400).json({
      error: 'Account verification failed. Check your username, email, and mobile number.',
    });
  }

  const newHash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, userRecord.id);

  res.json({ message: 'Password reset successfully! You can now log in with your new password.' });
});

router.post('/demo-login', (req, res) => {
  const { role } = req.body;
  const targetEmail = DEMO_EMAIL_BY_ROLE[role];
  if (!targetEmail) {
    return res.status(400).json({ error: 'Invalid demo role. Choose customer, farmer, or admin.' });
  }

  const user = db
    .prepare(`SELECT ${PUBLIC_USER_COLUMNS} FROM users WHERE email = ?`)
    .get(targetEmail);

  if (!user) {
    return res.status(404).json({ error: 'Demo account not found.' });
  }

  const token = signToken(user, '7d');
  res.json({ token, user });
});

router.get('/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

export default router;
