import type pino from 'pino';
import type { ProjectRole, User } from '@researchflow/shared';
import type { MemberProjectContext } from '../modules/members/policy.js';

export interface AuthContext {
  user: User;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      id?: string;
      log: pino.Logger;
      auth?: AuthContext;
      projectRole?: ProjectRole;
      projectContext?: MemberProjectContext;
    }
  }
}

export {};
