import type { SkillScope } from '#/features/workbench/skills/components/skill-scope-tabs'
import { getVkResult, vkClient } from '#/shared/api/vk-client/index'

type ValidationIssue = { message?: string; rule?: string }

export type SkillValidation = {
  valid: boolean
  name?: string
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}

export type SkillTask = {
  task_id: string
  status:
    | 'pending'
    | 'running'
    | 'cancelling'
    | 'completed'
    | 'failed'
    | 'cancelled'
  error?: string | null
}

export async function validateNewSkill(data: string): Promise<SkillValidation> {
  return getVkResult<SkillValidation>(
    vkClient.client.post({
      url: '/api/v1/skills/validate',
      body: { data },
    }),
  )
}

export async function addNewSkill(
  data: string,
  scope: SkillScope | `vibe://${string}`,
): Promise<{ task_id?: string }> {
  return getVkResult<{ task_id?: string }>(
    vkClient.client.post({
      url: '/api/v1/skills',
      body: {
        data,
        target_uri:
          scope === 'agent'
            ? 'vibe://agent/skills'
            : scope === 'user'
              ? 'vibe://~/skills'
              : scope,
      },
    }),
  )
}

export async function fetchSkillTask(taskId: string): Promise<SkillTask> {
  return getVkResult<SkillTask>(
    vkClient.client.get({
      url: `/api/v1/tasks/${encodeURIComponent(taskId)}`,
    }),
  )
}
