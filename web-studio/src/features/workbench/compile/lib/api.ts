import { normalizeReadContent } from '#/shared/lib/vibe-fs'
import type { TaskRecord } from '#/features/workbench/tasks/lib/task-record'
import i18n from '#/i18n/core'
import {
  getVkResult,
  vkClient,
  VkClientError,
} from '#/shared/api/vk-client/index'
import { splitMarkdownFrontmatter } from '#/shared/lib/markdown-frontmatter'
import { parse as parseYaml } from 'yaml'

export type CompileRequest = {
  from: string[]
  to: string
  skill: string
  instruction?: string
  args?: Record<string, unknown>
}
export type UpdateSchedule =
  | { frequency: 'daily'; hour: number; minute: number }
  | { frequency: 'weekly'; weekday: number; hour: number; minute: number }
// Saved configurations are identified by their creator-scoped compile_name.
export type CompileConfig = {
  compile_name: string
  from: string[]
  to: string
  skill: string
  instruction: string | null
  args: Record<string, unknown> | null
  auto_update: boolean
  update_schedule: UpdateSchedule | null
  // Unix seconds, as stored on the task records.
  task_first_create_time: number | null
  last_run_time: number | null
  last_triggered_slot: string | null
  next_triggered_slot: string | null
}
export type CompileConfigSummary = CompileConfig & {
  owner_user_id?: string
  executor_user_id?: string | null
  updated_by?: string | null
}
export type CompileConfigCreate = Required<
  Pick<CompileRequest, 'from' | 'to' | 'skill'>
> &
  Pick<CompileRequest, 'instruction' | 'args'> & { compile_name: string }
export type CompileConfigUpdate = {
  compile_name: string
  from: string[]
  to: string
  skill: string
  instruction?: string | null
  args?: Record<string, unknown> | null
  auto_update: boolean
  update_schedule: UpdateSchedule | null
}
// Mirrors the server's CompileName pattern; the server remains authoritative.
const COMPILE_NAME =
  /^(?:[A-Za-z0-9_][A-Za-z0-9_-]{0,63}|[\p{Script=Han}A-Za-z0-9_][\p{Script=Han}A-Za-z0-9_-]{0,31})$/u
export const isCompileName = (name: string) => COMPILE_NAME.test(name)
export function fetchCompileConfigs(cursor?: string, signal?: AbortSignal) {
  return getVkResult<{
    configs: CompileConfigSummary[]
    next_cursor: string | null
  }>(
    vkClient.client.get({
      url: '/api/v1/compile/configs',
      signal,
      query: { limit: 30, ...(cursor ? { cursor } : {}) },
    }),
  )
}
export function fetchCompileConfig(compileName: string, signal?: AbortSignal) {
  return getVkResult<CompileConfig>(
    vkClient.client.get({
      url: '/api/v1/compile/config',
      signal,
      query: { compile_name: compileName },
    }),
  )
}
export function createCompileConfig(body: CompileConfigCreate) {
  return getVkResult<{ compile_name: string }>(
    vkClient.client.post({ url: '/api/v1/compile/create', body }),
  )
}
export function updateCompileConfig(body: CompileConfigUpdate) {
  return getVkResult<CompileConfig>(
    vkClient.client.post({
      url: '/api/v1/compile/config/update',
      body,
    }),
  )
}
export type CompileTask = TaskRecord & {
  task_id: string
  meta?: { request?: CompileRequest }
}
type CompileTaskPayload = Omit<CompileTask, 'meta'> & {
  meta?: {
    request?: Omit<CompileRequest, 'from'> & { from?: string[] | null }
  }
}
export type TaskPage = {
  items: CompileTask[]
  next_cursor: string | null
  has_more: boolean
}
type TaskPagePayload = Omit<TaskPage, 'items'> & { items: CompileTaskPayload[] }

const normalizeCompileTask = (task: CompileTaskPayload): CompileTask => {
  const request = task.meta?.request
  if (!request) return task as CompileTask
  return {
    ...task,
    meta: { ...task.meta, request: { ...request, from: request.from ?? [] } },
  }
}
export const active = (status?: string) =>
  ['pending', 'running', 'cancelling'].includes(status ?? '')
export const taskTitle = (task: CompileTask) =>
  task.meta?.request
    ? `${task.meta.request.skill.split('/').pop()} → ${task.meta.request.to.split('/').pop()}`
    : task.task_id
