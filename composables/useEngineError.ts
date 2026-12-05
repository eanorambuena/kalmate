import { localizedError } from '../utils/pipeline/errors.ts'

/** Translates `{ error, errorCode, errorParams }` from the runner or an API into the current language. */
export function useEngineError() {
  const { t, te } = useI18n()
  return (src: Parameters<typeof localizedError>[0]) => localizedError(src, t, te)
}
