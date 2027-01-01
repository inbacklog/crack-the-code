// Private editing state. Only the complete string from code is submitted.
// Empty cells never move when another cell is filled or erased.
export class Draft {
  constructor(length, repeats) {
    this.cells = Array(length).fill('')
    this.repeats = repeats
    this.locked = new Set()
    this.clear()
  }

  get code() {
    return this.cells.join('')
  }

  get cursor() {
    return this.selected ?? this.erased ?? this.cells.indexOf('')
  }

  clear() {
    this.selected = null
    this.erased = null
    this.order = []
    this.cells.forEach((_, i) => {
      if (!this.locked.has(i)) this.cells[i] = ''
    })
  }

  touch(i) {
    this.order = this.order.filter(n => n !== i)
    this.order.push(i)
  }

  select(i) {
    this.erased = null
    const j = this.selected
    // Keep an attempted edit on a pinned cell from erasing a different cell.
    if (this.locked.has(i)) {
      this.selected = i
      return false
    }
    if (i === j) this.selected = null
    else if (j != null && !this.locked.has(j) && this.cells[i] && this.cells[j]) {
      const temp = this.cells[i]
      this.cells[i] = this.cells[j]
      this.cells[j] = temp
      this.touch(j)
      this.touch(i)
      this.selected = null
    } else this.selected = i
    return true
  }

  toggle(i) {
    if (!this.cells[i]) return
    if (this.locked.delete(i)) this.touch(i)
    else this.locked.add(i)
    this.selected = null
    this.erased = null
  }

  put(c) {
    const i = this.cursor
    if (i < 0 || this.locked.has(i)) return
    if (!this.repeats && this.cells.some((v, j) => i !== j && v === c)) return false
    this.cells[i] = c
    this.touch(i)
    this.selected = null
    this.erased = null
    return true
  }

  erase() {
    // A selected symbol takes priority. Repeated backspaces undo the last
    // filled cells even after out-of-order edits and partial clears.
    const i = this.selected ?? this.order.findLast(n => !this.locked.has(n))
    if (i == null || !this.cells[i] || this.locked.has(i)) return
    this.cells[i] = ''
    this.erased = i
    this.selected = null
    this.order = this.order.filter(n => n !== i)
  }

  fill(code) {
    this.clear()
    // A previous guess may conflict with a symbol pinned since then.
    // Keep the lock and leave the conflicting position empty.
    for (let i = 0; i < this.cells.length; i++) {
      if (this.locked.has(i) || !code[i] || (!this.repeats && this.cells.includes(code[i]))) continue
      this.cells[i] = code[i]
      this.touch(i)
    }
  }
}
