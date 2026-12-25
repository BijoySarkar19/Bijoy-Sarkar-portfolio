"use client";

import Link from "next/link";
import { Save, Check, ExternalLink, RotateCcw } from "lucide-react";

export function AdminSaveBar({
  dirty = false,
  saving = false,
  label = "Save Changes",
  savedText = "Saved & synced with main page",
  onSave,
  onDiscard,
  submitFormId,
  showViewSite = true,
  lastSavedAt,
}: {
  dirty?: boolean;
  saving?: boolean;
  label?: string;
  savedText?: string;
  onSave?: () => void;
  onDiscard?: () => void;
  submitFormId?: string;
  showViewSite?: boolean;
  lastSavedAt?: string | null;
}) {
  return (
    <div
      className={`admin-save-bar ${dirty ? "is-dirty" : ""}`}
      role="region"
      aria-label="Save controls"
    >
      <div className="admin-save-bar-status">
        {saving ? (
          <>
            <span className="admin-save-dot is-saving" aria-hidden="true" />
            <span>Saving changes to live site…</span>
          </>
        ) : dirty ? (
          <>
            <span className="admin-save-dot is-dirty" aria-hidden="true" />
            <span>Unsaved changes — tap <strong>{label}</strong> to apply</span>
          </>
        ) : (
          <>
            <span className="admin-save-dot is-clean" aria-hidden="true" />
            <span>{lastSavedAt ? `${savedText} (${lastSavedAt})` : "All changes saved"}</span>
          </>
        )}
      </div>

      <div className="admin-save-bar-actions">
        {showViewSite && (
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="admin-small-button admin-save-view-btn"
            title="Open the main portfolio page in a new tab"
          >
            <span>View Main Page</span>
            <ExternalLink size={12} />
          </Link>
        )}

        {dirty && onDiscard && !saving && (
          <button
            type="button"
            className="admin-small-button"
            onClick={onDiscard}
          >
            <RotateCcw size={12} /> Discard
          </button>
        )}

        <button
          type={submitFormId ? "submit" : "button"}
          form={submitFormId}
          className="button admin-save-submit-btn"
          disabled={saving}
          onClick={submitFormId ? undefined : onSave}
        >
          {saving ? (
            <>
              <Check size={14} /> Saving…
            </>
          ) : (
            <>
              <Save size={14} /> {label}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
