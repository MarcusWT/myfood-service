import { DisposalHistoryServicePort } from '../../../core/ports/inbound/disposal-history.service.port.js';
import { HistoryFilterSchema, WasteStatsQuerySchema } from '../../../core/domain/disposal-history.js';
import { PaginationSchema } from '../../../core/domain/pagination.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export class DisposalHistoryController {
  constructor(private readonly service: DisposalHistoryServicePort) {}

  listHistory = asyncHandler(async (req, res) => {
    const filter = HistoryFilterSchema.parse(req.query);
    const pagination = PaginationSchema.parse(req.query);
    res.json(await this.service.listHistory(getUserId(req), filter, pagination));
  });

  getWasteStats = asyncHandler(async (req, res) => {
    const range = WasteStatsQuerySchema.parse(req.query);
    res.json(await this.service.getWasteStats(getUserId(req), range));
  });
}
