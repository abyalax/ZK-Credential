import { readdir } from 'node:fs/promises';
import * as p from '@clack/prompts';
import { type CliContext, statePath } from '../context.js';
import { DESTRUCTIVE, type Input, REQUIRED_INPUTS } from './catalog.js';

interface Choice {
  readonly value: string;
  readonly label: string;
}

const loaders: Readonly<Partial<Record<Input['kind'], (context: CliContext) => Promise<Choice[]>>>> = {
  credential: async (context) =>
    (await context.openReadSlice().listCredentials()).map(({ credential }) => ({
      value: credential.id,
      label: `${credential.fullName} · ${(credential.gpa / 100).toFixed(2)} · ${credential.id}`,
    })),
  challenge: async (context) =>
    (await context.openReadSlice().listChallenges({})).map(({ challenge, status }) => ({
      value: challenge.value,
      label: `${challenge.verifierId} · ${status} · ${challenge.value.slice(0, 16)}…`,
    })),
  proof: async (context) => {
    const directory = statePath(context, 'proofs');
    const files = await readdir(directory).catch(() => [] as string[]);
    return files
      .filter((file) => file.endsWith('.json'))
      .map((file) => ({ value: statePath(context, `proofs/${file}`), label: file }));
  },
};

/** One question; returns undefined when the user cancels. */
const ask = async (input: Input, context: CliContext): Promise<string | undefined> => {
  const required = (value: string | undefined): string | undefined =>
    value?.trim() ? undefined : `${input.message} is required`;
  const choices = input.options?.map((value) => ({ value, label: value })) ?? (await loaders[input.kind]?.(context)) ?? [];
  let answer: string | symbol;
  if (choices.length > 0) answer = await p.select({ message: input.message, options: choices, maxItems: 8 });
  else if (input.kind === 'password') answer = await p.password({ message: input.message, validate: required });
  else
    answer = await p.text({
      message: input.message,
      ...(input.placeholder ? { placeholder: input.placeholder } : {}),
      validate: required,
    });
  // Cancelling yields a symbol.
  return typeof answer === 'string' ? answer.trim() : undefined;
};

const hasFlag = (argv: readonly string[], flag: string): boolean =>
  argv.some((arg) => arg === `--${flag}` || arg.startsWith(`--${flag}=`));

export const confirm = async (message: string): Promise<boolean> => (await p.confirm({ message, initialValue: false })) === true;

/** Completes `[command, ...args]` with the missing required flags; undefined means cancelled. */
export const completeArgs = async (argv: readonly string[], context: CliContext): Promise<string[] | undefined> => {
  const [name = ''] = argv;
  const completed = [...argv];
  for (const input of REQUIRED_INPUTS[name] ?? []) {
    if (hasFlag(argv, input.flag)) continue;
    // `--flag=value` keeps values that start with `-` intact.
    const value = await ask(input, context);
    if (value === undefined) return;
    completed.push(`--${input.flag}=${value}`);
  }
  if (DESTRUCTIVE.has(name) && !(await confirm(`Run ${name}?`))) return;
  return completed;
};
