"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { ArrowRightLeft, AlertCircle, CheckCircle, FileText, X, ChevronLeft, ChevronRight } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

interface Application {
  schoolName: string
  signature: any
  highSchoolCertificate: any
  myBharatPortalId: string
  myBharatPortalScreenshot: any
  elpProof: any
  otherAchievementsCertificates: any
  _id: string
  // Institution Details
  institutionName: string
  formNo: string
  enrollment: "first-year" | "second-year"
  programOfficerName: string
  unitNo: string

  // Personal Details
  nameEnglish: string
  nameHindi: string
  fatherName: string
  motherName: string
  dateOfBirth: string
  mobileNo: string
  emailId: string
  departmentName: string
  gender: "male" | "female" | "other"
  category: "general" | "obc" | "st" | "sc" | "ews"
  aadharNumber?: string
  institutionalIdCard: string
  photo?: string // URL or base64

  // Educational Details
  highSchoolRollNo: string
  classSemester: string

  // NSS enrollment details
  nssEnrollmentYear: "first-year" | "second-year"
  attendedSpecialCamp: boolean
  specialCampDetails?: {
    proof: any
    villageName: string
    date: string
    venue: string
  }
  myBharatPortalRegistered: boolean

  // Additional achievements section
  specialNSSAchievements?: string
  attendedELP: boolean
  otherAchievements?: string

  // Status
  status: "submitted" | "under-review" | "approved" | "rejected"
  submittedAt: string
  reviewedAt?: string
  reviewedBy?: {
    _id: string
    name: string
    email?: string
  }
  rejectionReason?: string
}

interface ApplicationsTableProps {
  statusFilter?: string
  unitNo?: string
  enrollment?: string
  schoolName?: string
  departmentName?: string
  nameSearch?: string
}

