import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext";

const STRENGTH_MAP = [
    null,
    { label: "Weak",   color: "#DC2626", bg: "rgba(220,38,38,0.15)"   },
    { label: "Fair",   color: "#D97706", bg: "rgba(217,119,6,0.15)"   },
    { label: "Strong", color: "#059669", bg: "rgba(5,150,105,0.15)"   },
];

function getPasswordStrength(pass) {
    if (!pass) return 0;
    let score = 0;
    if (pass.length >= 8)             score++;
    if (/[A-Z]/.test(pass))           score++;
    if (/[0-9]/.test(pass))           score++;
    if (/[^A-Za-z0-9]/.test(pass))    score++;
    return Math.min(score === 4 ? 3 : score === 3 ? 3 : score === 2 ? 2 : 1, 3);
}

function EyeIcon({ open }) {
    if (open) {
        return (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
            </svg>
        );
    }
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
    );
}

function Req({ met, label }) {
    return (
        <li className="flex items-center gap-1.5 transition-colors duration-300" style={{ color: met ? "#5046E5" : "#9CA3AF" }}>
            <span className="text-[11px]">{met ? "✓" : "○"}</span>
            <span className="text-[10px] uppercase tracking-wider" style={{ fontFamily: "var(--font-mono)" }}>{label}</span>
        </li>
    );
}

