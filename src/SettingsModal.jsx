import { useEffect, useId, useRef, useState } from "react"
import { useIsMobileViewport } from "./useIsMobileViewport.js"
import { useHorizontalDragScroll } from "./useHorizontalDragScroll.js"
import googleIcon from "../assets/google.svg"
import settingsIcon from "../assets/settings.svg"
import cardIcon from "../assets/card.svg"
import appearanceIcon from "../assets/dropdown_icons/label-outline-svgrepo-com.svg"
import shareIcon from "../assets/share.svg"
import lockIcon from "../assets/lock.svg"
import obsidianIcon from "../assets/obsidian logo.svg"
import logseqIcon from "../assets/logseq logo.png"
import {
  disconnectGoogleDocs,
  fetchGoogleDocsStatus,
} from "./lib/googleDocs"
import {
  disconnectNotion,
  fetchNotionStatus,
} from "./lib/notion"
import { changePassword, deleteAccount, updateProfileUsername } from "./lib/supabase.js"
import { getSubscriptionTierLabel, resolveSubscriptionTier } from "./lib/subscription.js"
import { DetailSlider, SPLIT_MODE_LABELS } from "./pasteInputUi.jsx"
import { SPLIT_MODE_IDS } from "./lib/pasteDefaults.js"

const SETTINGS_SECTIONS = [
  { id: "account", label: "Account", iconSrc: settingsIcon },
  { id: "subscription", label: "Subscription", iconSrc: cardIcon },
  { id: "appearance", label: "Appearance", iconSrc: appearanceIcon },
  { id: "integrations", label: "Export", iconSrc: shareIcon },
  { id: "privacy", label: "Privacy & Data", iconSrc: lockIcon },
]

const SPLIT_MODE_OPTIONS = SPLIT_MODE_IDS.map(id => ({
  id,
  label: SPLIT_MODE_LABELS[id],
}))

const THEME_OPTIONS = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
]

const DENSITY_OPTIONS = [
  { id: "compact", label: "Compact" },
  { id: "comfortable", label: "Detailed" },
]

function authProviderFromUser(user, profile) {
  return profile?.auth_provider || user?.app_metadata?.provider || user?.identities?.[0]?.provider || "email"
}

function formatUsageLine(used, limit) {
  if (limit == null) return `${used} used · Unlimited`
  return `${used} of ${limit}`
}

function NotionMark() {
  return (
    <svg viewBox="0 0 120 126" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      <path
        d="M20.6 18.3c4 3.2 5.5 3 13 2.5l70.6-4.2c1.5 0 .3-1.5-.2-1.7L92.3 6.3c-2.2-1.7-5.2-3.7-10.9-3.2L13 6.3c-2.5.2-3 1.5-2 2.5l9.6 9.5Zm4.3 16.7v74.3c0 4 2 5.5 6.5 5.2l77.6-4.5c4.5-.2 5-3 5-6.2V35.5c0-3.2-1.2-5-4-4.7l-81 4.7c-3 .2-4 1.7-4 4.5Zm76 4c.5 2.2 0 4.5-2.2 4.7l-3.7.7v54.8c-3.2 1.7-6.2 2.7-8.7 2.7-4 0-5-1.2-8-5L53.8 62.4v37.3l7.7 1.7s0 4.5-6.2 4.5l-17.2 1c-.5-1 0-3.5 1.7-4l4.5-1.2V48.2l-6.2-.5c-.5-2.2.7-5.5 4.2-5.7l18.5-1.2 25.5 39V44.5l-6.5-.7c-.5-2.7 1.5-4.7 4-4.9l16.8-1Z"
        fill="currentColor"
      />
    </svg>
  )
}

function GoogleDocsMark() {
  return <img src={googleIcon} alt="" aria-hidden="true" />
}

function ObsidianMark() {
  return <img src={obsidianIcon} alt="" aria-hidden="true" />
}

function LogseqMark() {
  return <img src={logseqIcon} alt="" aria-hidden="true" />
}

function SettingsSwitch({ id, checked, onChange, disabled = false, label }) {
  return (
    <label className="settings-switch" htmlFor={id}>
      <input
        id={id}
        className="settings-switch-input"
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-label={label}
      />
      <span className="settings-switch-track" aria-hidden="true">
        <span className="settings-switch-thumb" />
      </span>
    </label>
  )
}

