import { RefreshCw, WifiOff } from 'lucide-react'

interface ErrorStateProps {
  message: string
  onRetry: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <main className="error-shell" role="alert">
      <div className="error-shell__icon">
        <WifiOff size={34} />
      </div>
      <h1>Weather data is out of range right now</h1>
      <p>{message}</p>
      <button type="button" className="primary-button" onClick={onRetry}>
        <RefreshCw size={18} />
        Try again
      </button>
    </main>
  )
}
