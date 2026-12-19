import { z } from 'zod';

export const TaskSchema = z.object({
  title: z.string().min(1),
  assignee: z.string().nullable(),
  deadline: z.string().nullable(),
});

export const SummaryResultSchema = z.object({
  summary: z.string().min(1),
  tasks: z.array(TaskSchema),
});

export type SummaryResult = z.infer<typeof SummaryResultSchema>;