export default function ApplicationsTable({ statusFilter = "all", unitNo = "all", enrollment = "all", schoolName = "", departmentName = "", nameSearch = "" }: ApplicationsTableProps) {
  const { data: session } = useSession()
  const user = session?.user as any
  const isSuperAdmin = user?.role === "admin"
  
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedApp, setSelectedApp] = useState<Application | null>(null)
  const [showReviewModal, setShowReviewModal] = useState(false)
  const [showViewModal, setShowViewModal] = useState(false)
  const [showTransferModal, setShowTransferModal] = useState(false)
  const [transferringApp, setTransferringApp] = useState<Application | null>(null)
  const [newUnitNo, setNewUnitNo] = useState<string>("")
  const [unitCapacity, setUnitCapacity] = useState<any>({})
  const [loadingCapacity, setLoadingCapacity] = useState(false)
  const [isTransferring, setIsTransferring] = useState(false)
  const [viewingApp, setViewingApp] = useState<Application | null>(null)
  const [reviewAction, setReviewAction] = useState<"approve" | "reject">("approve")
  const [rejectionReason, setRejectionReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [processingId, setProcessingId] = useState<string | null>(null)
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const applicationsPerPage = 10
  const [totalPages, setTotalPages] = useState(1)
  const [totalApplications, setTotalApplications] = useState(0)

  useEffect(() => {
    setCurrentPage(1)
    fetchApplications(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, unitNo, enrollment, schoolName, departmentName, nameSearch])

  const fetchApplications = async (page = currentPage) => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      params.set('status', statusFilter)
      if (unitNo !== 'all') params.set('unitNo', unitNo)
      if (enrollment === 'first-year' || enrollment === 'second-year') params.set('enrollment', enrollment)
      if (schoolName) params.set('schoolName', schoolName)
      if (departmentName) params.set('departmentName', departmentName)
      if (nameSearch) params.set('nameSearch', nameSearch)
      params.set('page', page.toString())
      params.set('limit', applicationsPerPage.toString())

      const response = await fetch(`/api/applications?${params.toString()}`)
      const data = await response.json()
      if (data.success) {
        setApplications(data.applications || [])
        setTotalPages(data.pagination?.pages || 1)
        setTotalApplications(data.pagination?.total || data.applications?.length || 0)
      }
    } catch (error) {
      console.error("Error fetching applications:", error)
    } finally {
      setLoading(false)
    }
  }

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return
    setCurrentPage(page)
    fetchApplications(page)
  }

  const fetchUnitCapacity = async () => {
    try {
      setLoadingCapacity(true)
      const response = await fetch('/api/applications/transfer-unit')
      const data = await response.json()
      if (data.success && data.units) {
        const capacityMap: any = {}
        data.units.forEach((unit: any) => {
          capacityMap[unit.unitNo] = unit
        })
        setUnitCapacity(capacityMap)
      }
    } catch (error) {
      console.error("Error fetching unit capacity:", error)
    } finally {
      setLoadingCapacity(false)
    }
  }

  const handleTransferClick = async (app: Application) => {
    setTransferringApp(app)
    setNewUnitNo("")
    setShowTransferModal(true)
    await fetchUnitCapacity()
  }

  const handleTransfer = async () => {
    if (!transferringApp || !newUnitNo) return

    try {
      setIsTransferring(true)
      const response = await fetch('/api/applications/transfer-unit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: transferringApp._id,
          newUnitNo: newUnitNo,
        }),
      })

      const data = await response.json()
      if (data.success) {
        alert(`Successfully transferred to Unit ${newUnitNo}`)
        setShowTransferModal(false)
        setTransferringApp(null)
        setNewUnitNo("")
        fetchApplications()
        fetchUnitCapacity()
      } else {
        alert(data.message || "Transfer failed")
      }
    } catch (error) {
      console.error("Error transferring unit:", error)
      alert("Error transferring unit. Please try again.")
    } finally {
      setIsTransferring(false)
    }
  }

  const fetchApplicationDetails = async (appId: string) => {
    try {
      const response = await fetch(`/api/applications/${appId}`)
      const data = await response.json()
      if (data.success) {
        setViewingApp(data.application)
        setShowViewModal(true)
      }
    } catch (error) {
      console.error("Error fetching application details:", error)
    }
  }

  const handleReview = async () => {
    if (!selectedApp) return

    try {
      setIsSubmitting(true)
      setProcessingId(selectedApp._id)
      const response = await fetch(`/api/applications/${selectedApp._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: reviewAction === "approve" ? "approved" : "rejected",
          rejectionReason: reviewAction === "reject" ? rejectionReason : undefined,
          reviewedBy: user?.id || "admin-user-id",
        }),
      })

      const data = await response.json()
      if (data.success) {
        // Optimistically update status in current list for instant feedback
        setApplications((prev) =>
          prev.map((app) =>
            app._id === selectedApp._id
              ? {
                  ...app,
                  status: reviewAction === "approve" ? "approved" : "rejected",
                  rejectionReason: reviewAction === "reject" ? rejectionReason : undefined,
                  reviewedAt: new Date().toISOString(),
                }
              : app
          )
        )
        setShowReviewModal(false)
        setSelectedApp(null)
        setRejectionReason("")
        fetchApplications()
      } else {
        alert(data.message || "Failed to review application")
      }
    } catch (error) {
      console.error("Error reviewing application:", error)
      alert("An error occurred while reviewing the application. Please try again.")
    } finally {
      setIsSubmitting(false)
      setProcessingId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    const statusStyles = {
      submitted: "bg-blue-100 text-blue-800 border-blue-200",
      "under-review": "bg-yellow-100 text-yellow-800 border-yellow-200",
      approved: "bg-green-100 text-green-800 border-green-200",
      rejected: "bg-red-100 text-red-800 border-red-200",
    }

    return (
      <span
        className={`px-2 py-1 text-xs font-medium rounded-full border ${statusStyles[status as keyof typeof statusStyles]}`}
      >
        {status.charAt(0).toUpperCase() + status.slice(1).replace("-", " ")}
      </span>
    )
  }

  const currentApplications = applications

  if (loading) {
    return (
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                {[...Array(isSuperAdmin ? 6 : 5)].map((_, i) => (
                  <th key={i} className="px-6 py-3 text-left">
                    <Skeleton className="h-4 w-24" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-card divide-y divide-border">
              {[...Array(5)].map((_, i) => (
                <tr key={i}>
                  <td className="px-6 py-4">
                    <div className="flex items-center">
                      <Skeleton className="h-10 w-10 rounded-full mr-3" />
                      <div>
                        <Skeleton className="h-4 w-32 mb-1" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <Skeleton className="h-4 w-32 mb-1" />
                    <Skeleton className="h-3 w-24" />
                  </td>
                  <td className="px-6 py-4">
                    <Skeleton className="h-6 w-16 rounded-full" />
                  </td>
                  <td className="px-6 py-4">
                    <Skeleton className="h-6 w-20 rounded-full" />
                  </td>
                  <td className="px-6 py-4">
                    <Skeleton className="h-4 w-24" />
                  </td>
                  {isSuperAdmin && (
                    <td className="px-6 py-4">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  )}
                  <td className="px-6 py-4">
                    <Skeleton className="h-8 w-20" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Applicant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  School & Department
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Unit
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Submitted
                </th>
                {isSuperAdmin && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Reviewed By
                  </th>
                )}
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {currentApplications.map((app) => (
                  <tr key={app._id} className="hover:bg-muted/25">
                    <td className="px-6 py-4">
                      <div>
                        <div className="text-sm font-medium text-foreground">{app.nameEnglish}</div>
                        <div className="text-sm text-muted-foreground">{app.emailId}</div>
                        <div className="text-xs text-muted-foreground mt-1">{app.mobileNo}</div>
                      </div>
                    </td>
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-foreground">{app.schoolName || "—"}</div>
                      <div className="text-sm text-muted-foreground">{app.departmentName || "—"}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                      {app.unitNo}
                    </span>
                  </td>
                  <td className="px-6 py-4">{getStatusBadge(app.status)}</td>
                  <td className="px-6 py-4 text-sm text-muted-foreground">
                    {new Date(app.submittedAt).toLocaleDateString("en-IN")}
                  </td>
                  {isSuperAdmin && (
                    <td className="px-6 py-4">
                      {app.reviewedBy ? (
                        <div>
                          <div className="text-sm font-medium text-foreground">{app.reviewedBy.name}</div>
                          {app.reviewedAt && (
                            <div className="text-xs text-muted-foreground">
                              {new Date(app.reviewedAt).toLocaleDateString("en-IN")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-6 py-4">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => fetchApplicationDetails(app._id)}
                        className="text-primary hover:text-primary/80 text-sm font-medium transition-colors"
                      >
                        View
                      </button>
                      
                      {app.status === "rejected" && (
                        <button
                          onClick={async () => {
                            if (!confirm(`Are you sure you want to delete the user account for ${app.emailId}? The application record will NOT be deleted.`)) return;
                            try {
                              const res = await fetch('/api/admin/users/delete-by-email', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ email: app.emailId })
                              });
                              const d = await res.json();
                              alert(d.message);
                            } catch(e) {
                              alert('Failed to delete user account');
                            }
                          }}
                          className="text-red-600 hover:text-red-800 text-sm font-medium transition-colors"
                          title="Delete User Account but keep Application"
                        >
                          Del User
                        </button>
                      )}

                      {app.status === "submitted" && (
                        <button
                          onClick={() => {
                            if (processingId) return
                            setSelectedApp(app)
                            setShowReviewModal(true)
                          }}
                          disabled={!!processingId}
                          className={`text-sm font-medium transition-colors ${processingId ? "text-muted-foreground cursor-not-allowed" : "text-secondary hover:text-secondary/80"}`}
                        >
                          {processingId === app._id ? "Processing..." : "Review"}
                        </button>
                      )}
                      {isSuperAdmin && app.status === "approved" && (
                        <button
                          onClick={() => handleTransferClick(app)}
                          className="text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors flex items-center gap-1"
                          title="Transfer to another unit"
                        >
                          <ArrowRightLeft className="w-3 h-3" />
                          Transfer
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalApplications > 0 && (
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between px-6 py-4 border-t border-border bg-muted/50">
            <div className="text-sm text-muted-foreground">
              Showing {(currentPage - 1) * applicationsPerPage + 1}–
              {Math.min(currentPage * applicationsPerPage, totalApplications)} of {totalApplications} applications
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-border text-sm font-medium bg-background hover:bg-muted disabled:opacity-50 transition-colors shadow-2xs"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </button>
              <span className="text-sm font-medium text-muted-foreground px-2">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages || totalPages === 0}
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-border text-sm font-medium bg-background hover:bg-muted disabled:opacity-50 transition-colors shadow-2xs"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </button>
            </div>
          </div>
        )}

        {applications.length === 0 && (
          <div className="text-center py-12">
            <FileText className="mx-auto h-12 w-12 text-muted-foreground/60 stroke-[1.5]" />
            <h3 className="mt-2 text-sm font-medium text-foreground">No applications</h3>
            <p className="mt-1 text-sm text-muted-foreground">No applications found for the selected filter.</p>
          </div>
        )}
      </div>

      {/* View Details Modal */}
      {showViewModal && viewingApp && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 animate-in fade-in">
          <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto smooth-modal">
            <div className="p-5 sm:p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-foreground">Application Details</h3>
                <button
                  onClick={() => {
                    setShowViewModal(false)
                    setViewingApp(null)
                  }}
                  className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Institution Details */}
              <div>
                <h4 className="text-lg font-medium text-foreground mb-3">Institution Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Institution Name</label>
                    <p className="text-foreground">{viewingApp.institutionName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">School Name</label>
                    <p className="text-foreground">{viewingApp.schoolName || "—"}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Form Number</label>
                    <p className="text-foreground">{viewingApp.formNo}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Enrollment</label>
                    <p className="text-foreground">{viewingApp.enrollment === "first-year" ? "First Year / प्रथम वर्ष" : "Second Year / द्वितीय वर्ष"}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Programme Coordinator</label>
                    <p className="text-foreground">{viewingApp.programOfficerName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Unit Number</label>
                    <p className="text-foreground">{viewingApp.unitNo}</p>
                  </div>
                </div>
              </div>

              {/* Personal Details */}
              <div>
                <h4 className="text-lg font-medium text-foreground mb-3">Personal Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Name (English)</label>
                    <p className="text-foreground">{viewingApp.nameEnglish}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Father's Name</label>
                    <p className="text-foreground">{viewingApp.fatherName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Mother's Name</label>
                    <p className="text-foreground">{viewingApp.motherName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Date of Birth</label>
                    <p className="text-foreground">{viewingApp.dateOfBirth ? new Date(viewingApp.dateOfBirth).toLocaleDateString("en-IN") : "N/A"}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Mobile Number</label>
                    <p className="text-foreground">{viewingApp.mobileNo}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Email ID</label>
                    <p className="text-foreground">{viewingApp.emailId}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Department</label>
                    <p className="text-foreground">{viewingApp.departmentName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Gender</label>
                    <p className="text-foreground">{viewingApp.gender}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Category</label>
                    <p className="text-foreground">{viewingApp.category}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Institution I-Card No.</label>
                    <p className="text-foreground">{viewingApp.institutionalIdCard}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Aadhaar Number</label>
                    <p className="text-foreground font-mono">
                      {viewingApp.aadharNumber
                        ? viewingApp.aadharNumber.replace(/(\d{4})(?=\d)/g, "$1 ").trim()
                        : "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-8 mt-6">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Student Photo</label>
                    <div className="w-32 h-40 border border-border rounded bg-muted flex items-center justify-center overflow-hidden">
                      {viewingApp.photo ? (
                        <img src={viewingApp.photo} alt="Student Photo" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs text-muted-foreground">No Photo</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Student Signature</label>
                    <div className="w-32 h-16 border border-border rounded bg-muted flex items-center justify-center overflow-hidden">
                      {viewingApp.signature ? (
                        <img src={viewingApp.signature} alt="Student Signature" className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-xs text-muted-foreground">No Signature</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Educational Details */}
              <div>
                <h4 className="text-lg font-medium text-foreground mb-3">Educational Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">High School Roll No</label>
                    <p className="text-foreground">{viewingApp.highSchoolRollNo}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Class/Semester</label>
                    <p className="text-foreground">{viewingApp.classSemester}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">High School Certificate/Marksheet</label>
                    <div>
                      {viewingApp.highSchoolCertificate ? (
                        <a
                          href={viewingApp.highSchoolCertificate}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded hover:bg-green-200 transition"
                        >
                          View Document
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not Uploaded</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* NSS & Additional Details */}
              <div>
                <h4 className="text-lg font-medium text-foreground mb-3">NSS & Additional Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">NSS Enrollment Year</label>
                    <p className="text-foreground">{viewingApp.nssEnrollmentYear === "first-year" ? "First Year / प्रथम वर्ष" : viewingApp.nssEnrollmentYear === "second-year" ? "Second Year / द्वितीय वर्ष" : ""}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Attended 07-Day Special Camp</label>
                    <p className="text-foreground">{viewingApp.attendedSpecialCamp ? "Yes / हाँ" : "No / नहीं"}</p>
                  </div>
                  {viewingApp.attendedSpecialCamp && viewingApp.specialCampDetails && (
                    <>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Village/Urban Slum Name</label>
                        <p className="text-foreground">{viewingApp.specialCampDetails.villageName}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Camp Date</label>
                        <p className="text-foreground">{viewingApp.specialCampDetails.date ? new Date(viewingApp.specialCampDetails.date).toLocaleDateString("en-IN") : "N/A"}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Camp Venue</label>
                        <p className="text-foreground">{viewingApp.specialCampDetails.venue}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Camp Proof Certificate</label>
                        {viewingApp.specialCampDetails.proof ? (
                          <a
                            href={viewingApp.specialCampDetails.proof}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded hover:bg-green-200 transition"
                          >
                            View Certificate
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not Uploaded</span>
                        )}
                      </div>
                    </>
                  )}
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">My Bharat Portal Registration</label>
                    <p className="text-foreground">{viewingApp.myBharatPortalRegistered ? "Yes / हाँ" : "No / नहीं"}</p>
                  </div>
                  {viewingApp.myBharatPortalRegistered && (
                    <>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">My Bharat Portal ID</label>
                        <p className="text-foreground">{viewingApp.myBharatPortalId || "—"}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">My Bharat Portal Screenshot</label>
                        {viewingApp.myBharatPortalScreenshot ? (
                          <a
                            href={viewingApp.myBharatPortalScreenshot}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded hover:bg-green-200 transition"
                          >
                            View Screenshot
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not Uploaded</span>
                        )}
                      </div>
                    </>
                  )}
                  {viewingApp.specialNSSAchievements && (
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium text-muted-foreground">Special NSS Achievements</label>
                      <p className="text-foreground">{viewingApp.specialNSSAchievements}</p>
                    </div>
                  )}
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Attended ELP (Experiential Learning Programme)</label>
                    <p className="text-foreground">{viewingApp.attendedELP ? "Yes / हाँ" : "No / नहीं"}</p>
                  </div>
                  {viewingApp.elpProof && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">ELP Proof</label>
                      <a
                        href={viewingApp.elpProof}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded hover:bg-green-200 transition"
                      >
                        View ELP Proof
                      </a>
                    </div>
                  )}
                  {viewingApp.otherAchievements && (
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium text-muted-foreground">Other Achievements</label>
                      <p className="text-foreground">{viewingApp.otherAchievements}</p>
                    </div>
                  )}
                  {viewingApp.otherAchievementsCertificates && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Other Achievement Certificates</label>
                      <a
                        href={viewingApp.otherAchievementsCertificates}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded hover:bg-green-200 transition"
                      >
                        View Certificate
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Status Information */}
              <div>
                <h4 className="text-lg font-medium text-foreground mb-3">Application Status</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Current Status</label>
                    <div className="mt-1">{getStatusBadge(viewingApp.status)}</div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Submitted At</label>
                    <p className="text-foreground">{new Date(viewingApp.submittedAt).toLocaleString("en-IN")}</p>
                  </div>
                  {viewingApp.reviewedAt && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Reviewed At</label>
                      <p className="text-foreground">{new Date(viewingApp.reviewedAt).toLocaleString("en-IN")}</p>
                    </div>
                  )}
                  {viewingApp.reviewedBy && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Reviewed By</label>
                      <p className="text-foreground font-medium">{viewingApp.reviewedBy.name}</p>
                      {viewingApp.reviewedBy.email && (
                        <p className="text-sm text-muted-foreground">{viewingApp.reviewedBy.email}</p>
                      )}
                    </div>
                  )}
                  {viewingApp.rejectionReason && (
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium text-muted-foreground">Rejection Reason</label>
                      <p className="text-foreground bg-red-50 p-3 rounded-lg border border-red-200">
                        {viewingApp.rejectionReason}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {showReviewModal && selectedApp && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 animate-in fade-in">
          <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl p-5 sm:p-6 w-full max-w-md smooth-modal">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-foreground">Review Application</h3>
              <button
                onClick={() => {
                  setShowReviewModal(false)
                  setSelectedApp(null)
                  setRejectionReason("")
                }}
                className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Reviewing application from <strong>{selectedApp.nameEnglish}</strong>
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Action</label>
                <div className="flex space-x-4">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="radio"
                      name="reviewAction"
                      value="approve"
                      checked={reviewAction === "approve"}
                      onChange={(e) => setReviewAction(e.target.value as "approve" | "reject")}
                      className="mr-2"
                    />
                    <span className="text-sm font-medium text-foreground">Approve</span>
                  </label>
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="radio"
                      name="reviewAction"
                      value="reject"
                      checked={reviewAction === "reject"}
                      onChange={(e) => setReviewAction(e.target.value as "approve" | "reject")}
                      className="mr-2"
                    />
                    <span className="text-sm font-medium text-foreground">Reject</span>
                  </label>
                </div>
              </div>

              {reviewAction === "reject" && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Rejection Reason</label>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-input text-foreground text-sm"
                    rows={3}
                    placeholder="Please provide a reason for rejection..."
                    required
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowReviewModal(false)
                  setSelectedApp(null)
                  setRejectionReason("")
                }}
                disabled={isSubmitting}
                className={`px-4 py-2 text-sm font-medium text-foreground border border-border rounded-lg ${isSubmitting ? "opacity-50 cursor-not-allowed" : "hover:bg-muted"}`}
              >
                Cancel
              </button>
              <button
                onClick={handleReview}
                disabled={isSubmitting || (reviewAction === "reject" && !rejectionReason.trim())}
                className={`px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg ${isSubmitting ? "opacity-50 cursor-not-allowed" : "hover:bg-primary/90"}`}
              >
                {isSubmitting ? "Submitting..." : "Submit Review"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Unit Modal */}
      {showTransferModal && transferringApp && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 animate-in fade-in">
          <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl p-5 sm:p-6 w-full max-w-md smooth-modal">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-foreground">Transfer Unit</h3>
              <button
                onClick={() => {
                  setShowTransferModal(false)
                  setTransferringApp(null)
                  setNewUnitNo("")
                }}
                className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-2">
                  Transfer <strong>{transferringApp.nameEnglish}</strong> from <strong>Unit {transferringApp.unitNo}</strong>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Select New Unit</label>
                <select
                  value={newUnitNo}
                  onChange={(e) => setNewUnitNo(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-input text-foreground"
                  disabled={isTransferring}
                >
                  <option value="">Select Unit</option>
                  {["1", "2", "3", "4", "5", "6"]
                    .filter((unit) => unit !== transferringApp.unitNo)
                    .map((unit) => {
                      const capacity = unitCapacity[unit]
                      const isFull = capacity?.isFull
                      return (
                        <option key={unit} value={unit} disabled={isFull}>
                          Unit {unit} {isFull ? "(Full)" : capacity ? `(${capacity.count}/${capacity.maxCapacity})` : ""}
                        </option>
                      )
                    })}
                </select>
              </div>

              {newUnitNo && unitCapacity[newUnitNo] && (
                <div className={`p-3 rounded-lg border ${
                  unitCapacity[newUnitNo].isFull 
                    ? "bg-red-50 border-red-200" 
                    : "bg-blue-50 border-blue-200"
                }`}>
                  <div className="flex items-center gap-2 text-sm">
                    {unitCapacity[newUnitNo].isFull ? (
                      <>
                        <AlertCircle className="w-4 h-4 text-red-600" />
                        <span className="text-red-800">
                          Unit {newUnitNo} is full ({unitCapacity[newUnitNo].count}/{unitCapacity[newUnitNo].maxCapacity})
                        </span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 text-blue-600" />
                        <span className="text-blue-800">
                          Unit {newUnitNo} has {unitCapacity[newUnitNo].available} available slots ({unitCapacity[newUnitNo].count}/{unitCapacity[newUnitNo].maxCapacity})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {loadingCapacity && (
                <div className="text-sm text-muted-foreground">Loading unit capacity...</div>
              )}
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowTransferModal(false)
                  setTransferringApp(null)
                  setNewUnitNo("")
                }}
                disabled={isTransferring}
                className={`px-4 py-2 text-sm font-medium text-foreground border border-border rounded-md ${
                  isTransferring ? "opacity-50 cursor-not-allowed" : "hover:bg-muted"
                }`}
              >
                Cancel
              </button>
              <button
                onClick={handleTransfer}
                disabled={isTransferring || !newUnitNo || (unitCapacity[newUnitNo]?.isFull)}
                className={`px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md ${
                  isTransferring || !newUnitNo || (unitCapacity[newUnitNo]?.isFull)
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:bg-primary/90"
                }`}
              >
                {isTransferring ? "Transferring..." : "Transfer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
