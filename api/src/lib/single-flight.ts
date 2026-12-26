const loading = new Map<string, Promise<unknown>>();

/**
 * Callers that ask for the same thing while it is being loaded share that one load, so a crowd costs one query and not one
 * each. Nothing is kept afterwards: the next caller loads again. `key` names what is loaded, with all its parameters.
 */
export function shared<T>(key: string, load: () => Promise<T>): Promise<T> {
  let answer = loading.get(key) as Promise<T> | undefined;
  if (!answer) {
    answer = load().finally(() => loading.delete(key));
    loading.set(key, answer);
  }
  return answer;
}
