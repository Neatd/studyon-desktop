export default function clsx(...xs: (string | false | null | undefined)[]): string {
  return xs.filter(Boolean).join(' ')
}
