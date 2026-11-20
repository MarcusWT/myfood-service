import { z } from 'zod';
import { ExportServicePort } from '../../../core/ports/inbound/export.service.port.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export const ExportQuerySchema = z.object({
  format: z.enum(['csv', 'json']).default('json'),
});

export class ExportController {
  constructor(private readonly service: ExportServicePort) {}

  exportItems = asyncHandler(async (req, res) => {
    const { format } = ExportQuerySchema.parse(req.query);
    const result = await this.service.exportFoodItems(getUserId(req), format);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.type(result.contentType).send(result.body);
  });
}
