export async function Await<T>({ promise, children }: {
  promise: Promise<T>;
  children: (value: T) => React.ReactNode;
}) {
  return children(await promise);
}
