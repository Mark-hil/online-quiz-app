import { jsonHandler } from '../../http.js';
import { clearSessionCookie, getSessionUser } from '../../session.js';
import { getClientIp } from '../../rateLimit.js';
import { createAuditLog } from '../../queries/audit.js';
import type { ApiRequest, ApiResponse } from '../../types.js';

export default jsonHandler(async (req: ApiRequest, res: ApiResponse) => {
  try {
    const user = await getSessionUser(req);
    if (user?.id) {
      const clientIp = getClientIp(req);
      const userAgent = (req.headers['user-agent'] as string) || null;
      await createAuditLog(
        user.id,
        'USER_LOGOUT',
        'user',
        user.id,
        { email: user.email, role: user.role },
        clientIp,
        userAgent
      );
    }
  } catch {
    // Non-fatal on logout
  }

  clearSessionCookie(res);
  return { success: true, message: 'Logged out successfully' };
});
