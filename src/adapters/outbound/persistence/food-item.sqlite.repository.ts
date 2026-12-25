import Database from 'better-sqlite3';
import { FoodItem, UpdateFoodItemInput, FoodItemFilter, DisposalOutcome, FoodItemSortInput, DEFAULT_FOOD_ITEM_SORT, expiryThreshold, startOfUtcDay } from '../../../core/domain/food-item.js';
import { Location } from '../../../core/domain/value-objects.js';
import { PaginatedResult, PaginationInput, paginate } from '../../../core/domain/pagination.js';
import { HistoryFilter, DisposalStatsRow, WasteStatsRange } from '../../../core/domain/disposal-history.js';
import { FoodItemRepositoryPort } from '../../../core/ports/outbound/food-item.repository.port.js';
import { ConflictError, PreconditionFailedError, VERSION_MISMATCH_MESSAGE, duplicateItemMessage, restoreConflictMessage } from '../../../core/domain/errors.js';
import { isUniqueViolation } from './sqlite-errors.js';
import { runMigrations, allMigrations } from './migrations/index.js';
import { openDatabase } from './sqlite-connection.js';

interface FoodItemRow {
  id: string;
  user_id: string | null;
  name: string;
  quantity: number;
  unit: string;
  location: string;
  category: string;
  best_before: string;
  added_at: string;
  updated_at: string;
  notes: string | null;
  minimum_quantity: number | null;
  disposition: string | null;
  disposed_at: string | null;
  version: number;
}

function rowToFoodItem(row: FoodItemRow): FoodItem {
  if (row.user_id == null) {
    throw new Error(`Invariant violated: food_items row '${row.id}' has no user_id`);
  }
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    quantity: row.quantity,
    unit: row.unit as FoodItem['unit'],
    location: row.location as FoodItem['location'],
    category: row.category as FoodItem['category'],
    bestBefore: new Date(row.best_before),
    addedAt: new Date(row.added_at),
    updatedAt: new Date(row.updated_at),
    notes: row.notes ?? undefined,
    minimumQuantity: row.minimum_quantity ?? undefined,
    disposition: (row.disposition as DisposalOutcome | null) ?? undefined,
    disposedAt: row.disposed_at ? new Date(row.disposed_at) : undefined,
    version: row.version,
  };
}

const escapeLike = (s: string): string => s.replace(/[\\%_]/g, (c) => `\\${c}`);

