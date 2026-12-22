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

export const createClaimSchema = z
  .object({
    guestName: text(60),
    dish: text(100),
    email: z.email().optional(),
    waitlist: z.boolean().optional(),
  })
  .refine((v) => !v.waitlist || v.email !== undefined, {
    message: "Add your email so we can tell you when a place opens up",
    path: ["email"],
  });

export const updateClaimSchema = z
  .object({
    guestName: text(60).optional(),
    dish: text(100).optional(),
  })
  .refine((v) => v.guestName !== undefined || v.dish !== undefined, { message: "Change your name or your dish" });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateSlotInput = z.infer<typeof createSlotSchema>;
export type CreateClaimInput = z.infer<typeof createClaimSchema>;
export type UpdateClaimInput = z.infer<typeof updateClaimSchema>;
