import { type Typed, unsavedIn } from './lost'

/** How long a save can take until the person is asked whether to wait for it, in milliseconds. */
const LONGEST_SAVE = 3000

/** Saves what is typed, and gives the names of what is not saved after that. */
export const saveAll = async (typed: Typed) => {
  const all = [typed.writings, typed.codeFiles, typed.ticketWritings]
  all.forEach((one) => one.saveAll())
  const isSaving = () => all.some((one) => [...one.all().values()].some((each) => each.isSaving))
  await new Promise<void>((resolve) => {
    const ends = [() => clearTimeout(late)]
    const end = () => {
      ends.forEach((stop) => stop())
      resolve()
    }
    const late = setTimeout(end, LONGEST_SAVE)
    // In a moment of its own, because what is typed meanwhile is saved right after the save before it.
    const look = () => queueMicrotask(() => !isSaving() && end())
    ends.push(...all.map((one) => one.subscribe(look)))
    look()
  })
  return unsavedIn(typed)
}
