/** Everything the CLI touches in the outside world, injectable for tests. */
export type Io = {
  env: Record<string, string | undefined>;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  readStdin: () => Promise<string>;
  /** Whether a human is at the terminal (prompts and colour are allowed). */
  interactive: boolean;
  /** Asks a yes/no question; only called when `interactive`. */
  confirm: (question: string) => Promise<boolean>;
  openBrowser: (url: string) => void;
  sleep: (ms: number) => Promise<void>;
  fetch: typeof fetch;
  hostname: () => string;
  homedir: () => string;
  platform: NodeJS.Platform;
  /** Runs a program with inherited output; resolves with its exit code. */
  exec: (command: string, args: string[]) => Promise<number>;
};
