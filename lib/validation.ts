import { z } from "zod";

export const CATEGORIES = ["main", "side", "dessert", "drink", "other"] as const;

const text = (max: number) => z.string().trim().min(1).max(max);

export const createEventSchema = z.object({
  title: text(120),
  startsAt: z.iso.datetime({ offset: true }).or(z.iso.date()),
  location: text(200).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateEventSchema = createEventSchema.partial();

export const createSlotSchema = z.object({
  category: z.enum(CATEGORIES),
  label: text(80),
  capacity: z.number().int().min(1).max(50),
});

const claimFields = z.object({
  guestName: text(60),
  dish: text(100),
  email: z.email().optional(),
});

export const createClaimSchema = claimFields
  .extend({ waitlist: z.boolean().optional() })
  .refine((input) => input.waitlist !== true || input.email !== undefined, {
    path: ["email"],
    message: "Email is required to join the waitlist",
  });

export const updateClaimSchema = claimFields
  .pick({ guestName: true, dish: true })
  .partial()
  .refine((input) => input.guestName !== undefined || input.dish !== undefined, { message: "Nothing to change" });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateSlotInput = z.infer<typeof createSlotSchema>;
export type CreateClaimInput = z.infer<typeof createClaimSchema>;
export type UpdateClaimInput = z.infer<typeof updateClaimSchema>;
