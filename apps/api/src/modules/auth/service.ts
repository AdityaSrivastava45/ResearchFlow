import {
  LIMITS,
  type Me,
  type PasswordIn,
  type ProfileIn,
  type RegisterIn,
  type User,
} from '@researchflow/shared';
import { AppError } from '../../core/errors.js';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from '../../core/password.js';
import {
  generateSessionToken,
  hashSessionToken,
  sessionExpiry,
  totalExpiryLimit,
} from '../../core/session.js';
import type { DbClient } from '../../core/db.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  affiliation: string | null;
  isActive: boolean;
  version: number;
}

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    affiliation: row.affiliation,
  };
}

export function toMe(row: UserRow): Me {
  return { ...toUser(row), version: row.version };
}

export interface AuthService {
  register(input: RegisterIn): Promise<{ user: User; token: string }>;
  login(email: string, password: string): Promise<{ user: User; token: string }>;
  logout(sessionId: string): Promise<void>;
  resolveSession(token: string): Promise<{ user: User; sessionId: string } | null>;
  getMe(userId: string): Promise<Me>;
  updateProfile(userId: string, input: ProfileIn): Promise<Me>;
  changePassword(userId: string, sessionId: string, input: PasswordIn): Promise<void>;
  operatorResetPassword(email: string, newPassword: string): Promise<void>;
}

export function createAuthService(prisma: DbClient): AuthService {
  return {
    async register(input) {
      const existing = await prisma.user.findUnique({ where: { email: input.email } });
      if (existing) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
      }

      const passwordHash = await hashPassword(input.password);
      const { token, tokenHash } = generateSessionToken();
      const { lastSeenAt, expiresAt } = sessionExpiry();

      try {
        const user = await prisma.$transaction(async (tx) => {
          const created = await tx.user.create({
            data: {
              name: input.name,
              email: input.email,
              passwordHash,
              affiliation: null,
              updatedAt: new Date(),
            },
          });
          await tx.session.create({
            data: { userId: created.id, tokenHash, lastSeenAt, expiresAt },
          });
          return created;
        });
        return { user: toUser(user), token };
      } catch (error) {
        // Handles the race where two concurrent registrations use the same email.
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'P2002'
        ) {
          throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
        }
        throw error;
      }
    },

    async login(email, password) {
      const user = await prisma.user.findUnique({ where: { email } });
      const valid = await verifyPassword(user?.passwordHash ?? DUMMY_PASSWORD_HASH, password);
      if (!user || !user.isActive || !valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const { token, tokenHash } = generateSessionToken();
      const { lastSeenAt, expiresAt } = sessionExpiry();
      await prisma.session.create({
        data: { userId: user.id, tokenHash, lastSeenAt, expiresAt },
      });
      return { user: toUser(user), token };
    },

    async logout(sessionId) {
      await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
    },

    async resolveSession(token) {
      const tokenHash = hashSessionToken(token);
      const session = await prisma.session.findUnique({
        where: { tokenHash },
        include: { user: true },
      });
      if (!session) return null;

      const now = new Date();
      const totalLimit = totalExpiryLimit(now);
      if (session.expiresAt <= now || session.createdAt <= totalLimit || !session.user.isActive) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
        return null;
      }

      // 60-second throttle avoids an UPDATE on every read while honouring 7-day idle expiry.
      if (now.getTime() - session.lastSeenAt.getTime() > 60_000) {
        const idle = sessionExpiry(now);
        const totalDeadline = new Date(
          session.createdAt.getTime() + LIMITS.auth.sessionTotalDays * 24 * 60 * 60 * 1000,
        );
        const expiresAt = idle.expiresAt < totalDeadline ? idle.expiresAt : totalDeadline;
        await prisma.session.update({
          where: { id: session.id },
          data: { lastSeenAt: idle.lastSeenAt, expiresAt },
        });
      }

      return { user: toUser(session.user), sessionId: session.id };
    },

    async getMe(userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || !user.isActive) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in required');
      return toMe(user);
    },

    async updateProfile(userId, input) {
      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.user.updateMany({
          where: { id: userId, version: input.version, isActive: true },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.affiliation !== undefined ? { affiliation: input.affiliation } : {}),
            version: { increment: 1 },
            updatedAt: new Date(),
          },
        });
        if (result.count === 0) {
          const exists = await tx.user.findUnique({ where: { id: userId } });
          if (!exists || !exists.isActive) {
            throw new AppError(401, 'UNAUTHENTICATED', 'Sign in required');
          }
          throw new AppError(409, 'VERSION_CONFLICT', 'Record was updated elsewhere');
        }
        return tx.user.findUniqueOrThrow({ where: { id: userId } });
      });
      return toMe(updated);
    },

    async changePassword(userId, sessionId, input) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || !user.isActive) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in required');
      if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
      }

      const passwordHash = await hashPassword(input.newPassword);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: { passwordHash, version: { increment: 1 }, updatedAt: new Date() },
        }),
        prisma.session.deleteMany({
          where: { userId, id: { not: sessionId } },
        }),
      ]);
    },

    async operatorResetPassword(email, newPassword) {
      const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'No registered user with this email');
      const passwordHash = await hashPassword(newPassword);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { passwordHash, version: { increment: 1 }, updatedAt: new Date() },
        }),
        prisma.session.deleteMany({ where: { userId: user.id } }),
      ]);
    },
  };
}
