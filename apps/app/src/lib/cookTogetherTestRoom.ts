import type { CookTogetherRoom } from '@recipes/contract'

// A minimal valid room for tests.
export function testRoom({ revision = 1, code = 'ABC234' }: { revision?: number; code?: string } = {}): CookTogetherRoom {
  return {
    code, revision, recipeId: 'r1', recipeTitle: 'Lasagna', hostId: 'host', status: 'cooking',
    createdAt: '2026-12-08T10:00:00.000Z', participants: [], tasks: [], planSource: 'ai', viewerId: 'guest',
    progress: {
      totalTasks: 0, doneTasks: 0, percent: 0, remainingMinutes: 0, etaAt: null, speedFactor: 1, perParticipant: [],
      taskEtaAt: {},
    },
  }
}
