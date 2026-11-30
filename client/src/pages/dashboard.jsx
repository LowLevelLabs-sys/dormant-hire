import { useEffect, useState } from 'react'
import useAuths from '../hooks/useAuth'
import { useNavigate } from 'react-router'
import api from '../lib/axios'
import CreateApplicationForm from '../components/createApplicationForm'
import EditApplicationForm from '../components/editApplicationForm'

const STATUSES = [
    "wishlist", "applied", "screening", "assessment", "interview",
    "offering", "accepted", "rejected", "withdrawn", "ghosted"
]

const JOB_TYPES = [
    { value: "fulltime", label: "Full-time" },
    { value: "contract", label: "Contract" },
    { value: "intern", label: "Intern" }
]

const Dashboard = () => {
    const { user, logout } = useAuths()
    const navigate = useNavigate()

    const [applications, setApplications] = useState([])
    const [totalPages, setTotalPages] = useState(0)
    const [page, setPage] = useState(1)
    const [search, setSearch] = useState("")
    const [status, setStatus] = useState("")
    const [jobType, setJobType] = useState("")
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    // state when create form is submited
    // to trigger the useEffect through its dependency array: [page, search, status, jobType, refreshKey]
    // the value of refreshKey doesn't matter, it only needs to change
    const [refreshKey, setRefreshKey] = useState(0)

    const [editingApplication, setEditingApplication] = useState(null)
    const [deletingId, setDeletingId] = useState(null)
    const [deleteError, setDeleteError] = useState(null)

    useEffect(() => {
        const controller = new AbortController()

        const fetchApplications = async () => {
            setLoading(true)
            setError(null)

            try {
                const { data } = await api.get("/jobs", {
                    params: {
                        page,
                        limit: 10,
                        search: search.trim() || undefined,
                        status: status || undefined,
                        // workType: workType || undefined
                        // jobType: jobType || undefined
                    },
                    signal: controller.signal
                })

                setApplications(data.data)
                setTotalPages(data.pagination.totalPages)
                setLoading(false)
            } catch (err) {
                if (controller.signal.aborted) return

                setError(err.response?.data?.message || "Failed to fetch data")
                setLoading(false)
            }
        }

        const timer = setTimeout(fetchApplications, 300)

        return () => {
            clearTimeout(timer)
            controller.abort()
        }
    }, [page, search, status, jobType, refreshKey])

    const handleDelete = async (application) => {
        const confirmed = window.confirm(
            `Delete application for ${application.position} at ${application.company}?`
        )
        if (!confirmed) return

        setDeletingId(application._id)
        setDeleteError(null)

        try {
            await api.delete(`/jobs/${application._id}`)

            // close the edit section if the deleted item is being edited
            setEditingApplication((prev) =>
                prev?._id === application._id ? null : prev
            )

            // go back one page if this was the last item on the page
            if (applications.length === 1 && page > 1) {
                setPage((prev) => Math.max(prev - 1, 1))
            }

            setRefreshKey((prev) => prev + 1)
        } catch (err) {
            setDeleteError(err.response?.data?.message || "Failed to delete application")
        } finally {
            setDeletingId(null)
        }
    }

    const handleLogout = async () => {
        await logout()
        navigate("/authenticate", { replace: true })
    }

    return (
        <>
            <nav>
                <h1>Dashboard</h1>
                <p>Hello, {user?.name}</p>
                <button onClick={handleLogout}>Logout</button>
            </nav>

            <div>

                <div className="create-form">
                    {/* better to move this into a separate component */}
                    <CreateApplicationForm
                        onCreated={() => {
                            // set to page 1 again (in case you are in another page, like page 3)
                            setPage(1)
                            // to trigger the dependency array (in useEffect): ([page, search, status, jobType, refreshKey])
                            // the value inside the refreshKey doesn't matter
                            setRefreshKey((prev) => prev + 1)
                        }}
                    />
                </div>

                <div className="edit-form">
                    {editingApplication && (
                        <EditApplicationForm
                            key={editingApplication._id}
                            application={editingApplication}
                            onCancel={() => setEditingApplication(null)}
                            onUpdated={(updatedId) => {
                                // only close if the same item is still open
                                setEditingApplication((prev) =>
                                    prev?._id === updatedId ? null : prev
                                )
                                setPage(1)
                                setRefreshKey((prev) => prev + 1)
                            }}
                        />
                    )}
                </div>

                <div className="filter">
                    <input
                        type="search"
                        aria-label="Search applications"
                        placeholder="Search by position or company"
                        maxLength={100}
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value)
                            setPage(1)
                        }}
                    />

                    <select
                        aria-label="Filter status"
                        value={status}
                        onChange={(e) => {
                            setStatus(e.target.value)
                            setPage(1)
                        }}
                    >
                        <option value="">All statuses</option>
                        {STATUSES.map((item) => (
                            <option key={item} value={item}>{item}</option>
                        ))}
                    </select>

                    <select
                        aria-label="Filter job type"
                        value={jobType}
                        onChange={(e) => {
                            setJobType(e.target.value)
                            setPage(1)
                        }}
                    >
                        <option value="">All job types</option>
                        {JOB_TYPES.map((type) => (
                            <option key={type.value} value={type.value}>
                                {type.label}
                            </option>
                        ))}
                    </select>
                </div>

                {deleteError && <p role="alert">{deleteError}</p>}

                {/* View the Data */}
                {loading ? (
                    <p>Loading...</p>
                ) : error ? (
                    <p>{error}</p>
                ) : applications.length === 0 ? (
                    <p>No applications found</p>
                ) : (
                    <ul>
                        {applications.map((application) => (
                            <li key={application._id}>
                                {application.position} - {application.company} ({application.status})
                                {" | "}
                                {JOB_TYPES.find((type) => type.value === application.jobType)?.label || "-"}
                                {" "}
                                <button
                                    type="button"
                                    disabled={deletingId !== null}
                                    onClick={() => setEditingApplication(application)}
                                >
                                    Edit
                                </button>
                                {" "}
                                <button
                                    type="button"
                                    disabled={deletingId !== null}
                                    onClick={() => handleDelete(application)}
                                >
                                    {deletingId === application._id ? "Deleting..." : "Delete"}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {/* previous and next */}
                <button
                    disabled={loading || deletingId !== null || page <= 1}
                    onClick={() => setPage((prev) => prev - 1)}
                >
                    Previous
                </button>
                <span> Page {page} </span>
                <button
                    disabled={loading || deletingId !== null || Boolean(error) || page >= totalPages}
                    onClick={() => setPage((prev) => prev + 1)}
                >
                    Next
                </button>
            </div>
        </>
    )
}

export default Dashboard