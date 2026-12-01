import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

/** Field-level validation message attached to a single input. */
export function FieldError({
  id,
  message,
}: {
  id: string
  message: string | undefined
}) {
  if (!message) {
    return null
  }

  return (
    <p
      id={id}
      role="alert"
      className="text-xs font-heading text-chart-2"
    >
      {message}
    </p>
  )
}

/** Surfaces a domain rejection that field-level validation did not predict. */
export function MutationAlert({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <Alert variant="destructive">
      <AlertTitle>Could not save</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
      </AlertDescription>
    </Alert>
  )
}

/**
 * Runs a domain mutation and reports its error as a message instead of
 * throwing into React's render path.
 */
export function runMutation(action: () => void): string | null {
  try {
    action()
    return null
  } catch (error) {
    return error instanceof Error ? error.message : 'Something went wrong.'
  }
}
