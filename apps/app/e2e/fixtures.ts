// Cook-together rooms as the API sends them, for the preview user (user_preview) as host.
const participants = [
  { userId: 'user_preview', name: 'Noa Cohen', joinedAt: '2026-12-08T17:00:00Z' },
  { userId: 'user_dana', name: 'Dana Levi', joinedAt: '2026-12-08T17:01:00Z' },
]

const room = {
  code: 'AS7WZF',
  recipeId: 'shakshuka',
  recipeTitle: 'Brown Butter Chocolate Chip Cookies',
  recipeTitleHe: 'עוגיות שוקולד צ׳יפס בחמאה חומה',
  hostId: 'user_preview',
  createdAt: '2026-12-08T17:00:00Z',
  participants,
  planSource: 'ai' as const,
  viewerId: 'user_preview',
}

const progress = {
  totalTasks: 3, doneTasks: 1, percent: 33, remainingMinutes: 24, etaAt: null, speedFactor: 1,
  perParticipant: [
    { userId: 'user_preview', doneTasks: 1, totalTasks: 2, remainingMinutes: 10, currentTaskIds: ['t2'] },
    { userId: 'user_dana', doneTasks: 0, totalTasks: 1, remainingMinutes: 14, currentTaskIds: [] },
  ],
  taskEtaAt: {},
}

type TaskFields = { id: string; stepNum: number; assigneeId: string; status: 'pending' | 'in_progress' | 'done' }
const task = ({ id, stepNum, assigneeId, status }: TaskFields) => ({
  id, stepNum, instruction: 'מערבבים את החמאה והסוכר עד שמתקבל קרם אחיד ובהיר', instructionEn: 'Beat the butter and sugar until pale and smooth',
  activeMinutes: 8, waitMinutes: 2, estimatedMinutes: 10, dependsOn: [], assigneeId, status,
  ...(status === 'in_progress' ? { startedAt: '2026-12-08T17:05:00Z' } : {}),
})

export const lobbyRoom = { ...room, status: 'lobby', tasks: [], progress: { ...progress, totalTasks: 0, doneTasks: 0, percent: 0 } }

export const cookingRoom = {
  ...room,
  status: 'cooking',
  startedAt: '2026-12-08T17:02:00Z',
  tasks: [task({ id: 't1', stepNum: 1, assigneeId: 'user_preview', status: 'done' }), task({ id: 't2', stepNum: 2, assigneeId: 'user_preview', status: 'in_progress' }), task({ id: 't3', stepNum: 3, assigneeId: 'user_dana', status: 'pending' })],
  progress,
}
