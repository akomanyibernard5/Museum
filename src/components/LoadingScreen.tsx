import StatusIndicator from '@cloudscape-design/components/status-indicator';

/** Shown while the 3D code downloads (usually only a moment). */
export default function LoadingScreen({ label = 'Preparing the galleries' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <div className="loading-mark">HOUSE OF MAKERS</div>
      <StatusIndicator type="loading">{label}</StatusIndicator>
    </div>
  );
}
