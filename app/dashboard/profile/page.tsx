"use client"

import { useEffect, useState } from "react"
import { useSession, signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Loader2, User, CheckCircle, AlertCircle, Save, Upload, Camera, FileText, Link2, Award, X, Lock, Unlock, LogOut } from "lucide-react"
import AadhaarInput from "@/components/nss/AadhaarInput"

interface ProfileData {
  photo?: string
  signature?: string
  institutionalIdCard?: string
  category?: string
  highSchoolCertificate?: string
  myBharatPortalRegistered?: boolean
  myBharatPortalId?: string
  myBharatPortalScreenshot?: string
  socialFacebook?: string
  socialInstagram?: string
  socialTwitter?: string
  socialLinkedin?: string
  [key: string]: any
}

interface CompletionData {
  percent: number
  missing: string[]
  application: ProfileData
}

export default function ProfileCompletionPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [completion, setCompletion] = useState<CompletionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState<ProfileData>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string>("")
  const [isEditing, setIsEditing] = useState(false)

  useEffect(() => {
    if (status === "loading") return
    const user = session?.user as any
    if (!user) {
      router.replace("/login")
      return
    }
    fetchProfileData()
  }, [session, status, router])

  const fetchProfileData = async () => {
    try {
      setLoading(true)
      const res = await fetch("/api/volunteer/profile")
      const data = await res.json()
      if (data.success) {
        const pct = data.completion?.percent || 0
        setCompletion({
          percent: pct,
          missing: data.completion?.missing || [],
          application: data.application || {}
        })
        setFormData(data.application || {})
        setIsEditing(pct < 100)
      } else {
        // If API returns error, still show empty form
        setCompletion({
          percent: 0,
          missing: [
            "Student Photo",
            "Student Signature",
            "Institution I-Card Number",
            "High School Certificate",
            "My Bharat Portal Registration",
            "Facebook Profile URL",
            "Instagram Profile URL",
            "Twitter/X Profile URL",
            "LinkedIn Profile URL"
          ],
          application: {}
        })
        setFormData({})
      }
    } catch (error) {
      console.error("Error fetching profile:", error)
      // On error, show empty form
      setCompletion({
        percent: 0,
        missing: [
          "Student Photo",
          "Student Signature",
          "Institution I-Card Number",
          "High School Certificate",
          "My Bharat Portal Registration",
          "Facebook Profile URL",
          "Instagram Profile URL",
          "Twitter/X Profile URL",
          "LinkedIn Profile URL"
        ],
        application: {}
      })
      setFormData({})
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (field: string, file: File) => {
    setUploading(field)
    setErrors((prev) => ({ ...prev, [field]: "" }))
    try {
      const uploadFormData = new FormData()
      uploadFormData.append("file", file)

      const res = await fetch("/api/upload/cloudinary", {
        method: "POST",
        body: uploadFormData,
      })

      const data = await res.json()
      if (data.success) {
        setFormData((prev) => ({ ...prev, [field]: data.url }))
        setErrors((prev) => ({ ...prev, [field]: "" }))
        setSuccessMessage(`${field === "photo" ? "Photo" : field === "signature" ? "Signature" : "File"} uploaded successfully!`)
        setTimeout(() => setSuccessMessage(""), 3000)
      } else {
        setErrors((prev) => ({ ...prev, [field]: "Upload failed. Please try again." }))
      }
    } catch (error) {
      setErrors((prev) => ({ ...prev, [field]: "Upload failed. Please try again." }))
    } finally {
      setUploading(null)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/volunteer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      const data = await res.json()
      if (data.success) {
        setSuccessMessage("Profile saved successfully!")
        setTimeout(() => setSuccessMessage(""), 3000)
        await fetchProfileData()
        if (data.completion?.percent === 100) {
          setIsEditing(false)
          setTimeout(() => {
            router.push("/dashboard/projects")
          }, 1500)
        }
      } else {
        setErrors({ general: data.message || "Failed to save profile" })
      }
    } catch (error) {
      console.error("Error saving profile:", error)
    } finally {
      setSaving(false)
    }
  }

  if (loading || status === "loading") {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin w-8 h-8 text-primary" />
      </div>
    )
  }

  if (!completion) {
    return <div className="p-6">Failed to load profile data</div>
  }

  const percent = completion?.percent ?? 0
  const isLocked = percent === 100 && !isEditing

  const getProgressColor = () => {
    if (percent === 100) return "from-emerald-500 to-green-600"
    if (percent >= 75) return "from-blue-500 to-indigo-600"
    if (percent >= 50) return "from-amber-500 to-orange-500"
    return "from-orange-500 to-red-500"
  }

  const getStatusIcon = () => {
    if (percent === 100) {
      return <CheckCircle className="w-6 h-6 text-emerald-500" />
    }
    return <AlertCircle className="w-6 h-6 text-amber-500" />
  }

  return (
    <div className="p-3 sm:p-5 md:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6">
      {/* Success Message */}
      {successMessage && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 px-3.5 sm:px-4 py-3 rounded-lg flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle className="w-5 h-5 shrink-0" />
            <span className="break-words">{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage("")} className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 shrink-0 p-1" aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Card */}
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent rounded-xl border border-primary/20 p-4 sm:p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="p-2.5 sm:p-3 bg-primary/10 rounded-xl shrink-0">
              <User className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-foreground">Complete Your Profile</h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">Fill in the missing information to proceed to project selection</p>
            </div>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-3 sm:pt-0 border-border/60">
            <div className="flex items-center gap-3">
              <div className="text-left sm:text-right">
                <div className="text-3xl sm:text-4xl md:text-5xl font-bold leading-none whitespace-nowrap text-primary">
                  {String(percent)}%
                </div>
                <div className="text-xs sm:text-sm text-muted-foreground font-medium mt-1">Complete</div>
              </div>
              {getStatusIcon()}
            </div>
            <button
              type="button"
              onClick={() => signOut({ redirect: true, callbackUrl: "/login" })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Progress Card */}
      {/* <div className="bg-card rounded-xl border border-border shadow-sm p-6">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-base font-semibold text-foreground">Profile Completion</span>
            <span className="text-2xl font-bold text-primary">
              {completion.percent}%
            </span>
          </div>
          <div className="w-full bg-muted/50 rounded-full h-4 overflow-hidden shadow-inner">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${getProgressColor()} transition-all duration-700 ease-out shadow-sm flex items-center justify-end pr-2`}
              style={{ width: `${completion.percent}%` }}
            >
              {completion.percent > 10 && (
                <span className="text-xs font-semibold text-white drop-shadow-sm">
                  {completion.percent}%
                </span>
              )}
            </div>
          </div>
          {completion.percent <= 10 && (
            <div className="text-right mt-1">
              <span className="text-xs font-medium text-muted-foreground">{completion.percent}% Complete</span>
            </div>
          )}
        </div>
        {Array.isArray(completion.missing) && completion.missing.length > 0 && (
          <div className="mt-6 p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg">
            <p className="text-sm font-semibold text-foreground mb-3 flex items-center">
              <AlertCircle className="w-4 h-4 mr-2 text-amber-600" />
              Missing Information ({completion.missing.length}):
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {completion.missing.map((item, index) => (
                <div key={index} className="flex items-center text-sm text-amber-800 dark:text-amber-200">
                  <span className="w-1.5 h-1.5 bg-amber-600 rounded-full mr-2"></span>
                  {item}
                </div>
              ))}
            </div>
          </div>
        )}
        {completion.percent === 100 && (
          <div className="mt-4 p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-lg">
            <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200 flex items-center">
              <CheckCircle className="w-4 h-4 mr-2" />
              Profile Complete! You can now proceed to project selection.
            </p>
          </div>
        )}
      </div> */}

      {/* Profile Lock Banner when 100% complete */}
      {percent === 100 && (
        <div
          className={`mb-4 sm:mb-6 rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isLocked
              ? "bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60"
              : "bg-amber-50/80 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60"
          }`}
        >
          <div className="flex items-start sm:items-center gap-3">
            <div
              className={`p-2 rounded-lg shrink-0 ${
                isLocked ? "bg-emerald-500/15 text-emerald-700" : "bg-amber-500/15 text-amber-700"
              }`}
            >
              {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {isLocked ? "Profile 100% Complete & Locked" : "Profile Unlocked for Editing"}
              </p>
              <p className="text-xs text-muted-foreground">
                {isLocked
                  ? "Your verified profile is protected from accidental edits. Click Unlock to make updates."
                  : "Make your changes below and click Save Profile to lock it again."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 ${
              isLocked
                ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                : "border border-border bg-card text-foreground hover:bg-muted"
            }`}
          >
            {isLocked ? (
              <>
                <Unlock className="w-3.5 h-3.5" />
                Unlock to Edit
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                Lock Profile
              </>
            )}
          </button>
        </div>
      )}

      {/* Form Fields */}
      <div className="bg-card rounded-xl border border-border shadow-sm p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8">
        <fieldset
          disabled={isLocked}
          className={isLocked ? "space-y-6 sm:space-y-8 opacity-75 pointer-events-none select-none" : "space-y-6 sm:space-y-8"}
        >
        {/* Section: Personal Details */}
        <div>
          <div className="flex items-center gap-2 mb-4 sm:mb-6">
            <User className="w-5 h-5 text-primary shrink-0" />
            <h2 className="text-lg sm:text-xl font-semibold text-foreground">Personal Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {/* Category */}
            <div className="space-y-2.5 sm:space-y-3 min-w-0">
              <label className="block text-sm font-medium text-foreground">
                Category <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.category || ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full min-w-0 px-3.5 sm:px-4 py-2.5 border border-border rounded-lg bg-input text-foreground text-sm sm:text-base focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              >
                <option value="">Select Category</option>
                <option value="general">General / सामान्य</option>
                <option value="obc">OBC / अन्य पिछड़ा वर्ग</option>
                <option value="sc">SC / अनुसूचित जाति</option>
                <option value="st">ST / अनुसूचित जनजाति</option>
                <option value="ews">EWS / आर्थिक रूप से कमजोर वर्ग</option>
              </select>
            </div>
          </div>
        </div>

        <div className="border-t border-border"></div>

        {/* Section 1: Documents */}
        <div>
          <div className="flex items-center gap-2 mb-4 sm:mb-6">
            <FileText className="w-5 h-5 text-primary shrink-0" />
            <h2 className="text-lg sm:text-xl font-semibold text-foreground">Documents & Certificates</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Photo */}
            <div className="space-y-3 min-w-0">
              <label className="block text-sm font-medium text-foreground">
                Student Photo <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                {formData.photo ? (
                  <div className="relative group self-center sm:self-auto shrink-0">
                    <img src={formData.photo} alt="Photo" className="w-32 h-40 object-cover rounded-lg border-2 border-primary/20 shadow-sm" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 rounded-lg transition-colors flex items-center justify-center">
                      <CheckCircle className="w-6 h-6 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                ) : (
                  <div className="w-32 h-40 self-center sm:self-auto shrink-0 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center text-muted-foreground bg-muted/30">
                    <Camera className="w-8 h-8 mb-2 opacity-50" />
                    <span className="text-xs">No Photo</span>
                  </div>
                )}
                <label className="w-full sm:flex-1 cursor-pointer block">
                  <div className="w-full px-4 py-2.5 border border-border rounded-lg hover:bg-muted transition-colors flex items-center justify-center gap-2 text-sm font-medium">
                    {uploading === "photo" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        {formData.photo ? "Change Photo" : "Upload Photo"}
                      </>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleFileUpload("photo", file)
                    }}
                    className="hidden"
                    disabled={uploading === "photo"}
                  />
                </label>
              </div>
              {errors.photo && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {errors.photo}</p>}
            </div>

            {/* Signature */}
            <div className="space-y-3 min-w-0">
              <label className="block text-sm font-medium text-foreground">
                Student Signature <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                {formData.signature ? (
                  <div className="relative group self-center sm:self-auto shrink-0">
                    <img src={formData.signature} alt="Signature" className="w-40 sm:w-32 h-16 object-contain rounded-lg border-2 border-primary/20 shadow-sm bg-white" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 rounded-lg transition-colors flex items-center justify-center">
                      <CheckCircle className="w-6 h-6 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                ) : (
                  <div className="w-40 sm:w-32 h-16 self-center sm:self-auto shrink-0 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center text-muted-foreground bg-muted/30">
                    <FileText className="w-6 h-6 mb-1 opacity-50" />
                    <span className="text-xs">No Signature</span>
                  </div>
                )}
                <label className="w-full sm:flex-1 cursor-pointer block">
                  <div className="w-full px-4 py-2.5 border border-border rounded-lg hover:bg-muted transition-colors flex items-center justify-center gap-2 text-sm font-medium">
                    {uploading === "signature" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        {formData.signature ? "Change Signature" : "Upload Signature"}
                      </>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleFileUpload("signature", file)
                    }}
                    className="hidden"
                    disabled={uploading === "signature"}
                  />
                </label>
              </div>
              {errors.signature && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {errors.signature}</p>}
            </div>
          </div>
          
          {/* Institutional ID Card and High School Certificate */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            {/* Institutional ID Card */}
            <div className="space-y-3">
              <label className="block text-sm font-medium text-foreground">
                Institution I-Card Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.institutionalIdCard || ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, institutionalIdCard: e.target.value }))}
                className="w-full px-4 py-2.5 border border-border rounded-lg bg-input text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                placeholder="Enter your institution ID card number"
              />
            </div>

            {/* Aadhaar Number */}
            <div className="space-y-3 md:col-span-2">
              <label className="block text-sm font-medium text-foreground">
                Aadhaar Number / आधार संख्या
              </label>
              <AadhaarInput
                value={formData.aadharNumber || ""}
                onChange={(val) => {
                  setFormData((prev) => ({ ...prev, aadharNumber: val }))
                  if (errors.aadharNumber) setErrors((prev) => ({ ...prev, aadharNumber: "" }))
                }}
                error={errors.aadharNumber}
                idPrefix="profile-aadhar"
              />
            </div>

            {/* High School Certificate */}
            <div className="space-y-3">
              <label className="block text-sm font-medium text-foreground">High School Certificate</label>
              {formData.highSchoolCertificate ? (
                <div className="flex items-center gap-2 mb-2">
                  <a
                    href={formData.highSchoolCertificate}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline text-sm flex items-center gap-1"
                  >
                    <FileText className="w-4 h-4" />
                    View Certificate
                  </a>
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                </div>
              ) : null}
              <label className="cursor-pointer block">
                <div className="w-full px-4 py-2.5 border border-border rounded-lg hover:bg-muted transition-colors flex items-center justify-center gap-2 text-sm font-medium">
                  {uploading === "highSchoolCertificate" ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      {formData.highSchoolCertificate ? "Change Certificate" : "Upload Certificate"}
                    </>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleFileUpload("highSchoolCertificate", file)
                  }}
                  className="hidden"
                  disabled={uploading === "highSchoolCertificate"}
                />
              </label>
              {errors.highSchoolCertificate && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {errors.highSchoolCertificate}</p>}
            </div>
          </div>
        </div>

        {/* Section 2: My Bharat Portal */}
        <div className="pt-6 border-t border-border">
          <div className="flex items-center gap-2 mb-4 sm:mb-6">
            <Award className="w-5 h-5 text-primary shrink-0" />
            <h2 className="text-lg sm:text-xl font-semibold text-foreground">My Bharat Portal</h2>
          </div>
          <div className="space-y-4">
            <label className="flex items-start sm:items-center gap-3 p-3.5 sm:p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={formData.myBharatPortalRegistered || false}
                onChange={(e) => setFormData((prev) => ({ ...prev, myBharatPortalRegistered: e.target.checked }))}
                className="w-5 h-5 mt-0.5 sm:mt-0 shrink-0 text-primary rounded border-border focus:ring-2 focus:ring-primary/20"
              />
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium text-foreground">Registered on My Bharat Portal</span>
                <p className="text-xs text-muted-foreground mt-1">Check this if you have registered on the My Bharat Portal</p>
              </div>
            </label>
            {formData.myBharatPortalRegistered && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-3 sm:pl-6 border-l-2 border-primary/20">
                <div className="space-y-2 min-w-0">
                  <label className="block text-sm font-medium text-foreground">My Bharat Portal ID</label>
                  <input
                    type="text"
                    value={formData.myBharatPortalId || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, myBharatPortalId: e.target.value }))}
                    className="w-full min-w-0 px-3.5 sm:px-4 py-2.5 border border-border rounded-lg bg-input text-foreground text-sm sm:text-base focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    placeholder="Enter your My Bharat Portal ID"
                  />
                </div>
                <div className="space-y-2 min-w-0">
                  <label className="block text-sm font-medium text-foreground">Portal Screenshot</label>
                  <label className="cursor-pointer block">
                    <div className="w-full px-4 py-2.5 border border-border rounded-lg hover:bg-muted transition-colors flex items-center justify-center gap-2 text-sm font-medium">
                      {uploading === "myBharatPortalScreenshot" ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          {formData.myBharatPortalScreenshot ? "Change Screenshot" : "Upload Screenshot"}
                        </>
                      )}
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleFileUpload("myBharatPortalScreenshot", file)
                      }}
                      className="hidden"
                      disabled={uploading === "myBharatPortalScreenshot"}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Social Media Profiles */}
        <div className="pt-6 border-t border-border">
          <div className="flex flex-wrap items-center gap-2 mb-3 sm:mb-4">
            <Link2 className="w-5 h-5 text-primary shrink-0" />
            <h2 className="text-lg sm:text-xl font-semibold text-foreground">Social Media Profiles</h2>
            <span className="text-xs bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400 px-2.5 py-0.5 rounded-full font-medium">Required</span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mb-5 sm:mb-6">Please provide your social media profile links. If you don't have an account, please create one as these are mandatory.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">
                Facebook Profile URL <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={formData.socialFacebook || ""}
                  onChange={(e) => setFormData((prev) => ({ ...prev, socialFacebook: e.target.value }))}
                  placeholder="https://www.facebook.com/your.profile"
                  className="w-full px-4 py-2.5 pl-10 border border-border rounded-lg bg-input text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  required
                />
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
              {formData.socialFacebook && (
                <a href={formData.socialFacebook} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-emerald-500" />
                  Valid link
                </a>
              )}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">
                Instagram Profile URL <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={formData.socialInstagram || ""}
                  onChange={(e) => setFormData((prev) => ({ ...prev, socialInstagram: e.target.value }))}
                  placeholder="https://www.instagram.com/your.profile"
                  className="w-full px-4 py-2.5 pl-10 border border-border rounded-lg bg-input text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  required
                />
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
              {formData.socialInstagram && (
                <a href={formData.socialInstagram} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-emerald-500" />
                  Valid link
                </a>
              )}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">
                Twitter/X Profile URL <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={formData.socialTwitter || ""}
                  onChange={(e) => setFormData((prev) => ({ ...prev, socialTwitter: e.target.value }))}
                  placeholder="https://x.com/your.profile"
                  className="w-full px-4 py-2.5 pl-10 border border-border rounded-lg bg-input text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  required
                />
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
              {formData.socialTwitter && (
                <a href={formData.socialTwitter} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-emerald-500" />
                  Valid link
                </a>
              )}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">
                LinkedIn Profile URL <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={formData.socialLinkedin || ""}
                  onChange={(e) => setFormData((prev) => ({ ...prev, socialLinkedin: e.target.value }))}
                  placeholder="https://www.linkedin.com/in/your.profile"
                  className="w-full px-4 py-2.5 pl-10 border border-border rounded-lg bg-input text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  required
                />
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
              {formData.socialLinkedin && (
                <a href={formData.socialLinkedin} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-emerald-500" />
                  Valid link
                </a>
              )}
            </div>
          </div>
        </div>
        </fieldset>

        {/* Save Button */}
        <div className="pt-6 border-t border-border">
          {errors.general && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {errors.general}
            </div>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-xs sm:text-sm text-muted-foreground">
              {completion.percent < 100
                ? "Complete all required fields to proceed to project selection"
                : isLocked
                  ? "Profile is locked. Click 'Unlock to Edit' above if you need to update anything."
                  : "Editing unlocked — save when you're done."}
            </p>
            {!isLocked && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-primary to-primary/90 text-primary-foreground rounded-lg hover:from-primary/90 hover:to-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg font-medium"
              >
                {saving ? (
                  <>
                    <Loader2 className="animate-spin w-5 h-5" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    Save Profile
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

