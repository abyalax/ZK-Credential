/** Captures CLI output without writing to the terminal. */
export const captureCli = () => {
  const out: string[] = [];
  const errors: string[] = [];
  return {
    out,
    errors,
    io: { stdout: (text: string) => out.push(text), stderr: (text: string) => errors.push(text) },
  };
};
