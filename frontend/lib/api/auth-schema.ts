import { z } from "zod";

export const currentUserSchema = z.object({
  displayName: z.string(),
  department: z.string(),
  seniority: z.string(),

  mustChangePassword: z.boolean().default(false),
});

export type CurrentUser = z.infer<typeof currentUserSchema>;
