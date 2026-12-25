/**
 * Where labels of one height go so that none covers another, each as near as possible to its place.
 * centers: the wished middles, from top to bottom. Labels that would touch form a block around the average of their places.
 */
export function spreadLabels(centers: number[], height: number, room: number): number[] {
  const blocks: { center: number; count: number }[] = [];
  const topOf = (block: { center: number; count: number }) => block.center - (block.count * height) / 2;
  const inside = (center: number, count: number) => {
    const half = (count * height) / 2;
    return Math.max(half, Math.min(room - half, center));
  };
  // The place a block would like, before the edges of the room are taken into account.
  const wished = (from: number, count: number) =>
    centers.slice(from, from + count).reduce((sum, center, i) => sum + center - (i - (count - 1) / 2) * height, 0) / count;

  centers.forEach((center, index) => {
    blocks.push({ center: inside(center, 1), count: 1 });
    let from = index;
    while (blocks.length > 1 && topOf(blocks[blocks.length - 1]) < topOf(blocks[blocks.length - 2]) + blocks[blocks.length - 2].count * height) {
      const count = blocks.pop()!.count + blocks.pop()!.count;
      from = index + 1 - count;
      blocks.push({ center: inside(wished(from, count), count), count });
    }
  });
  return blocks.flatMap((block) => Array.from({ length: block.count }, (_, i) => topOf(block) + (i + 0.5) * height));
}
