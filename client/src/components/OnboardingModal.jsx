/**
 * OnboardingModal — 3-step first-run experience.
 * Step 1: Role selection
 * Step 2: Sample analysis preview
 * Step 3: CTA to upload first file
 *
 * Shown once on first login. Dismissed by calling completeOnboarding() API.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { completeOnboarding } from "../api";
import { useAuth } from "../context/AuthContext";

const ROLES = [
    { icon: "🎓", label: "Teacher / Educator",    fw: "rosenshine" },
    { icon: "📞", label: "Sales Professional",     fw: "sales_spin" },
    { icon: "🎯", label: "Interviewer / Recruiter", fw: "interview_star" },
    { icon: "🤝", label: "Meeting Facilitator",    fw: "meeting" },
    { icon: "🎤", label: "Public Speaker",         fw: "public_speaking" },
    { icon: "✨", label: "Other / Exploring",      fw: null },
];

const SAMPLE_SCORES = [
    { label: "Engagement",  score: 8.2 },
    { label: "Clarity",     score: 7.5 },
    { label: "Structure",   score: 9.1 },
    { label: "Questioning", score: 6.8 },
];

export default function OnboardingModal({ onClose }) {
    const [step, setStep]     = useState(0);  // 0, 1, 2
    const [role, setRole]     = useState(null);
    const [closing, setClosing] = useState(false);
    const navigate             = useNavigate();
    const { setUser }          = useAuth();

    const dismiss = async (goToUpload = false, fw = null) => {
        setClosing(true);
        try {
            await completeOnboarding();
            setUser(prev => prev ? { ...prev, onboarding_completed: true } : null);
        } catch { /* non-critical */ }
        onClose();
        if (goToUpload && fw) navigate(`/upload?framework=${fw}`);
        else if (goToUpload) navigate("/dashboard");
    };

    return (
        <div
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-300 ${closing ? "opacity-0" : "opacity-100"}`}
            style={{ background: "rgba(30,27,58,0.5)", backdropFilter: "blur(8px)" }}
        >
            <div
                className={`relative w-full max-w-[520px] rounded-[24px] overflow-hidden shadow-2xl transition-transform duration-300 ${closing ? "scale-95" : "scale-100"}`}
                style={{
                    background: "#FFFFFF",
                    border: "1px solid rgba(80,70,229,0.15)",
                    animation: "modal-in 0.4s cubic-bezier(0.16,1,0.3,1) forwards",
                }}
            >
                {/* Skip button */}
                <button
                    onClick={() => dismiss()}
                    className="absolute top-4 right-4 text-[12px] uppercase tracking-widest font-mono transition-colors z-10"
                    style={{ color: "#9CA3AF" }}
                    onMouseEnter={e => e.currentTarget.style.color = "#4B5563"}
                    onMouseLeave={e => e.currentTarget.style.color = "#9CA3AF"}
                >
                    Skip
                </button>

                {/* Progress dots */}
                <div className="flex items-center justify-center gap-2 pt-6 pb-2">
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className="rounded-full transition-all duration-300"
                            style={{
                                width:  i === step ? "20px" : "6px",
                                height: "6px",
                                background: i === step ? "#5046E5" : "rgba(80,70,229,0.15)",
                            }}
                        />
                    ))}
                </div>

                {/* ── Step 0: Role selection ── */}
                {step === 0 && (
                    <div className="p-8">
                        <h2 className="font-display font-bold text-[24px] mb-1 tracking-tight" style={{ color: "#1E1B3A" }}>
                            What best describes you?
                        </h2>
                        <p className="text-[14px] mb-6" style={{ color: "#9CA3AF" }}>
                            We'll highlight the most relevant framework for your first analysis.
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                            {ROLES.map((r) => (
                                <button
                                    key={r.label}
                                    onClick={() => setRole(r)}
                                    className="flex items-center gap-3 px-4 py-3 rounded-[12px] border text-left transition-all duration-200"
                                    style={{
                                        background:   role?.label === r.label ? "rgba(80,70,229,0.08)" : "rgba(80,70,229,0.03)",
                                        borderColor:  role?.label === r.label ? "rgba(80,70,229,0.4)"  : "rgba(80,70,229,0.12)",
                                        color:        role?.label === r.label ? "#5046E5" : "#1E1B3A",
                                    }}
                                >
                                    <span className="text-[20px]">{r.icon}</span>
                                    <span className="text-[13px] font-medium leading-tight">{r.label}</span>
                                </button>
                            ))}
                        </div>
                        <button
                            onClick={() => setStep(1)}
                            disabled={!role}
                            className="w-full mt-5 h-[48px] rounded-[12px] font-display font-bold text-[14px] transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
                            style={{ background: role ? "#5046E5" : "rgba(80,70,229,0.3)", color: "#FFFFFF" }}
                        >
                            Continue →
                        </button>
                    </div>
                )}

                {/* ── Step 1: Sample preview ── */}
                {step === 1 && (
                    <div className="p-8">
                        <h2 className="font-display font-bold text-[24px] mb-1 tracking-tight" style={{ color: "#1E1B3A" }}>
                            Here's what your analysis looks like
                        </h2>
                        <p className="text-[14px] mb-6" style={{ color: "#9CA3AF" }}>
                            Each recording gets a radar chart, per-dimension scores, evidence from the transcript, and coaching suggestions.
                        </p>

                        {/* Mini sample result card */}
                        <div className="rounded-[16px] p-5 mb-5" style={{ background: "#F5F3EF", border: "1px solid rgba(80,70,229,0.1)" }}>
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-[13px]" style={{ color: "#9CA3AF" }}>Overall Score</span>
                                <span className="font-display font-bold text-[22px]" style={{ color: "#5046E5" }}>
                                    7.9<span className="text-[14px]" style={{ color: "#9CA3AF" }}>/10</span>
                                </span>
                            </div>
                            <div className="flex flex-col gap-2.5">
                                {SAMPLE_SCORES.map((s) => (
                                    <div key={s.label} className="flex items-center gap-3">
                                        <span className="text-[12px] w-[90px] shrink-0" style={{ color: "#9CA3AF" }}>{s.label}</span>
                                        <div className="flex-1 h-[4px] rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.06)" }}>
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${s.score * 10}%`,
                                                    background: s.score >= 7 ? "#5046E5" : s.score >= 5 ? "#D97706" : "#DC2626",
                                                }}
                                            />
                                        </div>
                                        <span className="text-[12px] font-mono w-[30px] text-right" style={{ color: "#1E1B3A" }}>{s.score}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4 pt-4" style={{ borderTop: "1px solid rgba(80,70,229,0.1)" }}>
                                <p className="text-[11px] italic" style={{ color: "#9CA3AF" }}>
                                    "Try increasing wait time after questions — students need 3–5 seconds to formulate responses."
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setStep(0)}
                                className="flex-1 h-[44px] rounded-[12px] text-[14px] transition-all"
                                style={{ border: "1px solid rgba(80,70,229,0.15)", color: "#9CA3AF" }}
                                onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(80,70,229,0.4)"; e.currentTarget.style.color = "#5046E5"; }}
                                onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(80,70,229,0.15)"; e.currentTarget.style.color = "#9CA3AF"; }}
                            >
                                ← Back
                            </button>
                            <button
                                onClick={() => setStep(2)}
                                className="flex-1 h-[44px] rounded-[12px] font-display font-bold text-[14px] transition-colors"
                                style={{ background: "#5046E5", color: "#FFFFFF" }}
                                onMouseEnter={e => e.currentTarget.style.background = "#6358F2"}
                                onMouseLeave={e => e.currentTarget.style.background = "#5046E5"}
                            >
                                Looks great →
                            </button>
                        </div>
                    </div>
                )}

                {/* ── Step 2: CTA ── */}
                {step === 2 && (
                    <div className="p-8 text-center">
                        <div className="text-[52px] mb-4">🎙</div>
                        <h2 className="font-display font-bold text-[24px] mb-2 tracking-tight" style={{ color: "#1E1B3A" }}>
                            Ready to analyze your first recording?
                        </h2>
                        <p className="text-[14px] mb-6 leading-relaxed" style={{ color: "#9CA3AF" }}>
                            Upload any audio file (MP3, WAV, M4A) and get a full AI analysis in under 60 seconds.
                            {role && <> We've picked <strong style={{ color: "#1E1B3A" }}>{role.label}</strong> as your starting framework.</>}
                        </p>

                        <button
                            onClick={() => dismiss(true, role?.fw)}
                            className="w-full h-[52px] rounded-[12px] font-display font-bold text-[15px] transition-colors mb-3"
                            style={{ background: "#5046E5", color: "#FFFFFF" }}
                            onMouseEnter={e => e.currentTarget.style.background = "#6358F2"}
                            onMouseLeave={e => e.currentTarget.style.background = "#5046E5"}
                        >
                            {role?.fw ? `Upload & Analyze (${role.label})` : "Choose Framework & Upload"}
                        </button>
                        <button
                            onClick={() => dismiss()}
                            className="w-full h-[40px] rounded-[12px] text-[13px] transition-colors"
                            style={{ color: "#9CA3AF" }}
                            onMouseEnter={e => e.currentTarget.style.color = "#4B5563"}
                            onMouseLeave={e => e.currentTarget.style.color = "#9CA3AF"}
                        >
                            I'll explore on my own
                        </button>
                    </div>
                )}
            </div>

            <style>{`
                @keyframes modal-in {
                    0%   { opacity: 0; transform: scale(0.94) translateY(12px); }
                    100% { opacity: 1; transform: scale(1) translateY(0); }
                }
            `}</style>
        </div>
    );
}
