import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db, isAdminEmail, mapUserRow, normalizeUserRole } from './db.ts';
import type { UserProfile } from '../src/types.ts';

const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export interface AuthenticatedRequest extends Request {
  authUser?: UserProfile;
}

export function signAuthToken(userId: number, role: string): string {
  return jwt.sign({ sub: userId, role }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyAuthToken(token: string): { sub: number; role: string } {
  const decoded = jwt.verify(token, JWT_SECRET) as unknown as { sub: number; role: string };
  if (!decoded || typeof decoded.sub !== 'number') {
    throw new Error('Invalid token payload');
  }
  return decoded;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const payload = verifyAuthToken(token);
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub) as
      | Record<string, unknown>
      | undefined;

    if (!userRow) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }

    const email = String(userRow.email ?? '').trim().toLowerCase();
    const expectedRole = normalizeUserRole(email);
    if (String(userRow.role) !== expectedRole) {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(expectedRole, userRow.id);
      userRow.role = expectedRole;
    }

    req.authUser = mapUserRow(userRow);
    next();
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (String(req.authUser.role) !== 'admin' || !isAdminEmail(req.authUser.email)) {
    res.status(403).json({ error: 'Admin privileges are required to access this page.' });
    return;
  }
  next();
}

export function requireRecruiter(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (String(req.authUser.role) !== 'admin' || !isAdminEmail(req.authUser.email)) {
    res.status(403).json({ error: 'Admin access is required for this endpoint.' });
    return;
  }
  next();
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}