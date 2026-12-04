import { z } from "zod";

export const trackedDestinationSchema = z
  .string()
  .trim()
  .url()
  .max(2048)
  .refine((value) => /^https?:\/\//i.test(value), "Only web links can be tracked");

export function destinationUpdate(destination: string) {
  return { destination };
}
