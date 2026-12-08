import { describe, expect, it } from 'vitest'
import { leafOptions } from './leaf-options'

describe('leafOptions', () => {
  it("gives a parent's children in its place, and an option without children itself", () => {
    const options = [
      { value: 'a', label: 'A' },
      {
        value: 'b',
        label: 'B',
        children: [
          { value: 'b1', label: 'B1' },
          { value: 'b2', label: 'B2' },
        ],
      },
      { value: 'c', label: 'C', children: [] },
    ]
    expect(leafOptions(options).map((option) => option.value)).toEqual(['a', 'b1', 'b2', 'c'])
  })
})