function buildWhereClause(
  userId: string,
  filter?: FoodItemFilter,
): { where: string; params: Record<string, string | number> } {
  const conditions: string[] = ['user_id = @userId', 'disposition IS NULL'];
  const params: Record<string, string | number> = { userId };

  if (filter?.location) {
    conditions.push('location = @location');
    params.location = filter.location;
  }
  if (filter?.category) {
    conditions.push('category = @category');
    params.category = filter.category;
  }
  if (filter?.name) {
    conditions.push("name LIKE @name ESCAPE '\\'");
    params.name = `%${escapeLike(filter.name)}%`;
  }

  if (filter?.lowStock === true) {
    conditions.push('(minimum_quantity IS NOT NULL AND quantity < minimum_quantity)');
  } else if (filter?.lowStock === false) {
    conditions.push('(minimum_quantity IS NULL OR quantity >= minimum_quantity)');
  }
  if (filter?.expiringBefore) {
    conditions.push('best_before <= @expiringBefore');
    params.expiringBefore = filter.expiringBefore.toISOString();
  }
  if (filter?.status) {
    const now = filter.now ?? new Date();
    params.statusToday = startOfUtcDay(now).toISOString();
    params.statusLimit = expiryThreshold(now, filter.expiringWithinDays ?? 7).toISOString();
    if (filter.status === 'expired') conditions.push('best_before < @statusToday');
    else if (filter.status === 'expiring') {
      conditions.push('best_before >= @statusToday AND best_before <= @statusLimit');
    } else conditions.push('best_before > @statusLimit');
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  return { where, params };
}

const SORT_COLUMNS: Record<FoodItemSortInput['sort'], string> = {
  bestBefore: 'best_before',
  name: 'name COLLATE NOCASE',
  addedAt: 'added_at',
  quantity: 'quantity',
};

function buildOrderBy(sort: FoodItemSortInput): string {
  const dir = sort.order === 'desc' ? 'DESC' : 'ASC';
  return `ORDER BY ${SORT_COLUMNS[sort.sort]} ${dir}, id ASC`;
}

export const FIND_EXPIRING_BEFORE_SQL = `SELECT * FROM food_items
  WHERE user_id = ? AND disposition IS NULL AND best_before <= ?
  ORDER BY best_before ASC, id ASC`;

export class SqliteFoodItemRepository implements FoodItemRepositoryPort {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    this.db = openDatabase(dbPath);
    runMigrations(this.db, allMigrations);
    // Runs after migrations commit (by design): the schema change that adds
    // `user_id` needs to already be in place for the remediation SQL in the
    // error message below to be valid to run, and for the orphaned-row check
    // itself to make sense. If this throws, the schema has still been
    // upgraded; only process startup is blocked until a human fixes the data.
    this.assertNoOrphanedUserIdRows();
  }

  /** Throws if the underlying connection is unusable (used by the readiness check). */
  ping(): void {
    this.db.prepare('SELECT 1').get();
  }

  private assertNoOrphanedUserIdRows(): void {
    const { count } = this.db
      .prepare('SELECT COUNT(*) as count FROM food_items WHERE user_id IS NULL')
      .get() as { count: number };
    if (count > 0) {
      // Every read/write/delete query in this repository is scoped with
      // `WHERE user_id = ?`, and `NULL = ?` is never true in SQL — so rows
      // left over from before authentication was introduced would otherwise
      // become permanently invisible (not 404, just silently absent from
      // every list/get) with no way to reach them through the API. Failing
      // fast here forces an explicit decision rather than a silent data loss.
      // This is re-checked on every startup (not just once as part of the
      // user_id migration), since it's a runtime data invariant rather than
      // a one-time schema change.
      throw new Error(
        `[Migration] food_items table has ${count} row(s) with no user_id, left over from ` +
          'before authentication was added. These rows would become permanently inaccessible ' +
          'through the API. Assign them to an existing user with ' +
          '`npm run assign-orphans -- --email you@example.com` (or ' +
          '`node dist/cli/assign-orphaned-items.js --email you@example.com` in prod/Docker; add --dry-run to preview), ' +
          "or manually with `UPDATE food_items SET user_id = '<uuid>' WHERE user_id IS NULL`, before starting the server.",
      );
    }
  }

  async save(item: FoodItem): Promise<FoodItem> {
    try {
    this.db
      .prepare(
        `INSERT INTO food_items (id, user_id, name, quantity, unit, location, category, best_before, added_at, updated_at, notes, minimum_quantity, version)
         VALUES (@id, @user_id, @name, @quantity, @unit, @location, @category, @best_before, @added_at, @updated_at, @notes, @minimum_quantity, @version)`,
      )
      .run({
        id: item.id,
        user_id: item.userId,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        location: item.location,
        category: item.category,
        best_before: item.bestBefore.toISOString(),
        added_at: item.addedAt.toISOString(),
        updated_at: item.updatedAt.toISOString(),
        notes: item.notes ?? null,
        minimum_quantity: item.minimumQuantity ?? null,
        version: item.version ?? 1,
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictError(duplicateItemMessage(item.name, item.location), 'DUPLICATE_ITEM');
      throw err;
    }
    return { ...item, version: item.version ?? 1 };
  }

  async findById(id: string, userId: string): Promise<FoodItem | null> {
    const row = this.db
      .prepare('SELECT * FROM food_items WHERE id = ? AND user_id = ? AND disposition IS NULL')
      .get(id, userId) as FoodItemRow | undefined;
    return row ? rowToFoodItem(row) : null;
  }

  async findAll(
    userId: string,
    filter?: FoodItemFilter,
    sort: FoodItemSortInput = DEFAULT_FOOD_ITEM_SORT,
  ): Promise<FoodItem[]> {
    const { where, params } = buildWhereClause(userId, filter);
    const rows = this.db
      .prepare(`SELECT * FROM food_items ${where} ${buildOrderBy(sort)}`)
      .all(params) as FoodItemRow[];

    return rows.map(rowToFoodItem);
  }

  async findExpiringBefore(userId: string, before: Date): Promise<FoodItem[]> {
    const rows = this.db.prepare(FIND_EXPIRING_BEFORE_SQL).all(userId, before.toISOString()) as FoodItemRow[];
    return rows.map(rowToFoodItem);
  }

  async findAllPaginated(
    userId: string,
    filter: FoodItemFilter,
    pagination: PaginationInput,
    sort: FoodItemSortInput = DEFAULT_FOOD_ITEM_SORT,
  ): Promise<PaginatedResult<FoodItem>> {
    const { where, params } = buildWhereClause(userId, filter);

    const { count } = this.db
      .prepare(`SELECT COUNT(*) as count FROM food_items ${where}`)
      .get(params) as { count: number };

    const { page, limit } = pagination;
    const offset = (page - 1) * limit;
    const rows = this.db
      .prepare(`SELECT * FROM food_items ${where} ${buildOrderBy(sort)} LIMIT @limit OFFSET @offset`)
      .all({ ...params, limit, offset }) as FoodItemRow[];

    return paginate(rows.map(rowToFoodItem), count, pagination);
  }

  async findByNameAndLocation(
    userId: string,
    name: string,
    location: Location,
    excludeId?: string,
  ): Promise<FoodItem | null> {
    const row = this.db
      .prepare(
        `SELECT * FROM food_items
         WHERE lower(name) = lower(@name) AND location = @location AND user_id = @userId AND disposition IS NULL AND id != @excludeId`,
      )
      .get({ name, location, userId, excludeId: excludeId ?? '' }) as FoodItemRow | undefined;
    return row ? rowToFoodItem(row) : null;
  }

  async update(
    id: string,
    userId: string,
    input: UpdateFoodItemInput,
    expectedVersion?: number,
  ): Promise<FoodItem | null> {
    let row: FoodItemRow | undefined;
    try {
      row = this.db
        .prepare(
          `UPDATE food_items
           SET name = COALESCE(@name, name),
               quantity = COALESCE(@quantity, quantity),
               unit = COALESCE(@unit, unit),
               location = COALESCE(@location, location),
               category = COALESCE(@category, category),
               best_before = COALESCE(@best_before, best_before),
               notes = CASE WHEN @set_notes = 1 THEN @notes ELSE notes END,
               minimum_quantity = CASE WHEN @set_min = 1 THEN @minimum_quantity ELSE minimum_quantity END,
               updated_at = @updated_at,
               version = version + 1
           WHERE id = @id AND user_id = @user_id AND disposition IS NULL
             AND (@expected_version IS NULL OR version = @expected_version)
           RETURNING *`,
        )
        .get({
          id,
          user_id: userId,
          name: input.name ?? null,
          quantity: input.quantity ?? null,
          unit: input.unit ?? null,
          location: input.location ?? null,
          category: input.category ?? null,
          best_before: input.bestBefore ? input.bestBefore.toISOString() : null,
          set_notes: input.notes !== undefined ? 1 : 0,
          notes: input.notes ?? null,
          set_min: input.minimumQuantity !== undefined ? 1 : 0,
          minimum_quantity: input.minimumQuantity ?? null,
          updated_at: new Date().toISOString(),
          expected_version: expectedVersion ?? null,
        }) as FoodItemRow | undefined;
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictError(
          input.name !== undefined && input.location !== undefined
            ? duplicateItemMessage(input.name, input.location)
            : 'An item with that name already exists in that location',
          'DUPLICATE_ITEM',
        );
      }
      throw err;
    }
    if (!row && expectedVersion !== undefined) {
      const exists = this.db
        .prepare('SELECT 1 FROM food_items WHERE id = ? AND user_id = ? AND disposition IS NULL')
        .get(id, userId);
      if (exists) throw new PreconditionFailedError(VERSION_MISMATCH_MESSAGE);
    }
    return row ? rowToFoodItem(row) : null;
  }

  async dispose(id: string, userId: string, outcome: DisposalOutcome): Promise<FoodItem | null> {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE food_items SET disposition = @outcome, disposed_at = @now, updated_at = @now,
             version = version + 1
         WHERE id = @id AND user_id = @userId AND disposition IS NULL`,
      )
      .run({ outcome, now, id, userId });
    if (result.changes === 0) return null;
    const row = this.db
      .prepare('SELECT * FROM food_items WHERE id = ? AND user_id = ?')
      .get(id, userId) as FoodItemRow;
    return rowToFoodItem(row);
  }

  async consume(id: string, userId: string, amount: number): Promise<FoodItem | null> {
    const now = new Date().toISOString();
    const row = this.db
      .prepare(
        `UPDATE food_items
         SET quantity = CASE WHEN ROUND(quantity - @amount, 6) > 0 THEN ROUND(quantity - @amount, 6) ELSE quantity END,
             disposition = CASE WHEN ROUND(quantity - @amount, 6) > 0 THEN NULL ELSE 'CONSUMED' END,
             disposed_at = CASE WHEN ROUND(quantity - @amount, 6) > 0 THEN NULL ELSE @now END,
             updated_at = @now,
             version = version + 1
         WHERE id = @id AND user_id = @userId AND disposition IS NULL
         RETURNING *`,
      )
      .get({ amount, now, id, userId }) as FoodItemRow | undefined;
    return row ? rowToFoodItem(row) : null;
  }

  async findDisposedPaginated(
    userId: string,
    filter: HistoryFilter,
    pagination: PaginationInput,
  ): Promise<PaginatedResult<FoodItem>> {
    const conditions = ['user_id = @userId', 'disposition IS NOT NULL'];
    const params: Record<string, string | number> = { userId };
    if (filter.outcome) {
      conditions.push('disposition = @outcome');
      params.outcome = filter.outcome;
    }
    if (filter.from) {
      conditions.push('disposed_at >= @from');
      params.from = filter.from.toISOString();
    }
    if (filter.to) {
      conditions.push('disposed_at <= @to');
      params.to = filter.to.toISOString();
    }
    const where = `WHERE ${conditions.join(' AND ')}`;
    const { count } = this.db
      .prepare(`SELECT COUNT(*) as count FROM food_items ${where}`)
      .get(params) as { count: number };
    const { page, limit } = pagination;
    const rows = this.db
      .prepare(
        `SELECT * FROM food_items ${where} ORDER BY disposed_at DESC, id ASC LIMIT @limit OFFSET @offset`,
      )
      .all({ ...params, limit, offset: (page - 1) * limit }) as FoodItemRow[];
    return paginate(rows.map(rowToFoodItem), count, pagination);
  }

  async findDisposedById(id: string, userId: string): Promise<FoodItem | null> {
    const row = this.db
      .prepare('SELECT * FROM food_items WHERE id = ? AND user_id = ? AND disposition IS NOT NULL')
      .get(id, userId) as FoodItemRow | undefined;
    return row ? rowToFoodItem(row) : null;
  }

  async restore(id: string, userId: string): Promise<FoodItem | null> {
    try {
      const row = this.db
        .prepare(
          `UPDATE food_items SET disposition = NULL, disposed_at = NULL, updated_at = @now,
               version = version + 1
           WHERE id = @id AND user_id = @userId AND disposition IS NOT NULL
           RETURNING *`,
        )
        .get({ id, userId, now: new Date().toISOString() }) as FoodItemRow | undefined;
      return row ? rowToFoodItem(row) : null;
    } catch (err) {
      if (isUniqueViolation(err)) {
        const existing = this.db
          .prepare('SELECT name, location FROM food_items WHERE id = ? AND user_id = ?')
          .get(id, userId) as { name: string; location: string } | undefined;
        throw new ConflictError(
          existing
            ? restoreConflictMessage(existing.name, existing.location)
            : 'Cannot restore: an active item with the same name already exists in that location',
          'DUPLICATE_ITEM',
        );
      }
      throw err;
    }
  }

  async getDisposalStats(userId: string, range: WasteStatsRange): Promise<DisposalStatsRow[]> {
    const rows = this.db
      .prepare(
        `SELECT category, substr(disposed_at, 1, 7) AS month,
                SUM(CASE WHEN disposition = 'CONSUMED' THEN 1 ELSE 0 END) AS consumed,
                SUM(CASE WHEN disposition = 'DISCARDED' THEN 1 ELSE 0 END) AS discarded
         FROM food_items
         WHERE user_id = @userId AND disposition IS NOT NULL
           AND disposed_at >= @from AND disposed_at <= @to
         GROUP BY category, month
         ORDER BY month ASC, category ASC`,
      )
      .all({ userId, from: range.from.toISOString(), to: range.to.toISOString() }) as DisposalStatsRow[];
    return rows;
  }

  async purgeDisposedBefore(cutoff: Date): Promise<number> {
    const result = this.db
      .prepare('DELETE FROM food_items WHERE disposition IS NOT NULL AND disposed_at < ?')
      .run(cutoff.toISOString());
    return result.changes;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const result = this.db
      .prepare('DELETE FROM food_items WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return result.changes > 0;
  }

  close(): void {
    this.db.close();
  }
}
