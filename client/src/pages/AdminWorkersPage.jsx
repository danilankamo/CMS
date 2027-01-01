import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { listWorkers } from '../api/requestsApi';
import { getErrorMessage } from '../api/errorUtils';

export default function AdminWorkersPage() {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Worker Accounts | Campus Maintenance System';
    let active = true;
    listWorkers()
      .then((result) => {
        if (active) setWorkers(result.workers);
      })
      .catch((loadError) => {
        if (active) setError(getErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleWorker(id) {
    setWorkers((current) =>
      current.map((worker) =>
        worker.id === id ? { ...worker, isActive: !worker.isActive } : worker
      )
    );
  }

  return (
    <>
      <PageHeader title="Worker Accounts" />
      {error && <FormError message={error} />}
      {loading ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-muted shadow-sm">
          Loading worker accounts...
        </section>
      ) : (
        <section className="space-y-3">
          {workers.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-muted shadow-sm">
              No maintenance-worker accounts are available from the connected API.
            </div>
          )}
          {workers.map((worker) => (
            <article
              key={worker.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <p className="font-semibold text-ink">{worker.name}</p>
                <p className="mt-1 text-sm text-muted">{worker.email}</p>
                <p className="mt-1 text-xs font-medium text-muted">
                  {worker.isActive ? 'Active' : 'Deactivated'}
                </p>
              </div>
              <Button
                type="button"
                variant={worker.isActive ? 'danger' : 'secondary'}
                onClick={() => toggleWorker(worker.id)}
              >
                {worker.isActive ? 'Deactivate' : 'Activate'}
              </Button>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
