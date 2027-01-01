import type { CommandError } from '@ipc/types/command-error'
import type { Project } from '@ipc/types/project'
import type { ProjectChange } from '@ipc/types/project-change'
import { createWritingsOf, type WritingOf } from '@records/saving'

interface SavedInstructions {
  /** What they are called where nothing of the project is beside them. */
  readonly title: string
  readonly text: string
}

/** The instructions for AI of a project, by its id, that are being written. */
export interface InstructionWriting extends WritingOf<string, SavedInstructions> {
  readonly workspaceId: string
}

interface Core {
  /** The project as it is now, or the failure that it is gone. */
  readonly read: (workspaceId: string, id: string) => Promise<Project>
  readonly save: (change: ProjectChange) => Promise<Project>
}

const textOf = ({ draft, saved }: InstructionWriting): SavedInstructions => ({ ...saved, text: draft.trim() })

export const areInstructionsUnsaved = ({ draft, saved }: InstructionWriting) => draft.trim() !== saved.text

const savedOf = ({ details }: Project): SavedInstructions => ({
  title: `Instructions for AI of ${details.name}`,
  text: details.instructions
})

const changed: CommandError = {
  kind: 'user',
  code: 'project.changed',
  message: 'the instructions changed meanwhile'
}

/** What is being written for AI in the projects of the window. */
export const createInstructionWritings = (core: Core) => {
  const { subscribe, all, get, open, show, type, saveAll, end, retry, drop } = createWritingsOf<
    string,
    SavedInstructions,
    InstructionWriting
  >({
    textOf,
    isUnsaved: areInstructionsUnsaved,
    held: ['project.changed', 'project.not-found'],
    read: async (id, { workspaceId }) => {
      const project = await core.read(workspaceId, id)
      return { saved: savedOf(project), revision: project.revision }
    },
    // A change goes with all the details, and the name is often changed elsewhere. Only other instructions stand against these.
    save: async (id, { workspaceId, saved }, { text }) => {
      const { revision, details, colour } = await core.read(workspaceId, id)
      if (details.instructions !== saved.text) {
        throw changed
      }
      return (await core.save({ workspaceId, id, revision, details: { ...details, instructions: text }, colour }))
        .revision
    }
  })
  return {
    subscribe,
    all,
    show,
    saveAll,
    end,
    retry,

    /** Opens those of a project to write in, or goes on with what was not saved of them. */
    open: (project: Project) => {
      const { id, workspaceId, revision } = project
      const saved = savedOf(project)
      open(id, { workspaceId, draft: saved.text, saved, revision, isSaving: false, isEnding: false })
    },

    change: (id: string, draft: string) => {
      if (get(id)) {
        type(id, { draft })
      }
    },

    /** Drops what is written for a project that was deleted. */
    drop: (deleted: string) => drop((id) => id === deleted)
  }
}

export type InstructionWritings = ReturnType<typeof createInstructionWritings>