function SettingsSegmentedControl({ name, value, options, onChange, disabled = false }) {
  return (
    <div className="settings-segmented" role="radiogroup" aria-label={name}>
      {options.map(option => {
        const active = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            className={`settings-segmented-option${active ? " settings-segmented-option-active" : ""}`}
            role="radio"
            aria-checked={active}
            disabled={disabled || option.disabled}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

const USAGE_METER_VISUAL_REFERENCE = {
  imports: 10,
  clusters: 5,
  searches: 10,
}

function SettingsUsageMeter({ label, used, limit, visualReferenceLimit = 10 }) {
  const normalizedUsed = Number.isFinite(Number(used)) ? Number(used) : 0
  const normalizedLimit = limit == null ? null : Number(limit)
  const meterDenominator = normalizedLimit ?? Math.max(Number(visualReferenceLimit) || 1, 1)
  const ratio = Math.min(normalizedUsed / meterDenominator, 1)
  const unlimited = normalizedLimit == null
  const fillWidth = `${Math.max(ratio * 100, normalizedUsed > 0 ? 4 : 0)}%`

  return (
    <div className="settings-usage-meter">
      <div className="settings-usage-meter-head">
        <span className="settings-usage-meter-label">{label}</span>
        <span className="settings-usage-meter-value">{formatUsageLine(normalizedUsed, normalizedLimit)}</span>
      </div>
      <div className="settings-usage-meter-track" aria-hidden="true">
        <span
          className={`settings-usage-meter-fill${unlimited ? " settings-usage-meter-fill-unlimited" : ""}`}
          style={{ width: fillWidth }}
        />
      </div>
    </div>
  )
}

function SettingsField({ label, hint, children, htmlFor, className = "" }) {
  return (
    <div className={`settings-field${className ? ` ${className}` : ""}`}>
      <div className="settings-field-copy">
        {htmlFor ? (
          <label className="settings-field-label" htmlFor={htmlFor}>{label}</label>
        ) : (
          <p className="settings-field-label">{label}</p>
        )}
        {hint && <p className="settings-field-hint">{hint}</p>}
      </div>
      <div className="settings-field-control">{children}</div>
    </div>
  )
}

function SettingsSectionHeader({ title, description }) {
  return (
    <header className="settings-section-header">
      <h3 className="settings-section-title">{title}</h3>
      {description && <p className="settings-section-description">{description}</p>}
    </header>
  )
}

function ChangePasswordModal({
  open,
  confirming = false,
  error = "",
  currentPasswordId,
  newPasswordId,
  confirmPasswordId,
  currentPassword,
  newPassword,
  confirmPassword,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined

    function handleKey(event) {
      if (event.key === "Escape" && !confirming) onCancel()
    }

    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [open, confirming, onCancel])

  if (!open) return null

  return (
    <div
      className="modal-overlay modal-overlay-front"
      onClick={(event) => {
        if (event.target === event.currentTarget && !confirming) onCancel()
      }}
    >
      <div className="modal history-delete-modal" role="dialog" aria-modal="true" aria-labelledby="change-password-modal-title">
        <div className="modal-header">
          <span className="modal-title" id="change-password-modal-title">Change password</span>
          <button
            className="modal-close"
            type="button"
            onClick={onCancel}
            disabled={confirming}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="modal-body history-delete-body settings-password-form">
            <input
              id={currentPasswordId}
              className="settings-input"
              type="password"
              autoComplete="current-password"
              placeholder="Current password"
              value={currentPassword}
              onChange={onCurrentPasswordChange}
              disabled={confirming}
              required
            />
            <input
              id={newPasswordId}
              className="settings-input"
              type="password"
              autoComplete="new-password"
              placeholder="New password"
              value={newPassword}
              onChange={onNewPasswordChange}
              minLength={6}
              disabled={confirming}
              required
            />
            <input
              id={confirmPasswordId}
              className="settings-input"
              type="password"
              autoComplete="new-password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={onConfirmPasswordChange}
              minLength={6}
              disabled={confirming}
              required
            />
            {error && (
              <p className="settings-modal-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="modal-footer notion-export-footer">
            <button
              className="btn-ghost settings-action-button"
              type="submit"
              disabled={confirming}
              aria-busy={confirming}
            >
              {confirming ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DeleteAccountModal({ open, confirming = false, error = "", onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return undefined

    function handleKey(event) {
      if (event.key === "Escape" && !confirming) onCancel()
    }

    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [open, confirming, onCancel])

  if (!open) return null

  return (
    <div
      className="modal-overlay modal-overlay-front"
      onClick={(event) => {
        if (event.target === event.currentTarget && !confirming) onCancel()
      }}
    >
      <div className="modal history-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-account-modal-title">
        <div className="modal-header">
          <span className="modal-title" id="delete-account-modal-title">Delete account</span>
          <button
            className="modal-close"
            type="button"
            onClick={onCancel}
            disabled={confirming}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="modal-body history-delete-body">
          <p className="history-delete-message">
            Permanently remove your account and all associated data. This cannot be undone.
          </p>
          <p className="history-delete-message">
            This will permanently delete your account, notes, and history. Are you sure?
          </p>
          {error && (
            <p className="settings-modal-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-footer notion-export-footer">
          <button
            className="btn-danger settings-action-button"
            type="button"
            onClick={onConfirm}
            disabled={confirming}
          >
            {confirming ? "Deleting…" : "Yes, delete my account"}
          </button>
        </div>
      </div>
    </div>
  )
}

function AccountSettingsPanel({ user, profile, onProfileChange, onSignOut, showSectionHeader = true }) {
  const nameId = useId()
  const currentPasswordId = useId()
  const newPasswordId = useId()
  const confirmPasswordId = useId()
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteAccountError, setDeleteAccountError] = useState("")
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordChanging, setPasswordChanging] = useState(false)
  const [passwordError, setPasswordError] = useState("")
  const [passwordSuccess, setPasswordSuccess] = useState("")
  const [username, setUsername] = useState("")
  const [usernameSaving, setUsernameSaving] = useState(false)
  const [usernameError, setUsernameError] = useState("")
  const [signingOut, setSigningOut] = useState(false)
  const authProvider = authProviderFromUser(user, profile)
  const isGoogleAuth = authProvider === "google"
  const profileUsername = profile?.full_name || profile?.username || user?.email?.split("@")[0] || ""
  const email = profile?.email || user?.email || ""

  useEffect(() => {
    setUsername(profileUsername)
    setUsernameError("")
  }, [profileUsername])

  useEffect(() => {
    if (!passwordSuccess) return undefined
    const timeout = window.setTimeout(() => setPasswordSuccess(""), 4000)
    return () => window.clearTimeout(timeout)
  }, [passwordSuccess])

  function resetPasswordForm() {
    setChangePasswordOpen(false)
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setPasswordError("")
  }

  function openChangePasswordModal() {
    setPasswordError("")
    setChangePasswordOpen(true)
  }

  async function handleChangePassword(event) {
    event.preventDefault()
    if (passwordChanging) return

    setPasswordError("")
    setPasswordSuccess("")

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.")
      return
    }

    setPasswordChanging(true)
    try {
      await changePassword({ email, currentPassword, newPassword })
      resetPasswordForm()
      setPasswordSuccess("Password updated.")
    } catch (error) {
      setPasswordError(error.message)
    } finally {
      setPasswordChanging(false)
    }
  }

  async function saveUsername() {
    const trimmed = username.trim()
    if (!trimmed || trimmed === profileUsername || isGoogleAuth || usernameSaving) return

    setUsernameSaving(true)
    setUsernameError("")
    try {
      const updated = await updateProfileUsername(trimmed)
      onProfileChange?.(updated)
    } catch (error) {
      setUsernameError(error.message)
      setUsername(profileUsername)
    } finally {
      setUsernameSaving(false)
    }
  }

  function handleUsernameKeyDown(event) {
    if (event.key === "Enter") {
      event.currentTarget.blur()
    }
    if (event.key === "Escape") {
      setUsername(profileUsername)
      setUsernameError("")
      event.currentTarget.blur()
    }
  }

  async function handleSignOut() {
    if (signingOut) return

    setSigningOut(true)
    try {
      await onSignOut?.()
    } catch (error) {
      setSigningOut(false)
    }
  }

  async function handleDeleteAccount() {
    if (deletingAccount) return

    setDeletingAccount(true)
    setDeleteAccountError("")
    try {
      await deleteAccount()
      setDeleteAccountOpen(false)
      await onSignOut?.()
    } catch (error) {
      setDeleteAccountError(error.message)
      setDeletingAccount(false)
    }
  }

  return (
    <div className="settings-section">
      {showSectionHeader && (
        <SettingsSectionHeader
          title="Account"
        />
      )}

      <SettingsField
        label={
          <>
            {"What should "}
            <br className="settings-field-label-mobile-break" aria-hidden="true" />
            {"Prism call you"}
          </>
        }
        hint={usernameError || undefined}
        htmlFor={nameId}
        className="settings-field-align-center"
      >
        <input
          id={nameId}
          className="settings-input"
          type="text"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value)
            if (usernameError) setUsernameError("")
          }}
          onBlur={() => { void saveUsername() }}
          onKeyDown={handleUsernameKeyDown}
          readOnly={isGoogleAuth}
          aria-readonly={isGoogleAuth}
          aria-invalid={Boolean(usernameError)}
          aria-busy={usernameSaving}
          disabled={usernameSaving}
        />
      </SettingsField>

      {!isGoogleAuth && (
        <SettingsField
          label="Password"
          hint={passwordSuccess || undefined}
          className="settings-field-align-center"
        >
          <button
            type="button"
            className="btn-ghost settings-action-button"
            onClick={openChangePasswordModal}
          >
            Change password
          </button>
        </SettingsField>
      )}

      <SettingsField label="Log out" className="settings-field-align-center">
        <button
          type="button"
          className="btn-ghost settings-action-button"
          onClick={() => { void handleSignOut() }}
          disabled={signingOut}
          aria-busy={signingOut}
        >
          {signingOut ? "Signing out…" : "Log out"}
        </button>
      </SettingsField>

      <SettingsField label="Email" className="settings-field-align-center">
        <p className="settings-field-value">{email}</p>
      </SettingsField>

      <SettingsField label="Delete Account" className="settings-field-align-center">
        <button
          type="button"
          className="btn-danger settings-action-button"
          onClick={() => setDeleteAccountOpen(true)}
        >
          Delete account
        </button>
      </SettingsField>

      <ChangePasswordModal
        open={changePasswordOpen}
        confirming={passwordChanging}
        error={passwordError}
        currentPasswordId={currentPasswordId}
        newPasswordId={newPasswordId}
        confirmPasswordId={confirmPasswordId}
        currentPassword={currentPassword}
        newPassword={newPassword}
        confirmPassword={confirmPassword}
        onCurrentPasswordChange={(event) => {
          setCurrentPassword(event.target.value)
          if (passwordError) setPasswordError("")
        }}
        onNewPasswordChange={(event) => {
          setNewPassword(event.target.value)
          if (passwordError) setPasswordError("")
        }}
        onConfirmPasswordChange={(event) => {
          setConfirmPassword(event.target.value)
          if (passwordError) setPasswordError("")
        }}
        onSubmit={handleChangePassword}
        onCancel={() => {
          if (!passwordChanging) resetPasswordForm()
        }}
      />

      <DeleteAccountModal
        open={deleteAccountOpen}
        confirming={deletingAccount}
        error={deleteAccountError}
        onCancel={() => {
          if (!deletingAccount) {
            setDeleteAccountOpen(false)
            setDeleteAccountError("")
          }
        }}
        onConfirm={() => { void handleDeleteAccount() }}
      />
    </div>
  )
}

function TiersComingSoonModal({ open, onCancel }) {
  useEffect(() => {
    if (!open) return undefined

    function handleKey(event) {
      if (event.key === "Escape") onCancel()
    }

    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="modal-overlay modal-overlay-front"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
    >
      <div className="modal history-delete-modal tiers-coming-soon-modal" role="dialog" aria-modal="true" aria-labelledby="tiers-coming-soon-title">
        <button
          className="modal-close"
          type="button"
          onClick={onCancel}
          aria-label="Close"
        >
          ×
        </button>
        <div className="modal-header">
          <span className="modal-title tiers-coming-soon-modal-title" id="tiers-coming-soon-title">
            More Tiers
            <br />
            Coming Soon
          </span>
        </div>
      </div>
    </div>
  )
}

function SubscriptionSettingsPanel({ user, profile, planUsage }) {
  const [tiersComingSoonOpen, setTiersComingSoonOpen] = useState(false)
  const tier = resolveSubscriptionTier(user, profile)
  const tierLabel = getSubscriptionTierLabel(tier)
  const imports = planUsage?.usage?.imports
  const searches = planUsage?.usage?.searches
  const clusters = planUsage?.clusters

  return (
    <div className="settings-section">
      <SettingsSectionHeader title="Subscription" />

      <div className="settings-plan-card">
        <div className="settings-plan-card-copy">
          <p className="settings-plan-card-eyebrow">Current plan</p>
          <p className={`settings-plan-badge settings-plan-badge-${tier}`}>{tierLabel}</p>
        </div>
        <button
          type="button"
          className="btn-refract btn-refract-idle settings-action-button"
          onClick={() => setTiersComingSoonOpen(true)}
        >
          Upgrade plan
        </button>
      </div>

      <div className="settings-usage-block">
        <p className="settings-group-label">Usage this month</p>
        <SettingsUsageMeter
          label="Imports"
          used={imports?.count ?? 0}
          limit={imports?.limit ?? planUsage?.limits?.importsPerMonth ?? null}
          visualReferenceLimit={USAGE_METER_VISUAL_REFERENCE.imports}
        />
        <SettingsUsageMeter
          label="Clusters"
          used={clusters?.count ?? 0}
          limit={clusters?.limit ?? planUsage?.limits?.maxClusters ?? null}
          visualReferenceLimit={USAGE_METER_VISUAL_REFERENCE.clusters}
        />
        <SettingsUsageMeter
          label="Semantic searches"
          used={searches?.count ?? 0}
          limit={searches?.limit ?? planUsage?.limits?.semanticSearchesPerMonth ?? null}
          visualReferenceLimit={USAGE_METER_VISUAL_REFERENCE.searches}
        />
      </div>

      <button type="button" className="btn-ghost settings-action-button settings-action-button-wide">
        Billing history
      </button>

      <TiersComingSoonModal
        open={tiersComingSoonOpen}
        onCancel={() => setTiersComingSoonOpen(false)}
      />
    </div>
  )
}

function AppearanceSettingsPanel({
  theme,
  onThemeChange,
  density,
  onDensityChange,
  defaultDetailLevel,
  onDefaultDetailLevelChange,
  defaultSplitMode,
  onDefaultSplitModeChange,
}) {
  const splitModeId = useId()

  return (
    <div className="settings-section">
      <SettingsSectionHeader title="Appearance" />

      <div className="settings-appearance-block">
        <SettingsField label="Theme" className="settings-field-align-center">
          <SettingsSegmentedControl
            name="Theme"
            value={theme}
            options={THEME_OPTIONS}
            onChange={onThemeChange}
          />
        </SettingsField>

        <SettingsField label="Card density" className="settings-field-align-center">
          <SettingsSegmentedControl
            name="Card style"
            value={density}
            options={DENSITY_OPTIONS}
            onChange={onDensityChange}
          />
        </SettingsField>

        <SettingsField label="Default granularity" className="settings-field-align-center">
          <div className="settings-detail-slider-wrap">
            <DetailSlider
              value={defaultDetailLevel}
              onChange={onDefaultDetailLevelChange}
              compact
            />
          </div>
        </SettingsField>

        <SettingsField label="Default split mode" htmlFor={splitModeId} className="settings-field-align-center">
          <select
            id={splitModeId}
            className="settings-select"
            value={defaultSplitMode}
            onChange={(event) => onDefaultSplitModeChange(event.target.value)}
          >
            {SPLIT_MODE_OPTIONS.map(option => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </SettingsField>
      </div>
    </div>
  )
}

function IntegrationRow({
  icon,
  title,
  connected,
  switchId,
  onToggle,
  disabled,
  trailing,
  enableLabel = "Enable",
  disableLabel = "Disable",
}) {
  return (
    <div className={`settings-integration-row${connected ? " settings-integration-row-active" : ""}`}>
      <span className="settings-integration-icon" aria-hidden="true">{icon}</span>
      <span className="settings-integration-copy">
        <span className="settings-integration-title">{title}</span>
      </span>
      {trailing ?? (
        <SettingsSwitch
          id={switchId}
          checked={connected}
          disabled={disabled}
          label={`${connected ? disableLabel : enableLabel} ${title}`}
          onChange={(event) => onToggle(event.target.checked)}
        />
      )}
    </div>
  )
}

function IntegrationsSettingsPanel({
  notionConnected,
  notionLoading,
  notionDisconnecting,
  onNotionToggle,
  googleDocsConnected,
  googleDocsLoading,
  googleDocsDisconnecting,
  onGoogleDocsToggle,
  obsidianEnabled,
  onObsidianToggle,
  logseqEnabled,
  onLogseqToggle,
  disconnecting,
}) {
  const notionSwitchId = useId()
  const googleSwitchId = useId()
  const obsidianSwitchId = useId()
  const logseqSwitchId = useId()

  return (
    <div className="settings-section">
      <SettingsSectionHeader title="Export" />

      <div className="settings-integrations-block">
        <IntegrationRow
          icon={<NotionMark />}
          title="Notion"
          connected={notionConnected}
          switchId={notionSwitchId}
          disabled={notionLoading || disconnecting}
          onToggle={onNotionToggle}
          enableLabel="Connect"
          disableLabel="Disconnect"
        />

        <IntegrationRow
          icon={<GoogleDocsMark />}
          title="Google Docs"
          connected={googleDocsConnected}
          switchId={googleSwitchId}
          disabled={googleDocsLoading || disconnecting}
          onToggle={onGoogleDocsToggle}
          enableLabel="Connect"
          disableLabel="Disconnect"
        />

        <IntegrationRow
          icon={<ObsidianMark />}
          title="Obsidian"
          connected={obsidianEnabled}
          switchId={obsidianSwitchId}
          onToggle={onObsidianToggle}
        />

        <IntegrationRow
          icon={<LogseqMark />}
          title="Logseq"
          connected={logseqEnabled}
          switchId={logseqSwitchId}
          onToggle={onLogseqToggle}
        />
      </div>
    </div>
  )
}

function PrivacySettingsPanel({ onExportData }) {
  const [deleteNotesConfirmOpen, setDeleteNotesConfirmOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState("")

  async function handleExportData() {
    if (exporting || !onExportData) return

    setExporting(true)
    setExportError("")
    try {
      await onExportData()
    } catch (error) {
      setExportError(error.message)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="settings-section">
      <SettingsSectionHeader title="Privacy & Data" />

      <div className="settings-privacy-block">
        <SettingsField
          label="Export all my data"
          hint={exportError || undefined}
          className="settings-field-align-center"
        >
          <button
            type="button"
            className="btn-ghost settings-action-button"
            onClick={() => { void handleExportData() }}
            disabled={exporting || !onExportData}
            aria-busy={exporting}
          >
            {exporting ? "Exporting…" : "Export data"}
          </button>
        </SettingsField>

        <SettingsField label="Privacy policy" className="settings-field-align-center">
          <button
            type="button"
            className="btn-ghost settings-action-button"
            onClick={() => window.open("/privacy-policy", "_blank", "noopener,noreferrer")}
          >
            View privacy policy
          </button>
        </SettingsField>
      </div>

      <div className="settings-privacy-block">
        <SettingsField label="Delete all notes" className="settings-field-align-center">
          {!deleteNotesConfirmOpen ? (
            <button
              type="button"
              className="btn-danger settings-action-button"
              onClick={() => setDeleteNotesConfirmOpen(true)}
            >
              Delete all notes
            </button>
          ) : (
            <div className="settings-confirm-block">
              <p className="settings-confirm-copy">
                This permanently deletes all notes and clusters. This cannot be undone.
              </p>
              <div className="settings-confirm-actions">
                <button
                  type="button"
                  className="btn-ghost settings-action-button"
                  onClick={() => setDeleteNotesConfirmOpen(false)}
                >
                  Cancel
                </button>
                <button type="button" className="btn-danger settings-action-button">
                  Yes, delete all notes
                </button>
              </div>
            </div>
          )}
        </SettingsField>
      </div>
    </div>
  )
}

export default function SettingsModal({
  open,
  onClose,
  initialSection = "account",
  view = "full",
  onEnableNotion,
  onEnableGoogleDocs,
  user,
  profile,
  onProfileChange,
  planUsage,
  onSignOut,
  theme,
  onThemeChange,
  density,
  onDensityChange,
  defaultDetailLevel,
  onDefaultDetailLevelChange,
  defaultSplitMode,
  onDefaultSplitModeChange,
  obsidianEnabled,
  onObsidianEnabledChange,
  logseqEnabled,
  onLogseqEnabledChange,
  onExportData,
  onRefreshPlanUsage,
}) {
  const [activeSection, setActiveSection] = useState(initialSection)
  const [notionConnected, setNotionConnected] = useState(false)
  const [googleDocsConnected, setGoogleDocsConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notionDisconnecting, setNotionDisconnecting] = useState(false)
  const [googleDocsDisconnecting, setGoogleDocsDisconnecting] = useState(false)
  const [err, setErr] = useState("")
  const [render, setRender] = useState(open)
  const [closing, setClosing] = useState(false)
  const [presentedView, setPresentedView] = useState(view)
  const isMobile = useIsMobileViewport()
  const navRef = useRef(null)
  useHorizontalDragScroll(navRef, isMobile && presentedView !== "account")

  useEffect(() => {
    if (open) {
      setPresentedView(view)
    }
  }, [open, view])

  useEffect(() => {
    if (!open) return
    const validSection = SETTINGS_SECTIONS.some(section => section.id === initialSection)
      ? initialSection
      : "account"
    setActiveSection(validSection)
  }, [open, initialSection])

  useEffect(() => {
    if (open) {
      setRender(true)
      setClosing(false)
      return
    }

    setClosing(true)
    const timeout = window.setTimeout(() => {
      setRender(false)
      setClosing(false)
    }, 200)
    return () => window.clearTimeout(timeout)
  }, [open])

  const disconnecting = notionDisconnecting || googleDocsDisconnecting

  useEffect(() => {
    if (!open) return

    const handleKey = (event) => {
      if (event.key === "Escape" && !disconnecting) onClose()
    }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [open, disconnecting, onClose])

  useEffect(() => {
    if (!open || activeSection !== "subscription") return
    onRefreshPlanUsage?.()
  }, [open, activeSection, onRefreshPlanUsage])

  useEffect(() => {
    if (!open) return

    let cancelled = false

    async function loadSettings() {
      setLoading(true)
      setErr("")
      try {
        const [notionStatus, googleDocsStatus] = await Promise.all([
          fetchNotionStatus(),
          fetchGoogleDocsStatus(),
        ])
        if (cancelled) return
        setNotionConnected(Boolean(notionStatus.connected))
        setGoogleDocsConnected(Boolean(googleDocsStatus.connected))
      } catch (error) {
        if (!cancelled) setErr(error.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadSettings()
    return () => { cancelled = true }
  }, [open])

  useEffect(() => {
    if (!open || !isMobile || presentedView === "account") return

    const nav = navRef.current
    if (!nav) return

    const activeButton = nav.querySelector(".settings-modal-nav-item-active")
    activeButton?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })
  }, [activeSection, open, isMobile, presentedView])

  async function handleNotionToggle(enabled) {
    if (enabled) {
      if (!notionConnected) onEnableNotion()
      return
    }

    if (!notionConnected || notionDisconnecting) return

    setNotionDisconnecting(true)
    setErr("")
    try {
      await disconnectNotion()
      setNotionConnected(false)
    } catch (error) {
      setErr(error.message)
    } finally {
      setNotionDisconnecting(false)
    }
  }

  async function handleGoogleDocsToggle(enabled) {
    if (enabled) {
      if (!googleDocsConnected) onEnableGoogleDocs()
      return
    }

    if (!googleDocsConnected || googleDocsDisconnecting) return

    setGoogleDocsDisconnecting(true)
    setErr("")
    try {
      await disconnectGoogleDocs()
      setGoogleDocsConnected(false)
    } catch (error) {
      setErr(error.message)
    } finally {
      setGoogleDocsDisconnecting(false)
    }
  }

  if (!render) return null

  const dataState = closing ? "closed" : "open"
  const isAccountView = presentedView === "account"
  const activeSectionMeta = SETTINGS_SECTIONS.find(section => section.id === activeSection)
  const modalTitle = isAccountView
    ? "Account"
    : (isMobile ? (activeSectionMeta?.label ?? "Settings") : "Settings")
  const modalLabel = modalTitle
  const panelClassName = [
    "settings-modal-panel",
    isAccountView ? "settings-modal-panel--account" : "",
    isMobile ? "settings-modal-panel--mobile" : "",
  ].filter(Boolean).join(" ")

  return (
    <div
      className="modal-overlay settings-modal-overlay"
      data-state={dataState}
      onClick={(event) => {
        if (event.target === event.currentTarget && !disconnecting) onClose()
      }}
    >
      <div
        className={panelClassName}
        data-state={dataState}
        role="dialog"
        aria-modal="true"
        aria-label={modalLabel}
      >
        <header className="settings-modal-header">
          <p className="settings-modal-title">{modalTitle}</p>
          <button
            className="settings-modal-close"
            type="button"
            onClick={onClose}
            disabled={disconnecting}
            aria-label="Close settings"
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="settings-modal-shell">
          {!isAccountView && (
          <nav className="settings-modal-nav" aria-label="Settings categories" ref={navRef}>
            {SETTINGS_SECTIONS.map(section => {
              const active = section.id === activeSection
              return (
                <button
                  key={section.id}
                  type="button"
                  className={`settings-modal-nav-item${active ? " settings-modal-nav-item-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setActiveSection(section.id)}
                >
                  <span className="settings-modal-nav-icon" aria-hidden="true">
                    {section.iconSrc ? (
                      <img className="settings-modal-nav-icon-image" src={section.iconSrc} alt="" />
                    ) : (
                      section.icon
                    )}
                  </span>
                  <span className="settings-modal-nav-label">{section.label}</span>
                </button>
              )
            })}
          </nav>
          )}

          <div className="settings-modal-main" key={isAccountView ? "account" : activeSection}>
            {(isAccountView || activeSection === "account") && (
              <AccountSettingsPanel
                user={user}
                profile={profile}
                onProfileChange={onProfileChange}
                onSignOut={onSignOut}
                showSectionHeader={!isAccountView}
              />
            )}
            {!isAccountView && activeSection === "subscription" && (
              <SubscriptionSettingsPanel user={user} profile={profile} planUsage={planUsage} />
            )}
            {!isAccountView && activeSection === "appearance" && (
              <AppearanceSettingsPanel
                theme={theme}
                onThemeChange={onThemeChange}
                density={density}
                onDensityChange={onDensityChange}
                defaultDetailLevel={defaultDetailLevel}
                onDefaultDetailLevelChange={onDefaultDetailLevelChange}
                defaultSplitMode={defaultSplitMode}
                onDefaultSplitModeChange={onDefaultSplitModeChange}
              />
            )}
            {!isAccountView && activeSection === "integrations" && (
              <IntegrationsSettingsPanel
                notionConnected={notionConnected}
                notionLoading={loading}
                notionDisconnecting={notionDisconnecting}
                onNotionToggle={handleNotionToggle}
                googleDocsConnected={googleDocsConnected}
                googleDocsLoading={loading}
                googleDocsDisconnecting={googleDocsDisconnecting}
                onGoogleDocsToggle={handleGoogleDocsToggle}
                obsidianEnabled={obsidianEnabled}
                onObsidianToggle={onObsidianEnabledChange}
                logseqEnabled={logseqEnabled}
                onLogseqToggle={onLogseqEnabledChange}
                disconnecting={disconnecting}
              />
            )}
            {!isAccountView && activeSection === "privacy" && <PrivacySettingsPanel onExportData={onExportData} />}
          </div>
        </div>

        {err && (
          <p className="settings-modal-error" role="alert">
            {err}
          </p>
        )}
      </div>
    </div>
  )
}
