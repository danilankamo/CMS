import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'

/*
 * My Requests screen (SRS Figure 3.10).
 */
export default function MyRequests() {
  return (
    <>
      <PageHeader
        title="My Requests"
        action={
          <Link to="/new-request" className="btn-primary">
            + New request
          </Link>
        }
      />
      <section className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
        You can see your requests here.
      </section>
    </>
  )
}
