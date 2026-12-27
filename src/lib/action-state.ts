import { z } from "zod";

export type ActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

export const idleState: ActionState = { status: "idle" };

export function errorState(message: string, fieldErrors?: Record<string, string[]>): ActionState {
  return { status: "error", message, fieldErrors };
}

export function successState(message: string): ActionState {
  return { status: "success", message };
}

export function validationError(error: z.ZodError): ActionState {
  const fieldErrors = z.flattenError(error).fieldErrors as Record<string, string[]>;
  return errorState("Please fix the highlighted fields.", fieldErrors);
}
