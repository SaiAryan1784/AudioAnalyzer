/**
 * "Send a new verification link" button for signed-in, unverified users.
 */

import { useState } from "react";
import { resendVerification } from "../api";

export default function ResendVerification() {
    const [message, setMessage] = useState(null);
    const [sending, setSending] = useState(false);

    const handleClick = async () => {
        setSending(true);
        try {
            const data = await resendVerification();
            setMessage(data.message);
        } catch (err) {
            setMessage(err.message);
        } finally {
            setSending(false);
        }
    };

    return (
        <span>
            <button
                type="button"
                onClick={handleClick}
                disabled={sending}
                style={{ background: "none", border: "none", padding: 0, color: "inherit", textDecoration: "underline", cursor: "pointer" }}
            >
                {sending ? "Sending…" : "Send a new verification link"}
            </button>
            {message && <span role="status"> {message}</span>}
        </span>
    );
}
