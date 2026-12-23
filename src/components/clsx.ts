export default function clsx(...xs: (string | number | false | null | undefined)[]): string {
  return xs.filter((x): x is string => typeof x === 'string' && x.length > 0).join(' ')
}
