export default class SpatialHash {
  constructor(spacing, capacity) {
    this.spacing = spacing;
    this.tableSize = capacity * 2;
    this.cellStart = new Int32Array(this.tableSize + 1);
    this.cellEntries = new Int32Array(capacity);
    this.found = new Int32Array(capacity);
    this.foundCount = 0;
  }

  cell(value) {
    return Math.floor(value / this.spacing);
  }

  key(x, y, z) {
    const h = (x * 92837111) ^ (y * 689287499) ^ (z * 283923481);
    return Math.abs(h) % this.tableSize;
  }

  build(pos, ids, count) {
    const { cellStart, cellEntries, tableSize } = this;
    cellStart.fill(0);

    for (let k = 0; k < count; k++) {
      const i = ids[k] * 3;
      cellStart[this.key(this.cell(pos[i]), this.cell(pos[i + 1]), this.cell(pos[i + 2]))]++;
    }

    let start = 0;

    for (let h = 0; h < tableSize; h++) {
      start += cellStart[h];
      cellStart[h] = start;
    }

    cellStart[tableSize] = start;

    for (let k = 0; k < count; k++) {
      const i = ids[k] * 3;
      const h = this.key(this.cell(pos[i]), this.cell(pos[i + 1]), this.cell(pos[i + 2]));
      cellStart[h]--;
      cellEntries[cellStart[h]] = ids[k];
    }
  }

  query(pos, index, distance) {
    const i = index * 3;
    const x0 = this.cell(pos[i] - distance);
    const y0 = this.cell(pos[i + 1] - distance);
    const z0 = this.cell(pos[i + 2] - distance);
    const x1 = this.cell(pos[i] + distance);
    const y1 = this.cell(pos[i + 1] + distance);
    const z1 = this.cell(pos[i + 2] + distance);

    this.foundCount = 0;

    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          const h = this.key(x, y, z);

          for (let k = this.cellStart[h]; k < this.cellStart[h + 1]; k++) {
            if (this.foundCount >= this.found.length) return;
            this.found[this.foundCount++] = this.cellEntries[k];
          }
        }
      }
    }
  }
}
