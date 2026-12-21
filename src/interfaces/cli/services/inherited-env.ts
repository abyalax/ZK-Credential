/**
 * The environment as the user's shell passed it, captured before `main.ts` loads `.env`.
 * Child processes get this one, so each of them reads the current `.env` (e.g. new contract
 * addresses after a deploy) instead of the values this process loaded at startup.
 */
export const inheritedEnv: Readonly<NodeJS.ProcessEnv> = { ...process.env };
