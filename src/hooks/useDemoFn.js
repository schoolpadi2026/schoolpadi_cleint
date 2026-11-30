// Adapts the former server-function call shape to local, browser-only demo operations.
export function useDemoFn(operation) {
  return (input = {}) => operation(input?.data ?? input);
}
