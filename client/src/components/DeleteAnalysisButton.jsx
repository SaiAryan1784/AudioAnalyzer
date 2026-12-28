/**
 * Deletes one analysis after the user confirms.
 */

import { useState } from "react";
import { deleteJob } from "../api";

export default function DeleteAnalysisButton({ jobId, onDeleted }) {
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState(null);

    const handleClick = async () => {
        if (!window.confirm("Delete this analysis? This cannot be undone.")) return;
        setDeleting(true);
        setError(null);
        try {
            await deleteJob(jobId);
            onDeleted();
        } catch (err) {
            setError(err.message);
        } finally {
            setDeleting(false);
        }
    };

    return (
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            {error && <span role="alert" style={{ color: "var(--danger)", fontSize: "0.75rem" }}>{error}</span>}
            <button
                type="button"
                onClick={handleClick}
                disabled={deleting}
                style={{
                    background: "none",
                    border: "1px solid var(--danger)",
                    borderRadius: "8px",
                    color: "var(--danger)",
                    cursor: "pointer",
                    fontSize: "0.78rem",
                    padding: "0.35rem 0.75rem",
                }}
            >
                {deleting ? "Deleting…" : "Delete"}
            </button>
        </span>
    );
}
