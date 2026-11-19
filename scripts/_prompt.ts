/**
 * Terminal prompts for setup scripts.
 *
 *  - Interactive terminals: reads keystrokes in raw mode. Hidden prompts echo
 *    one `*` per character, so it is visible that typing registers. Backspace
 *    works; Ctrl+C aborts. Only Enter (carriage return) submits — a stray line
 *    feed (Windows sends CR+LF in some terminals) can never submit an empty
 *    answer to the next question.
 *  - Piped input (CI, tests): reads one line per question from stdin.
 */
import readline from "node:readline";

let lineReader: AsyncIterator<string> | null = null;

async function nextPipedLine(): Promise<string> {
  lineReader ??= readline.createInterface({ input: process.stdin, crlfDelay: Infinity })[Symbol.asyncIterator]();
  const { value, done } = await lineReader.next();
  if (done) throw new Error("Input ended before all questions were answered.");
  return value;
}

export async function prompt(question: string, opts: { hidden?: boolean } = {}): Promise<string> {
  const stdin = process.stdin;
  process.stdout.write(question);

  if (!stdin.isTTY) return (await nextPipedLine()).trim();

  readline.emitKeypressEvents(stdin);
  return new Promise((resolve) => {
    let value = "";
    const cleanup = () => {
      stdin.off("keypress", onKey);
      stdin.setRawMode(false);
      stdin.pause();
    };
    const onKey = (str: string | undefined, key: readline.Key | undefined) => {
      if (key?.ctrl && key.name === "c") {
        cleanup();
        process.stdout.write("\n");
        process.exit(130);
      }
      // Carriage return always submits; a bare line feed only if something was typed.
      if (key?.name === "return" || (key?.name === "enter" && value.length > 0)) {
        cleanup();
        process.stdout.write("\n");
        resolve(value.trim());
        return;
      }
      if (key?.name === "enter") return;
      if (key?.name === "backspace") {
        if (value.length) {
          value = value.slice(0, -1);
          process.stdout.write("\b \b");
        }
        return;
      }
      if (str && !key?.ctrl && !key?.meta && !/[\x00-\x1f\x7f]/.test(str)) {
        value += str;
        process.stdout.write(opts.hidden ? "*".repeat([...str].length) : str);
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("keypress", onKey);
  });
}
