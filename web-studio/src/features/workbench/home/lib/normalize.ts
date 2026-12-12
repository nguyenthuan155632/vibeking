import { COMMIT_LEVELS } from '#/features/workbench/home/constants/dashboard'
import {
  asArray,
  asNumber,
  asRecord,
  asString,
} from '#/features/workbench/home/lib/format'
import type { TokenPoint } from '#/features/workbench/home/types/dashboard'
import type { ConsoleContextCommitItem } from '@ov-server/api/v1/console'

export function normalizeTokenSeries(items: unknown): TokenPoint[] {
  return asArray(items).map((raw) => {
    const record = asRecord(raw)
    const vlmInput = asNumber(record.vlm_input)
    const vlmOutput = asNumber(record.vlm_output)
    const embeddingInput = asNumber(record.embedding_input)
    return {
      date: asString(record.date),
      embedding_input: embeddingInput,
      hour: typeof record.hour === 'number' ? record.hour : undefined,
      total: asNumber(record.total) || vlmInput + vlmOutput + embeddingInput,
      vlm_input: vlmInput,
      vlm_output: vlmOutput,
    }
  })
}

/** Keep the 24 hours that end with the current one. */
export function lastDayOfHours(
  points: TokenPoint[],
  today: string,
  currentHour: number,
): TokenPoint[] {
  const end = points.findIndex(
    (point) => point.date === today && point.hour === currentHour,
  )
  return end < 0
    ? points.slice(-24)
    : points.slice(Math.max(0, end - 23), end + 1)
}

export function commitLevel(count: number) {
  return COMMIT_LEVELS.find((level) => count <= level.upTo)!
}

export function normalizeCommitItems(
  items: unknown,
): Array<Required<ConsoleContextCommitItem>> {
  return asArray(items).map((raw) => {
    const record = asRecord(raw)
    const addResource = asNumber(record.add_resource)
    const addSkill = asNumber(record.add_skill)
    const sessionAddMessage = asNumber(record.session_add_message)
    const sessionCommit = asNumber(record.session_commit)
    return {
      add_resource: addResource,
      add_skill: addSkill,
      date: asString(record.date),
      hour: asNumber(record.hour),
      session_add_message: sessionAddMessage,
      session_commit: sessionCommit,
      total:
        asNumber(record.total) ||
        addResource + addSkill + sessionAddMessage + sessionCommit,
    }
  })
}