export const errorText = (error: unknown) =>
  error && typeof error === 'object' && 'message' in error
    ? String(error.message)
    : String(error)
export async function fetchCompileTasks(
  status = '',
  q = '',
  cursor?: string,
  signal?: AbortSignal,
) {
  const page = await getVkResult<TaskPagePayload>(
    vkClient.client.get({
      url: '/api/v1/tasks',
      signal,
      query: {
        task_type: 'compile',
        pagination: 'cursor',
        limit: 30,
        ...(status ? { status } : {}),
        ...(q ? { q } : {}),
        ...(cursor ? { cursor } : {}),
      },
    }),
  )
  if (!Array.isArray(page.items))
    throw new VkClientError({
      code: 'PAGINATION_UNSUPPORTED',
      message: i18n.t('compile:errors.upgrade'),
    })
  return { ...page, items: page.items.map(normalizeCompileTask) }
}
export async function fetchCompileTask(id: string, signal?: AbortSignal) {
  return normalizeCompileTask(
    await getVkResult<CompileTaskPayload>(
      vkClient.client.get({
        url: `/api/v1/tasks/${encodeURIComponent(id)}`,
        signal,
        query: { include_events: true },
      }),
    ),
  )
}
export async function createCompile(
  body: CompileRequest,
  key: string,
): Promise<CompileTask> {
  return normalizeCompileTask(
    await getVkResult<CompileTaskPayload>(
      vkClient.client.post({
        url: '/api/v1/compile',
        body,
        headers: { 'Idempotency-Key': key },
      }),
    ),
  )
}
export async function cancelCompile(id: string) {
  return normalizeCompileTask(
    await getVkResult<CompileTaskPayload>(
      vkClient.client.post({
        url: `/api/v1/tasks/${encodeURIComponent(id)}/cancel`,
      }),
    ),
  )
}
export function fetchCapabilities(signal?: AbortSignal) {
  return getVkResult<{
    configured: boolean
    can_create: boolean
    reason_code?: string
  }>(vkClient.client.get({ url: '/api/v1/compile/capabilities', signal }))
}
export async function lookupSubmission(key: string) {
  return normalizeCompileTask(
    await getVkResult<CompileTaskPayload>(
      vkClient.client.get({
        url: `/api/v1/compile/submissions/${encodeURIComponent(key)}`,
      }),
    ),
  )
}
export const BUILTIN_SKILLS_ROOT = 'vibe://system/compile/example-skills'
export type CompileSkill = {
  name: string
  uri: string
  description: string
  metadataError?: boolean
}
export async function fetchCompileSkills(
  signal?: AbortSignal,
  targetUri?: string,
): Promise<CompileSkill[]> {
  const result = await getVkResult<{
    skills: Array<{
      name: string
      uri?: string
      root_uri?: string
      description?: string
    }>
  }>(
    vkClient.client.get({
      url: '/api/v1/skills',
      signal,
      ...(targetUri ? { query: { target_uri: targetUri } } : {}),
    }),
  )
  const skills = result.skills.flatMap((s) => {
    const uri = s.uri || s.root_uri
    return uri ? [{ name: s.name, uri, description: s.description || '' }] : []
  })
  if (targetUri !== BUILTIN_SKILLS_ROOT) return skills
  signal?.throwIfAborted()
  // System assets are file-only: their descriptions do not have abstract sidecars.
  // Read the definition supplied by this server, including skills unknown to Studio.
  return Promise.all(
    skills.map(async (skill): Promise<CompileSkill> => {
      if (skill.description) return skill
      try {
        const content = await getVkResult<unknown>(
          vkClient.client.get({
            url: '/api/v1/content/read',
            signal,
            query: {
              uri: `${skill.uri.replace(/\/$/, '')}/SKILL.md`,
              limit: 100,
            },
          }),
        )
        const frontmatter = splitMarkdownFrontmatter(
          normalizeReadContent(content),
        )
        const meta = frontmatter
          ? parseYaml(
              frontmatter.rawFrontmatter.split('\n').slice(1, -1).join('\n'),
            )
          : null
        if (
          !meta ||
          typeof meta.description !== 'string' ||
          !meta.description.trim()
        )
          return { ...skill, metadataError: true }
        return {
          ...skill,
          name:
            typeof meta.name === 'string' && meta.name.trim()
              ? meta.name
              : skill.name,
          description: meta.description,
        }
      } catch (error) {
        if (signal?.aborted) throw error
        return { ...skill, metadataError: true }
      }
    }),
  )
}
