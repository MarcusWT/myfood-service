import type { ErrorCode } from '../core/domain/error-codes.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { RegisterInput, LoginInput, User, PublicUser, toPublicUser } from '../core/domain/user.js';
import { AuthServicePort, AuthResult } from '../core/ports/inbound/auth.port.js';
import { UserRepositoryPort } from '../core/ports/outbound/user-repository.port.js';
import { ConflictError } from '../core/domain/errors.js';

export class UnauthorizedError extends Error {
  readonly code: ErrorCode;

  constructor(message: string, code: ErrorCode = 'UNAUTHORIZED') {
    super(message);
    this.code = code;
    this.name = 'UnauthorizedError';
  }
}

const JWT_ALGORITHM = 'HS256';
const JWT_ISSUER = 'myfood-service';
const JWT_AUDIENCE = 'myfood-api';

export class AuthService implements AuthServicePort {
  private readonly dummyPasswordHash: string;

  constructor(
    private readonly userRepository: UserRepositoryPort,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string,
    private readonly bcryptCost: number = 10,
  ) {
    if (!jwtSecret) {
      throw new Error(
        'AuthService requires a non-empty jwtSecret; refusing to sign/verify tokens with an empty secret.',
      );
    }
    // Hash of a random unknown value at the configured cost, so a login for an
    // unknown email costs the same as a real comparison (anti-enumeration timing).
    this.dummyPasswordHash = bcrypt.hashSync(uuidv4(), bcryptCost);
  }

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError(`A user with email '${input.email}' already exists`, 'EMAIL_TAKEN');
    }

    const passwordHash = await bcrypt.hash(input.password, this.bcryptCost);
    const user: User = {
      id: uuidv4(),
      email: input.email,
      passwordHash,
      createdAt: new Date(),
    };
    const created = await this.userRepository.create(user);
    const token = this.signToken(created.id);
    return { token, user: toPublicUser(created) };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.userRepository.findByEmail(input.email);
    const passwordHash = user?.passwordHash ?? this.dummyPasswordHash;
    const valid = await bcrypt.compare(input.password, passwordHash);

    if (!user || !valid) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const token = this.signToken(user.id);
    return { token, user: toPublicUser(user) };
  }

  async verifyToken(token: string): Promise<string> {
    try {
      const payload = jwt.verify(token, this.jwtSecret, {
        algorithms: [JWT_ALGORITHM],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
      if (typeof payload === 'string' || typeof payload.sub !== 'string' || !payload.sub) {
        throw new UnauthorizedError('Invalid or expired token', 'TOKEN_INVALID');
      }
      return payload.sub;
    } catch {
      throw new UnauthorizedError('Invalid or expired token', 'TOKEN_INVALID');
    }
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User no longer exists');
    }
    return toPublicUser(user);
  }

  private signToken(userId: string): string {
    return jwt.sign({ sub: userId }, this.jwtSecret, {
      algorithm: JWT_ALGORITHM,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: this.jwtExpiresIn,
    } as jwt.SignOptions);
  }
}
