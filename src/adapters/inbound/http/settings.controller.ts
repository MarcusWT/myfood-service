import { UserSettingsSchema } from '../../../core/domain/user-settings.js';
import { UserSettingsServicePort } from '../../../core/ports/inbound/user-settings.service.port.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export class SettingsController {
  constructor(private readonly service: UserSettingsServicePort) {}

  getSettings = asyncHandler(async (req, res) => {
    res.json(await this.service.getSettings(getUserId(req)));
  });

  updateSettings = asyncHandler(async (req, res) => {
    const settings = UserSettingsSchema.parse(req.body);
    res.json(await this.service.updateSettings(getUserId(req), settings));
  });
}
