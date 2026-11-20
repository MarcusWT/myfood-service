import { InMemoryUserRepository } from '../user.in-memory.repository.js';
import { SqliteUserRepository } from '../user.sqlite.repository.js';
import { runUserRepositoryContract } from './contracts/user.repository.contract.js';

runUserRepositoryContract('in-memory', () => new InMemoryUserRepository());
runUserRepositoryContract('sqlite', () => new SqliteUserRepository(':memory:'));
