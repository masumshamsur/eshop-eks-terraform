// The two states every page needs while it has no data.
export function Loading() {
  return (
    <p className="status" role="status">
      Loading…
    </p>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="status" role="alert">
      <p>{message}</p>
      <button className="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
