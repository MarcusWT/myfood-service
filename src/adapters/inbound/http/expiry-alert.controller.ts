import { z } from 'zod';
import { ExpiryAlertServicePort } from '../../../core/ports/inbound/expiry-alert.service.port.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export const AlertQuerySchema = z.object({
  withinDays: z.coerce.number().int().positive().optional(),
});

export class ExpiryAlertController {
  constructor(private readonly service: ExpiryAlertServicePort) {}

  getAlerts = asyncHandler(async (req, res) => {
    const { withinDays } = AlertQuerySchema.parse(req.query);
    const alerts = await this.service.getAlerts(getUserId(req), withinDays);
    res.json(alerts);
  });

  getWindow = asyncHandler(async (req, res) => {
    res.json({ withinDays: await this.service.getWindowDays(getUserId(req)) });
  });
}
