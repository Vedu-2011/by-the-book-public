/** Run independent district tasks together while keeping each district's result independently resumable. */
export async function mapConcurrent<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error("Concurrency must be a positive integer");
  let cursor = 0;
  const count = Math.min(items.length, concurrency);
  await Promise.all(Array.from({ length: count }, async () => {
    for (;;) {
      const index = cursor++;
      if (index >= items.length) return;
      await worker(items[index], index);
    }
  }));
}
