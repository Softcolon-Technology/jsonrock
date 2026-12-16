export function serializeTreeValue(value: unknown): string {
  const serialized = JSON.stringify(value)
  if (serialized === undefined) {
    throw new Error('This value cannot be represented as JSON.')
  }
  return serialized
}

export function serializeTreeProperty(name: string, value: unknown): string {
  return JSON.stringify({ [name]: value })
}
