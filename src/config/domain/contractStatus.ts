import type { ContractStatus } from "./constants.js";

export const activeStatus = "in_progress" satisfies ContractStatus;

export const allowedTransitions: Record<
  ContractStatus,
  readonly ContractStatus[]
> = {
  new: ["in_progress", "terminated"],
  in_progress: ["terminated"],
  terminated: []
};
