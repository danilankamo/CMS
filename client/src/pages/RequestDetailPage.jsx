import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader.jsx';
import { CancelRequestDialog } from '../components/request/CancelRequestDialog';
import { MockModeBanner } from '../components/request/MockModeBanner';
import { ProtectedRequestPhoto } from '../components/request/ProtectedRequestPhoto';
import { RequestStatusBadge } from '../components/request/RequestStatusBadge';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { cancelMyRequest, getMyRequest, updateRequestStatus } from '../api/requestsApi';
import { getErrorMessage, getErrorStatus } from '../api/errorUtils';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/formatters';

export default function RequestDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isTechnician = user?.role === 'technician';
  const isRequester = user?.role === 'student' || user?.role === 'staff';
  const backPath = isAdmin ? '/admin' : isTechnician ? '/technician' : '/my-requests';
  const backLabel = isAdmin
    ? 'Back to all requests'
    : isTechnician
      ? 'Back to assigned jobs'
      : 'Back to my requests';
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    let active = true;
    document.title = 'Request Details | Campus Maintenance System';

    async function loadRequest() {
      try {
        const result = await getMyRequest(id);
        if (active) {
          setRequest(result);
          setError('');
          setErrorStatus(null);
        }
      } catch (loadError) {
        if (active) {
          setRequest(null);
          setError(getErrorMessage(loadError));
          setErrorStatus(getErrorStatus(loadError));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadRequest();
    return () => {
      active = false;
    };
  }, [id, reloadTick]);

  function triggerReload() {
    setLoading(true);
    setError('');
    setErrorStatus(null);
    setReloadTick((n) => n + 1);
  }

  async function handleCancel() {
    setCancelLoading(true);
    setCancelError('');
    try {
      const cancelled = await cancelMyRequest(id);
      setRequest(cancelled);
      setDialogOpen(false);
    } catch (cancelRequestError) {
      setCancelError(getErrorMessage(cancelRequestError));
    } finally {
      setCancelLoading(false);
    }
  }

  async function handleStatusUpdate(nextStatus) {
    setStatusSaving(true);
    setStatusError('');
    try {
      const updated = await updateRequestStatus(id, nextStatus, statusNote);
      setRequest(updated);
      setStatusNote('');
    } catch (saveError) {
      setStatusError(getErrorMessage(saveError));
    } finally {
      setStatusSaving(false);
    }
  }

  const mockBanner = (
    <MockModeBanner
      feature="details"
      label="Using mock request details (switch VITE_USE_MOCK_DETAILS=false once S2-03 & GET /:id/photo are ready)."
      onScenarioChange={triggerReload}
    />
  );

  if (loading) {
    return (
      <>
        <PageHeader title="Request Details" />
        {mockBanner}
        <section
          role="status"
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-muted shadow-sm"
        >
          Loading request details...
        </section>
      </>
    );
  }

  if (error || !request) {
    const isNotFound = errorStatus === 404;
    const isUnauthorized = errorStatus === 401 || errorStatus === 403;

    return (
      <section className="space-y-4">
        <PageHeader title={isNotFound ? 'Request Not Found' : 'Request Details'} />
        {mockBanner}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <FormError
            message={
              isNotFound
                ? 'We could not find that maintenance request. It may not exist or may belong to another account.'
                : error || 'Request could not be loaded.'
            }
          />
          <div className="flex flex-wrap gap-3">
            <Link to={backPath} className="btn-secondary">
              {backLabel}
            </Link>
            {!isNotFound && !isUnauthorized && (
              <Button type="button" variant="secondary" onClick={triggerReload}>
                Try again
              </Button>
            )}
            {isUnauthorized && (
              <Link to="/login" className="btn-primary">
                Go to login
              </Link>
            )}
          </div>
        </div>
      </section>
    );
  }

  const isSubmitted = request.status === 'Submitted';
  const location = request.location ?? {};
  const hasNotes = Array.isArray(request.notes) && request.notes.length > 0;
  const hasHistory = Array.isArray(request.statusHistory) && request.statusHistory.length > 0;

  return (
    <>
      <PageHeader
        title={request.requestId || 'Request Details'}
        action={
          <Link to={backPath} className="btn-secondary">
            {backLabel}
          </Link>
        }
      />

      {mockBanner}

      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <RequestStatusBadge status={request.status} />
                {request.createdAt && (
                  <span className="text-xs text-muted">
                    Submitted {formatDateTime(request.createdAt)}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-ink sm:text-xl">
                {request.title || 'Untitled request'}
              </h2>
            </div>

            {/* Action slot for requester (S2-07) or admin/worker task controls (S3-07) */}
            <div className="flex flex-wrap gap-3">
              {isRequester && isSubmitted && (
                <>
                  <Link to={`/my-requests/${id}/edit`} className="btn-secondary">
                    Edit request
                  </Link>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => {
                      setCancelError('');
                      setDialogOpen(true);
                    }}
                  >
                    Cancel request
                  </Button>
                </>
              )}
            </div>
          </div>

          <dl className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Category
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">{request.category}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Campus area
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {location.campusArea || 'Not specified'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Building / Block
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {location.building || 'Not specified'}
              </dd>
            </div>
            {(location.floor || location.room) && (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                  Floor &amp; Room
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {[
                    location.floor ? `Floor ${location.floor}` : null,
                    location.room || null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Description
              </dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                {request.description}
              </dd>
            </div>

            {request.assignedWorker?.name && (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                  Assigned maintenance worker
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {request.assignedWorker.name}
                </dd>
              </div>
            )}

            {request.updatedAt && request.updatedAt !== request.createdAt && (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                  Last updated
                </dt>
                <dd className="mt-1 text-sm text-ink">
                  {formatDateTime(request.updatedAt)}
                </dd>
              </div>
            )}
          </dl>

          {request.rejectionReason && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4"
            >
              <p className="text-sm font-semibold text-red-800">Rejection reason</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-red-700">
                {request.rejectionReason}
              </p>
            </div>
          )}

          <ProtectedRequestPhoto requestId={request.id} photo={request.photo} />
        </section>

        {isAdmin && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h2 className="text-base font-bold text-ink">Administrator actions</h2>
              <p className="mt-1 text-sm text-muted">
                Assign or reassign this request, or reject it with a reason.
              </p>
            </div>
            <Link to="/admin/assign" className="btn-primary">
              Open assignment screen
            </Link>
          </section>
        )}

        {isTechnician && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-ink">Work status</h2>
            {statusError && (
              <div className="mt-4">
                <FormError message={statusError} />
              </div>
            )}
            <label className="mt-4 block space-y-1.5 text-sm font-medium text-ink">
              Progress note
              <textarea
                value={statusNote}
                onChange={(event) => setStatusNote(event.target.value)}
                rows={3}
                maxLength={500}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                placeholder="Add a short progress update"
              />
            </label>
            <div className="mt-4 flex flex-wrap gap-3">
              {request.status === 'Assigned' && (
                <Button
                  type="button"
                  onClick={() => handleStatusUpdate('In Progress')}
                  disabled={statusSaving}
                >
                  Start work
                </Button>
              )}
              {request.status === 'In Progress' && (
                <Button
                  type="button"
                  onClick={() => handleStatusUpdate('Completed')}
                  disabled={statusSaving}
                >
                  Mark completed
                </Button>
              )}
              {['Completed', 'Cancelled', 'Rejected'].includes(request.status) && (
                <p className="text-sm text-muted">No status actions are available.</p>
              )}
            </div>
          </section>
        )}

        {hasNotes && (
          <section
            aria-labelledby="request-notes-heading"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
          >
            <h2 id="request-notes-heading" className="text-base font-bold text-ink">
              Worker progress notes
            </h2>
            <ul className="mt-4 space-y-3">
              {request.notes.map((note, index) => (
                <li
                  key={note.id || index}
                  className="rounded-lg border border-line bg-surface p-4"
                >
                  <p className="whitespace-pre-wrap text-sm text-ink">{note.text}</p>
                  <p className="mt-2 text-xs text-muted">
                    {note.author?.name ? `By ${note.author.name}` : 'Maintenance staff'}
                    {note.createdAt ? ` · ${formatDateTime(note.createdAt)}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {hasHistory && (
          <section
            aria-labelledby="request-history-heading"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
          >
            <h2 id="request-history-heading" className="text-base font-bold text-ink">
              Status history
            </h2>
            <ol className="mt-4 space-y-3">
              {request.statusHistory.map((entry, index) => (
                <li
                  key={`${entry.newStatus}-${entry.changedAt || index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <p className="font-medium text-ink">
                      {entry.oldStatus ? `${entry.oldStatus} → ${entry.newStatus}` : entry.newStatus}
                    </p>
                    {entry.changedBy?.name && (
                      <p className="text-xs text-muted">
                        Updated by {entry.changedBy.name}
                        {entry.changedBy.role ? ` (${entry.changedBy.role})` : ''}
                      </p>
                    )}
                  </div>
                  {entry.changedAt && (
                    <span className="text-xs text-muted">
                      {formatDateTime(entry.changedAt)}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <CancelRequestDialog
        open={dialogOpen}
        requestId={request.requestId}
        loading={cancelLoading}
        error={cancelError}
        onConfirm={handleCancel}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}
