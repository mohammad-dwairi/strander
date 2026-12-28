/** How many files are named. */
export const MOST = 8

/** Why something in a codebase cannot have that name, as the core sees it too. */
export const problemOf = (name: string, what: string) => {
  if (!name) {
    return `Give the ${what} a name.`
  }
  const steps = name.split('/')
  if (steps.includes('')) {
    return 'Write a name before and after each slash.'
  }
  if (steps.some((step) => step === '.' || step === '..')) {
    return '“.” and “..” are no names.'
  }
  if (steps.some((step) => step.toLowerCase() === '.git')) {
    return 'Only Git itself creates “.git”.'
  }
  return null
}
