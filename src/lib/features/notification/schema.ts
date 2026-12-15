import { z } from 'zod';

export const notificationIdSchema = z.object({
	notificationId: z.coerce.number().int().positive()
});
