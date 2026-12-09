/**
 * The terminal "analysis failed" screen. A case is only published after its run
 * finishes, so a failed run has no board to show; say that plainly and offer a
 * way back instead of an empty replay.
 */
export function FailedRun({
  message,
  onRetry,
  onProjects,
  onNewProject,
}: {
  /** The server's failure message when the trace endpoint provides one. */
  message?: string | null;
  onRetry?: () => void;
  onProjects?: () => void;
  onNewProject?: () => void;
}) {
  return (
    <div className="center-state" role="alert">
      <h2>Analysis failed</h2>
      <p>
        {message ??
          "Something stopped before this analysis finished, so there is no board to show yet. We only show a board once an analysis has completed, so nothing half-finished is shown here."}
      </p>
      <div className="center-state-actions">
        {onRetry && (
          <button
            type="button"
            className="button button-secondary"
            onClick={onRetry}
          >
            Check again
          </button>
        )}
        {onNewProject && (
          <button
            type="button"
            className="button button-secondary"
            onClick={onNewProject}
          >
            New project
          </button>
        )}
        {onProjects && (
          <button
            type="button"
            className="button button-primary"
            onClick={onProjects}
          >
            Back to projects
          </button>
        )}
      </div>
    </div>
  );
}
