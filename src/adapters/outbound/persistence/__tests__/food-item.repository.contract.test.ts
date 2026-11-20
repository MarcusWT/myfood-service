import { InMemoryFoodItemRepository } from '../food-item.in-memory.repository.js';
import { SqliteFoodItemRepository } from '../food-item.sqlite.repository.js';
import { runFoodItemRepositoryContract } from './contracts/food-item.repository.contract.js';

runFoodItemRepositoryContract('in-memory', () => new InMemoryFoodItemRepository());
runFoodItemRepositoryContract('sqlite', () => new SqliteFoodItemRepository(':memory:'));