export default function SignupPage() {
    const [name, setName]                       = useState("");
    const [email, setEmail]                     = useState("");
    const [password, setPassword]               = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword]       = useState(false);
    const [showConfirm, setShowConfirm]         = useState(false);
    const [pwFocused, setPwFocused]             = useState(false);
    const [error, setError]                     = useState(null);
    const [loading, setLoading]                 = useState(false);
    const { signup, googleLogin }               = useAuth();
    const navigate                              = useNavigate();

    const strengthScore = getPasswordStrength(password);
    const strengthInfo  = STRENGTH_MAP[strengthScore] ?? STRENGTH_MAP[1];

    const reqs = {
        length:    password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        number:    /[0-9]/.test(password),
        special:   /[^A-Za-z0-9]/.test(password),
    };

    const confirmMismatch  = confirmPassword.length > 0 && password !== confirmPassword;
    const canSubmit        = password.length >= 8 && !confirmMismatch && !loading;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
        if (password !== confirmPassword) { setError("Passwords do not match."); return; }
        setError(null);
        setLoading(true);
        try {
            await signup(name, email, password);
            navigate("/verify-email");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSuccess = async (credentialResponse) => {
        setError(null);
        setLoading(true);
        try {
            await googleLogin(credentialResponse.credential);
            navigate("/dashboard");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const inputStyle = (extra = {}) => ({
        width: "100%",
        background: "#FFFFFF",
        border: "1px solid rgba(80,70,229,0.15)",
        borderRadius: "10px",
        padding: "10px 14px",
        fontFamily: "var(--font-body)",
        fontSize: "14px",
        color: "#1E1B3A",
        outline: "none",
        transition: "border-color 0.2s",
        ...extra,
    });

    return (
        <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen lg:overflow-hidden selection:bg-[#5046E5] selection:text-white" style={{ background: "#FAFAF8", color: "#1E1B3A", fontFamily: "var(--font-body)" }}>

            {/* ── Left Panel ── */}
            <div className="hidden lg:flex flex-col w-[42%] relative overflow-hidden p-12 justify-between" style={{ background: "#5046E5", borderRight: "1px solid rgba(80,70,229,0.2)" }}>
                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ opacity: 0.04, backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")` }}
                />
                <div className="absolute -right-24 -top-24 w-[400px] h-[400px] rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 70%)" }} />

                <div className="relative z-10 flex items-center gap-3">
                    <img src="/audianalyzer-favicon.svg" alt="AudioAnalyzer" className="w-[32px] h-[32px] rounded-[8px]" style={{ boxShadow: "0 0 0 1px rgba(255,255,255,0.2)" }} />
                    <span className="font-bold text-[20px] tracking-tight text-white" style={{ fontFamily: "var(--font-display)" }}>AudioAnalyzer</span>
                </div>

                {/* Spectrum animation */}
                <div className="absolute inset-x-0 bottom-0 h-[40%] flex items-end justify-center gap-1.5 px-8 overflow-hidden" style={{ opacity: 0.25 }}>
                    {[...Array(24)].map((_, i) => (
                        <div
                            key={i}
                            className="flex-1 rounded-t-[4px]"
                            style={{
                                background: "linear-gradient(to top, rgba(255,255,255,0.9), rgba(255,255,255,0.3))",
                                height: `${Math.random() * 80 + 20}%`,
                                animation: `spectrum-pulse ${1.8 + Math.random() * 1.5}s ease-in-out infinite alternate`,
                                animationDelay: `${i * 0.12}s`,
                            }}
                        />
                    ))}
                </div>

                <div className="relative z-10 flex flex-col gap-6 mt-4 max-w-sm">
                    <h2 className="font-bold text-[30px] md:text-[34px] leading-[1.1] tracking-tight text-white" style={{ fontFamily: "var(--font-display)" }}>
                        Start improving your conversations today.
                    </h2>
                    <ul className="flex flex-col gap-3">
                        {[
                            "Instant AI analysis on any recording",
                            "Your audio is never stored after analysis",
                            "Track your progress over time",
                        ].map((text, idx) => (
                            <li key={idx} className="flex items-center gap-3 text-[14px]" style={{ color: "rgba(255,255,255,0.8)" }}>
                                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.7rem" }}>—</span>
                                <span>{text}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="relative z-10 flex items-center gap-2">
                    <div className="h-[1px] w-8" style={{ background: "rgba(255,255,255,0.4)" }} />
                    <p className="font-bold text-[11px] text-white tracking-widest uppercase" style={{ fontFamily: "var(--font-display)" }}>Free to start — no credit card required</p>
                </div>
            </div>

            {/* ── Right Panel ── */}
            <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 relative min-h-screen lg:min-h-0 overflow-y-auto" style={{ background: "#FAFAF8" }}>
                <div className="w-full max-w-[440px] mx-auto z-10 py-8 lg:py-0">
                    <div className="animate-[fade-in-up_0.6s_cubic-bezier(0.16,1,0.3,1)_forwards]">
                        {/* Mobile logo */}
                        <div className="lg:hidden flex items-center justify-center gap-3 mb-6">
                            <img src="/audianalyzer-favicon.svg" alt="AudioAnalyzer" className="w-[36px] h-[36px] rounded-[10px]" />
                            <span className="font-bold text-[20px] tracking-tight" style={{ fontFamily: "var(--font-display)", color: "#1E1B3A" }}>AudioAnalyzer</span>
                        </div>

                        <h1 className="font-extrabold text-[32px] md:text-[38px] tracking-tighter leading-[1] mb-1" style={{ fontFamily: "var(--font-display)", color: "#1E1B3A" }}>
                            Create account
                        </h1>
                        <p className="text-[15px] mb-6" style={{ color: "#9CA3AF" }}>
                            Build your profile and start analyzing today.
                        </p>

                        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                            {error && (
                                <div className="px-4 py-2.5 rounded-[10px] text-[13px] animate-shake" style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)", color: "#DC2626" }}>
                                    {error}
                                </div>
                            )}

                            {/* Google button */}
                            <div className="relative w-full h-[48px] group hover:-translate-y-[1px] active:translate-y-0 transition-all duration-300">
                                <div className="absolute inset-0 rounded-[10px] pointer-events-none transition-all duration-300" style={{ background: "rgba(80,70,229,0.04)", border: "1px solid rgba(80,70,229,0.15)" }} />
                                <div className="relative z-10 pointer-events-auto h-full w-full overflow-hidden" style={{ opacity: 0.01 }}>
                                    <GoogleLogin
                                        onSuccess={handleGoogleSuccess}
                                        onError={() => setError("Google Sign-In failed.")}
                                        theme="outline"
                                        text="continue_with"
                                        width={440}
                                    />
                                </div>
                                <div className="absolute inset-0 flex items-center justify-center gap-3 pointer-events-none">
                                    <svg width="18" height="18" viewBox="0 0 24 24">
                                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                    </svg>
                                    <span className="font-medium text-[14px]" style={{ fontFamily: "var(--font-body)", color: "#1E1B3A" }}>Continue with Google</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 my-0.5">
                                <div className="flex-1 h-[1px]" style={{ background: "rgba(80,70,229,0.1)" }} />
                                <span className="text-[9px] uppercase tracking-[0.15em]" style={{ fontFamily: "var(--font-mono)", color: "#9CA3AF" }}>Or sign up with email</span>
                                <div className="flex-1 h-[1px]" style={{ background: "rgba(80,70,229,0.1)" }} />
                            </div>

                            {/* Name + Email */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="flex flex-col gap-1.5">
                                    <label className="font-semibold text-[10px] tracking-[0.1em] uppercase" style={{ fontFamily: "var(--font-body)", color: "#9CA3AF" }}>Full Name</label>
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Your name"
                                        required
                                        disabled={loading}
                                        style={inputStyle()}
                                        onFocus={e => e.target.style.borderColor = "rgba(80,70,229,0.5)"}
                                        onBlur={e => e.target.style.borderColor = "rgba(80,70,229,0.15)"}
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="font-semibold text-[10px] tracking-[0.1em] uppercase" style={{ fontFamily: "var(--font-body)", color: "#9CA3AF" }}>Email Address</label>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="your@email.com"
                                        required
                                        disabled={loading}
                                        style={inputStyle()}
                                        onFocus={e => e.target.style.borderColor = "rgba(80,70,229,0.5)"}
                                        onBlur={e => e.target.style.borderColor = "rgba(80,70,229,0.15)"}
                                    />
                                </div>
                            </div>

                            {/* Password */}
                            <div className="flex flex-col gap-1.5">
                                <label className="font-semibold text-[10px] tracking-[0.1em] uppercase" style={{ fontFamily: "var(--font-body)", color: "#9CA3AF" }}>Choose Password</label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        onFocus={() => setPwFocused(true)}
                                        onBlur={() => setPwFocused(false)}
                                        placeholder="••••••••••••"
                                        required
                                        disabled={loading}
                                        style={inputStyle({ padding: "12px 44px 12px 16px", fontSize: "15px" })}
                                        onFocusCapture={e => e.target.style.borderColor = "rgba(80,70,229,0.5)"}
                                        onBlurCapture={e => e.target.style.borderColor = "rgba(80,70,229,0.15)"}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((v) => !v)}
                                        tabIndex={-1}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors duration-200 focus:outline-none"
                                        style={{ color: "#9CA3AF" }}
                                        onMouseEnter={e => e.currentTarget.style.color = "#5046E5"}
                                        onMouseLeave={e => e.currentTarget.style.color = "#9CA3AF"}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        <EyeIcon open={showPassword} />
                                    </button>
                                </div>

                                {/* Strength bar */}
                                {password && (
                                    <div className="mt-1">
                                        <div className="flex gap-1 h-[3px] w-full">
                                            {[1, 2, 3].map((step) => (
                                                <div
                                                    key={step}
                                                    className="flex-1 rounded-full transition-all duration-500"
                                                    style={{ backgroundColor: strengthScore >= step ? strengthInfo.color : "rgba(80,70,229,0.1)" }}
                                                />
                                            ))}
                                        </div>
                                        <div className="flex justify-between mt-1.5">
                                            <p className="text-[9px] uppercase tracking-widest" style={{ fontFamily: "var(--font-mono)", color: strengthInfo.color }}>
                                                {strengthInfo.label}
                                            </p>
                                            <p className="text-[9px] uppercase tracking-widest" style={{ fontFamily: "var(--font-mono)", color: "#9CA3AF" }}>Min 8 chars</p>
                                        </div>
                                    </div>
                                )}

                                {(pwFocused || password.length > 0) && (
                                    <ul className="flex flex-col gap-1 mt-1 px-1">
                                        <Req met={reqs.length}    label="At least 8 characters" />
                                        <Req met={reqs.uppercase} label="One uppercase letter" />
                                        <Req met={reqs.number}    label="One number" />
                                        <Req met={reqs.special}   label="One special character" />
                                    </ul>
                                )}
                            </div>

                            {/* Confirm Password */}
                            <div className="flex flex-col gap-1.5">
                                <label className="font-semibold text-[10px] tracking-[0.1em] uppercase" style={{ fontFamily: "var(--font-body)", color: "#9CA3AF" }}>Confirm Password</label>
                                <div className="relative">
                                    <input
                                        type={showConfirm ? "text" : "password"}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="••••••••••••"
                                        required
                                        disabled={loading}
                                        style={inputStyle({
                                            padding: "12px 44px 12px 16px",
                                            fontSize: "15px",
                                            borderColor: confirmMismatch ? "rgba(220,38,38,0.5)" : "rgba(80,70,229,0.15)",
                                        })}
                                        onFocusCapture={e => e.target.style.borderColor = confirmMismatch ? "rgba(220,38,38,0.6)" : "rgba(80,70,229,0.5)"}
                                        onBlurCapture={e => e.target.style.borderColor = confirmMismatch ? "rgba(220,38,38,0.5)" : "rgba(80,70,229,0.15)"}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirm((v) => !v)}
                                        tabIndex={-1}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors duration-200 focus:outline-none"
                                        style={{ color: "#9CA3AF" }}
                                        onMouseEnter={e => e.currentTarget.style.color = "#5046E5"}
                                        onMouseLeave={e => e.currentTarget.style.color = "#9CA3AF"}
                                        aria-label={showConfirm ? "Hide password" : "Show password"}
                                    >
                                        <EyeIcon open={showConfirm} />
                                    </button>
                                </div>
                                {confirmMismatch && <p className="text-[11px]" style={{ color: "#DC2626" }}>Passwords don't match.</p>}
                                {confirmPassword.length > 0 && !confirmMismatch && <p className="text-[11px]" style={{ color: "#059669" }}>Passwords match</p>}
                            </div>

                            <button
                                type="submit"
                                disabled={!canSubmit}
                                className="relative w-full h-[52px] mt-2 overflow-hidden rounded-[10px] transition-all duration-300 hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0"
                                style={{ background: "#5046E5" }}
                                onMouseEnter={e => { if (canSubmit) e.currentTarget.style.background = "#6358F2"; }}
                                onMouseLeave={e => e.currentTarget.style.background = "#5046E5"}
                            >
                                <span className="font-bold text-[15px] text-white" style={{ fontFamily: "var(--font-display)" }}>
                                    {loading ? "Creating account…" : "Create free account"}
                                </span>
                            </button>
                        </form>

                        <p className="text-center mt-6 text-[14px]" style={{ color: "#9CA3AF" }}>
                            Already have an account?{" "}
                            <Link to="/login" className="font-semibold hover:underline underline-offset-4 decoration-2" style={{ color: "#5046E5" }}>
                                Sign in
                            </Link>
                        </p>
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes spectrum-pulse {
                    0%   { transform: scaleY(0.4); }
                    100% { transform: scaleY(1.3); }
                }
                @keyframes fade-in-up {
                    0%   { opacity: 0; transform: translateY(30px); }
                    100% { opacity: 1; transform: translateY(0); }
                }
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    25%      { transform: translateX(-4px); }
                    75%      { transform: translateX(4px); }
                }
                .animate-shake { animation: shake 0.4s ease-in-out; }
                input::placeholder { color: #9CA3AF; }
            `}</style>
        </div>
    );
}
