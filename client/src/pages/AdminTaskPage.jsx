import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { MockModeBanner } from '../components/request/MockModeBanner';
import { RequestStatusBadge } from '../components/request/RequestStatusBadge';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import {
  assignRequest,
  listAdminRequests,
  listWorkers,
  rejectRequest,
  reassignRequest,
} from '../api/requestsApi';
import { getErrorMessage } from '../api/errorUtils';

export default function AdminTaskPage() {
  const [requests, setRequests] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [workerId, setWorkerId] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Assign & Review Requests | Campus Maintenance System';
    let active = true;

    async function load() {
      try {
        const [requestResult, workerResult] = await Promise.all([
          listAdminRequests({ page: 1, limit: 20 }),
          listWorkers(),
        ]);
        if (!active) return;
        setRequests(requestResult.requests);
        setWorkers(workerResult.workers);
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  async function reload() {
    setLoading(true);
    setError('');
    try {
      const result = await listAdminRequests({ page: 1, limit: 20 });
      setRequests(result.requests);
    } catch (reloadError) {
      setError(getErrorMessage(reloadError));
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignment(reassign = false) {
    if (!selectedId || !workerId) {
      setError('Select a request and an active maintenance worker.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const selectedRequest = requests.find((item) => item.id === selectedId);
      const shouldReassign = reassign || Boolean(selectedRequest?.assignedWorker);
      const updated = shouldReassign
        ? await reassignRequest(selectedId, workerId)
        : await assignRequest(selectedId, workerId);
      setRequests((current) =>
        current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
      );
      await reload();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function handleReject() {
    if (!selectedId) {
      setError('Select a request to reject.');
      return;
    }
    if (reason.trim().length < 10) {
      setError('Rejection reason must be at least 10 characters.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await rejectRequest(selectedId, reason);
      setReason('');
      await reload();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  const selected = requests.find((item) => item.id === selectedId);

  return (
    <>
      <PageHeader title="Assign & Review Requests" />
      <MockModeBanner
        feature="adminRequests"
        label="Using mock administrator task actions (real assignment, reassignment, and rejection endpoints are used when request mock mode is disabled)."
      />

      {error && <FormError message={error} />}

      {loading ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-muted shadow-sm">
          Loading requests...
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="space-y-3" aria-label="Requests requiring review">
            {requests.map((request) => (
              <button
                type="button"
                key={request.id}
                onClick={() => setSelectedId(request.id)}
                className={`w-full rounded-xl border p-4 text-left shadow-sm transition-colors ${
                  selectedId === request.id
                    ? 'border-brand bg-brand/5'
                    : 'border-slate-200 bg-white hover:border-line'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-brand">
                    {request.requestId}
                  </span>
                  <RequestStatusBadge status={request.status} />
                </div>
                <p className="mt-2 font-semibold text-ink">{request.title}</p>
                <p className="mt-1 text-sm text-muted">
                  {request.category} · {request.building}
                </p>
              </button>
            ))}
          </section>

          <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-ink">Request action</h2>
            {selected ? (
              <div className="mt-4 space-y-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted">Selected</p>
                  <p className="mt-1 font-semibold text-ink">{selected.requestId}</p>
                </div>

                <label className="block space-y-1.5 text-sm font-medium text-ink">
                  Maintenance worker
                  <select
                    value={workerId}
                    onChange={(event) => setWorkerId(event.target.value)}
                    className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Select a worker</option>
                    {workers
                      .filter((worker) => worker.isActive)
                      .map((worker) => (
                        <option key={worker.id} value={worker.id}>
                          {worker.name}
                        </option>
                      ))}
                  </select>
                </label>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => handleAssignment(false)}
                    disabled={saving || !['Submitted', 'Assigned'].includes(selected.status)}
                  >
                    {selected.assignedWorker ? 'Reassign' : 'Assign'}
                  </Button>
                </div>

                <label className="block space-y-1.5 text-sm font-medium text-ink">
                  Rejection reason
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={4}
                    maxLength={500}
                    className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                    placeholder="Explain why this request is being rejected"
                  />
                </label>
                <Button
                  type="button"
                  variant="danger"
                  onClick={handleReject}
                  disabled={saving || !['Submitted', 'Assigned'].includes(selected.status)}
                >
                  Reject request
                </Button>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">Select a request from the list.</p>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
