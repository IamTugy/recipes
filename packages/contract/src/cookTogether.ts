import { z } from 'zod'

// Cook together, as the API returns a room and pushes its changes. The server owns the room (plan, estimates, who does
// what); the app renders it and sends actions.

export const cookTogetherStatusSchema = z.enum(['lobby', 'cooking', 'finished'])
export type CookTogetherStatus = z.infer<typeof cookTogetherStatusSchema>

export const cookTogetherTaskStatusSchema = z.enum(['pending', 'in_progress', 'done'])
export type CookTogetherTaskStatus = z.infer<typeof cookTogetherTaskStatusSchema>

const isoTime = z.string()

export const cookTogetherParticipantSchema = z.object({
  userId: z.string(),
  name: z.string().optional(),
  imageUrl: z.string().optional(),
  joinedAt: isoTime,
})
export type CookTogetherParticipant = z.infer<typeof cookTogetherParticipantSchema>

export const cookTogetherTaskSchema = z.object({
  id: z.string(),
  stepNum: z.number(),
  instruction: z.string(),
  instructionEn: z.string().optional(),
  activeMinutes: z.number(),
  waitMinutes: z.number(),
  estimatedMinutes: z.number(),
  dependsOn: z.array(z.string()),
  assigneeId: z.string().nullable(),
  status: cookTogetherTaskStatusSchema,
  startedAt: isoTime.optional(),
  completedAt: isoTime.optional(),
  completedBy: z.string().optional(),
})
export type CookTogetherTask = z.infer<typeof cookTogetherTaskSchema>

export const cookTogetherParticipantProgressSchema = z.object({
  userId: z.string(),
  doneTasks: z.number(),
  totalTasks: z.number(),
  remainingMinutes: z.number(),
  currentTaskIds: z.array(z.string()),
})
export type CookTogetherParticipantProgress = z.infer<typeof cookTogetherParticipantProgressSchema>

export const cookTogetherProgressSchema = z.object({
  totalTasks: z.number(),
  doneTasks: z.number(),
  percent: z.number(),
  remainingMinutes: z.number(),
  etaAt: isoTime.nullable(),
  speedFactor: z.number(),
  perParticipant: z.array(cookTogetherParticipantProgressSchema),
  taskEtaAt: z.record(z.string(), isoTime),
})
export type CookTogetherProgress = z.infer<typeof cookTogetherProgressSchema>

// One room as one viewer sees it. `revision` goes up with every saved change, so a client can tell an older snapshot
// (a slow response, a late push) from a newer one and keep the newer.
export const cookTogetherRoomSchema = z.object({
  code: z.string(),
  revision: z.number().int().min(0),
  recipeId: z.string(),
  recipeTitle: z.string(),
  recipeTitleHe: z.string().optional(),
  hostId: z.string(),
  status: cookTogetherStatusSchema,
  createdAt: isoTime,
  startedAt: isoTime.optional(),
  finishedAt: isoTime.optional(),
  participants: z.array(cookTogetherParticipantSchema),
  tasks: z.array(cookTogetherTaskSchema),
  planSource: z.enum(['ai', 'fallback']).nullable(),
  progress: cookTogetherProgressSchema,
  viewerId: z.string(),
})
export type CookTogetherRoom = z.infer<typeof cookTogetherRoomSchema>

// What changed in a room: someone joined or left, the host started or re-split the plan, a step was claimed, started
// (its timer runs), finished or reopened, or the cook ended.
export const cookTogetherChangeSchema = z.enum([
  'joined',
  'left',
  'started',
  'resplit',
  'task_claimed',
  'task_started',
  'task_completed',
  'task_reopened',
  'finished',
  'cancelled',
])
export type CookTogetherChange = z.infer<typeof cookTogetherChangeSchema>

// GET /api/cook-together/:code/events is a server-sent event stream of these, one per `data:` line. The first is the
// room as it is now (`change: null`), so connecting again is also a full resync. `ended` closes the stream: the room
// was cancelled or expired, or the viewer is no longer in it.
export const cookTogetherStreamEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('room'), change: cookTogetherChangeSchema.nullable(), room: cookTogetherRoomSchema }),
  z.object({ type: z.literal('ended') }),
])
export type CookTogetherStreamEvent = z.infer<typeof cookTogetherStreamEventSchema>
