import { ShoppingSummaryServicePort } from '../../../core/ports/inbound/shopping-summary.service.port.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export class ShoppingSummaryController {
  constructor(private readonly service: ShoppingSummaryServicePort) {}

  getSummary = asyncHandler(async (req, res) => {
    const summary = await this.service.getSummary(getUserId(req));
    res.json(summary);
  });
}
