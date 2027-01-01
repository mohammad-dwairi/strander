/** The id of the tab with every question of a project. */
export const ALL_QUESTIONS = 'questions'

const PREFIX = 'question:'

/** The id of the tab of a question. No item has it, because theirs are UUIDs. */
export const questionTabId = (id: string) => PREFIX + id

/** The id of the question that the tab of that id shows, or nothing for a tab of anything else. */
export const questionTabAt = (id?: string) => (id?.startsWith(PREFIX) ? id.slice(PREFIX.length) : undefined)
