import { AuthServicePort } from '../../../core/ports/inbound/auth.port.js';
import { RegisterInputSchema, LoginInputSchema } from '../../../core/domain/user.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export class AuthController {
  constructor(private readonly service: AuthServicePort) {}

  register = asyncHandler(async (req, res) => {
    const input = RegisterInputSchema.parse(req.body);
    const result = await this.service.register(input);
    res.status(201).json(result);
  });

  login = asyncHandler(async (req, res) => {
    const input = LoginInputSchema.parse(req.body);
    const result = await this.service.login(input);
    res.json(result);
  });

  me = asyncHandler(async (req, res) => {
    const user = await this.service.getCurrentUser(getUserId(req));
    res.json(user);
  });
}
