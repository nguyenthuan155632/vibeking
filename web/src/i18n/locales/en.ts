import activity from './en/activity'
import arranger from './en/arranger'
import compile from './en/compile'
import dataManagement from './en/data-management'
import onboarding from './en/onboarding'
import resources from './en/resources'
import studio from './en/studio'
import workspace from './en/workspace'

const en = {
  studio,
  onboarding,
  arranger,
  dataManagement,
  compile,
  ...workspace,
  ...resources,
  ...activity,
} as const

export default en
