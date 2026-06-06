import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export default function LoginPage() {
    const [email, setEmail]               = useState("");
    const [emailTouched, setEmailTouched] = useState(false);
    const [password, setPassword]         = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError]               = useState(null);
    const [loading, setLoading]           = useState(false);
    const { login, googleLogin }          = useAuth();
    const navigate                        = useNavigate();

    const emailValid = EMAIL_RE.test(email);
    const emailError = emailTouched && !emailValid && email.length > 0;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await login(email, password);
            navigate("/dashboard");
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

    return (
        <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen lg:overflow-hidden selection:bg-[#5046E5] selection:text-white" style={{ background: "#FAFAF8", color: "#1E1B3A", fontFamily: "var(--font-body)" }}>

            {/* ── Left Panel — indigo brand column ── */}
            <div className="hidden lg:flex flex-col w-[42%] relative overflow-hidden p-12 justify-between" style={{ background: "#5046E5", borderRight: "1px solid rgba(80,70,229,0.2)" }}>
                {/* Subtle noise */}
                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ opacity: 0.04, backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")` }}
                />
                {/* Soft inner glow */}
                <div className="absolute -right-24 -top-24 w-[400px] h-[400px] rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 70%)" }} />

                {/* Logo */}
                <div className="relative z-10 flex items-center gap-3">
                    <img src="/audianalyzer-favicon.svg" alt="AudioAnalyzer" className="w-[32px] h-[32px] rounded-[8px]" style={{ boxShadow: "0 0 0 1px rgba(255,255,255,0.2)" }} />
                    <span className="font-bold text-[20px] tracking-tight text-white" style={{ fontFamily: "var(--font-display)" }}>AudioAnalyzer</span>
                </div>

                {/* Spectrum animation */}
                <div className="absolute inset-x-0 bottom-0 h-[45%] flex items-end justify-center gap-1.5 px-8 overflow-hidden" style={{ opacity: 0.25 }}>
                    {[...Array(24)].map((_, i) => (
                        <div
                            key={i}
                            className="flex-1 rounded-t-[4px]"
                            style={{
                                background: "linear-gradient(to top, rgba(255,255,255,0.9), rgba(255,255,255,0.3))",
                                height: `${Math.random() * 80 + 20}%`,
                                animation: `spectrum-pulse ${1.5 + Math.random() * 2}s ease-in-out infinite alternate`,
                                animationDelay: `${i * 0.1}s`,
                            }}
                        />
                    ))}
                </div>

                <div className="relative z-10 flex flex-col gap-8 mt-4 max-w-sm">
                    <h2 className="font-bold text-[32px] md:text-[36px] leading-[1.1] tracking-tight text-white" style={{ fontFamily: "var(--font-display)" }}>
                        Every conversation is a chance to grow.
                    </h2>
                    <ul className="flex flex-col gap-4">
                        {[
                            "9 research-backed coaching frameworks",
                            "Evidence tied to exact transcript moments",
                            "Multi-speaker detection and diarization",
                            "Results in under 60 seconds",
                        ].map((text, idx) => (
                            <li key={idx} className="flex items-center gap-3 text-[14px]" style={{ color: "rgba(255,255,255,0.8)" }}>
                                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.7rem" }}>—</span>
                                <span>{text}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="relative z-10">
                    <p className="font-bold text-[13px] text-white tracking-tight" style={{ fontFamily: "var(--font-display)" }}>Trusted by educators, recruiters, and coaches</p>
                    <p className="text-[12px] mt-0.5" style={{ color: "rgba(255,255,255,0.5)" }}>Built on proven communication research frameworks</p>
                </div>
            </div>

            {/* ── Right Panel — form ── */}
            <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 relative min-h-screen lg:min-h-0 overflow-y-auto" style={{ background: "#FAFAF8" }}>
                <div className="lg:hidden absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-[300px] pointer-events-none" style={{ background: "radial-gradient(circle, rgba(80,70,229,0.06) 0%, transparent 70%)" }} />

                <div className="w-full max-w-[400px] mx-auto z-10 py-8 lg:py-0">
                    {/* Mobile logo */}
                    <div className="lg:hidden flex items-center justify-center gap-3 mb-10">
                        <img src="/audianalyzer-favicon.svg" alt="AudioAnalyzer" className="w-[36px] h-[36px] rounded-[10px]" />
                        <span className="font-bold text-[20px] tracking-tight" style={{ fontFamily: "var(--font-display)", color: "#1E1B3A" }}>AudioAnalyzer</span>
                    </div>

                    <div className="animate-[fade-in-up_0.6s_cubic-bezier(0.16,1,0.3,1)_forwards]">
                        <h1 className="font-extrabold text-[32px] md:text-[38px] tracking-tighter leading-[1] mb-2" style={{ fontFamily: "var(--font-display)", color: "#1E1B3A" }}>
                            Welcome back
                        </h1>
                        <p className="text-[15px] mb-8" style={{ color: "#9CA3AF" }}>
                            Enter your credentials to access your dashboard.
                        </p>

                        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                            {error && (
                                <div className="px-4 py-3 rounded-[12px] text-[13px] animate-shake" style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)", color: "#DC2626" }}>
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
                                        width={400}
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
                                {loading && (
                                    <div className="absolute inset-0 flex items-center justify-center z-20 rounded-[10px]" style={{ background: "rgba(250,250,248,0.85)" }}>
                                        <div className="w-4 h-4 rounded-full animate-spin" style={{ border: "2px solid #5046E5", borderTopColor: "transparent" }} />
                                    </div>
                                )}
                            </div>

                            {/* Divider */}
                            <div className="flex items-center gap-4 my-1">
                                <div className="flex-1 h-[1px]" style={{ background: "rgba(80,70,229,0.1)" }} />
                                <span className="text-[9px] uppercase tracking-[0.15em]" style={{ fontFamily: "var(--font-mono)", color: "#9CA3AF" }}>Or login with email</span>
                                <div className="flex-1 h-[1px]" style={{ background: "rgba(80,70,229,0.1)" }} />
                            </div>

                            {/* Email */}
                            <div className="flex flex-col gap-1.5">
                                <label className="font-semibold text-[10px] tracking-[0.1em] uppercase" style={{ fontFamily: "var(--font-body)", color: "#9CA3AF" }}>
                                    Email Address
                                </label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        onBlur={() => setEmailTouched(true)}
                                        placeholder="your@email.com"
                                        required
                                        disabled={loading}
                                        style={{
                                            width: "100%",
                                            background: "#FFFFFF",
                                            border: `1px solid ${emailError ? "rgba(220,38,38,0.5)" : emailTouched && emailValid ? "rgba(5,150,105,0.5)" : "rgba(80,70,229,0.15)"}`,
                                            borderRadius: "10px",
                                            padding: "12px 40px 12px 16px",
                                            fontFamily: "var(--font-body)",
                                            fontSize: "14px",
                                            color: "#1E1B3A",
                                            outline: "none",
                                            transition: "border-color 0.2s",
                                        }}
                                        onFocus={e => { if (!emailError) e.target.style.borderColor = "rgba(80,70,229,0.5)"; }}
                                        onBlurCapture={e => { e.target.style.borderColor = emailError ? "rgba(220,38,38,0.5)" : emailTouched && emailValid ? "rgba(5,150,105,0.5)" : "rgba(80,70,229,0.15)"; }}
                                    />
                                    {email.length > 0 && (
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[13px]" style={{ color: emailValid ? "#059669" : emailTouched ? "#DC2626" : "transparent" }}>
                                            {emailValid ? "✓" : emailTouched ? "✕" : ""}
                                        </div>
                                    )}
                                </div>
                                {emailError && <p className="text-[11px]" style={{ color: "#DC2626" }}>Please enter a valid email address.</p>}
                            </div>

                            {/* Password */}
                            <div className="flex flex-col gap-1.5">
                                <div className="flex justify-between items-center">
                                    <label className="font-semibold text-[10px] tracking-[0.1em] uppercase" style={{ fontFamily: "var(--font-body)", color: "#9CA3AF" }}>
                                        Password
                                    </label>
                                    <Link to="/forgot-password" className="text-[10px] uppercase tracking-wider font-semibold hover:underline" style={{ color: "#5046E5" }}>
                                        Forgot?
                                    </Link>
                                </div>
                                <div className="relative">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••••••"
                                        required
                                        disabled={loading}
                                        style={{
                                            width: "100%",
                                            background: "#FFFFFF",
                                            border: "1px solid rgba(80,70,229,0.15)",
                                            borderRadius: "10px",
                                            padding: "12px 44px 12px 16px",
                                            fontFamily: "var(--font-body)",
                                            fontSize: "14px",
                                            color: "#1E1B3A",
                                            outline: "none",
                                            transition: "border-color 0.2s",
                                        }}
                                        onFocus={e => e.target.style.borderColor = "rgba(80,70,229,0.5)"}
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
                            </div>

                            {/* Submit */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="group relative w-full h-[52px] mt-1 overflow-hidden rounded-[10px] transition-all duration-300 hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0"
                                style={{ background: "#5046E5" }}
                                onMouseEnter={e => { if (!loading) e.currentTarget.style.background = "#6358F2"; }}
                                onMouseLeave={e => e.currentTarget.style.background = "#5046E5"}
                            >
                                <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)" }} />
                                <span className="relative font-bold text-[15px] text-white" style={{ fontFamily: "var(--font-display)" }}>
                                    {loading ? "Authenticating…" : "Sign in to Dashboard"}
                                </span>
                            </button>
                        </form>

                        <p className="text-center mt-6 text-[14px]" style={{ color: "#9CA3AF" }}>
                            New here?{" "}
                            <Link to="/signup" className="font-semibold hover:underline underline-offset-4 decoration-2" style={{ color: "#5046E5" }}>
                                Create a free account
                            </Link>
                        </p>
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes spectrum-pulse {
                    0%   { transform: scaleY(0.4); }
                    100% { transform: scaleY(1.2); }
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
