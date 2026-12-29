import { createContext } from 'react'

/** Writes a line to the log about a part of the page that failed. It never gets what a person wrote. */
export const FailureLogContext = createContext<(line: string) => void>(() => {})
