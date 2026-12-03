export function payload(form: HTMLFormElement, numbers: string[] = [], booleans: string[] = []) {
  const data: any = Object.fromEntries(new FormData(form))
  for (const key of numbers) {
    if (data[key] === undefined || data[key] === '') delete data[key]
    else data[key] = Number(data[key])
  }
  for (const key of booleans) data[key] = data[key] === 'on'
  for (const key of Object.keys(data)) {
    if (data[key] === '') delete data[key]
  }
  return data
}
