import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFrameworks } from "../api";

const STATIC_FRAMEWORKS = [
    { id: "rosenshine",         icon: "🎓", name: "Classroom Instruction",       description: "Teaching quality against Rosenshine's 10 Principles" },
    { id: "interview_star",     icon: "🎯", name: "Interview Coaching (STAR)",   description: "Structured interview evaluation and candidate feedback" },
    { id: "meeting",            icon: "🤝", name: "Meeting Effectiveness",       description: "Participation, decision clarity, and action items" },
    { id: "sales_spin",         icon: "📞", name: "Sales Call (SPIN)",           description: "Discovery questioning, objection handling, next steps" },
    { id: "public_speaking",    icon: "🎤", name: "Public Speaking",             description: "Presentation structure, delivery, and engagement" },
    { id: "customer_service",   icon: "🎧", name: "Customer Service Call",       description: "Resolution effectiveness, empathy, and rapport" },
    { id: "counseling",         icon: "🧠", name: "Therapy / Counseling",        description: "Therapeutic alliance and reflective listening technique" },
    { id: "podcast",            icon: "🎙", name: "Podcast Episode",             description: "Hook, pacing, storytelling, and audience engagement" },
    { id: "language_speaking",  icon: "🌐", name: "Language Speaking Practice",  description: "CEFR-calibrated fluency, grammar, and pronunciation" },
];

export default function LandingPage() {
    const [frameworks, setFrameworks] = useState(STATIC_FRAMEWORKS);

    useEffect(() => {
        getFrameworks()
            .then(data => { if (data && data.length > 0) setFrameworks(data); })
            .catch(() => { /* keep static fallback */ });
    }, []);

    return (
        <div className="landing-page">

            {/* ── Hero ─────────────────────────────────────────────────────── */}
            <div className="landing-hero">
                <div className="landing-hero-copy">
                    <div className="section-eyebrow">AI Communication Coach</div>
                    <h1 className="landing-hero-headline">
                        Every conversation is a chance to grow.
                    </h1>
                    <p className="landing-hero-sub">
                        Upload any recording and receive evidence-backed coaching feedback
                        tied to specific moments in your transcript — built on proven
                        frameworks for interviews, meetings, sales calls, and presentations.
                    </p>
                    <div className="landing-cta-group">
                        <Link to="/signup" className="btn-primary">
                            Analyze a recording
                        </Link>
                        <Link to="/login" className="btn-secondary">
                            Log in
                        </Link>
                    </div>
                </div>

                <div className="landing-hero-visual">
                    <div className="evidence-demo-card">
                        <div className="evidence-demo-header">
                            <span className="evidence-demo-dim">D3 — Action Specificity</span>
                            <span className="evidence-demo-score">8.4 / 10</span>
                        </div>
                        <div className="evidence-demo-score-bar">
                            <div className="evidence-demo-score-fill" style={{ width: "84%" }} />
                        </div>
                        <div className="evidence-demo-item">
                            <div className="ts-badge">1:42</div>
                            <div className="evidence-content">
                                <span className="evidence-speaker">Speaker 0</span>
                                <span className="evidence-quote">
                                    "First I mapped all the dependencies across each team, then I scheduled daily syncs with each team lead to unblock the critical path."
                                </span>
                                <span className="evidence-note">
                                    Concrete sequential steps with clear ownership — strong STAR action evidence.
                                </span>
                            </div>
                        </div>
                        <div style={{ marginTop: "0.75rem" }} className="evidence-demo-item">
                            <div className="ts-badge">3:15</div>
                            <div className="evidence-content">
                                <span className="evidence-speaker">Speaker 0</span>
                                <span className="evidence-quote">
                                    "I created a shared tracking doc so everyone could see blockers in real time."
                                </span>
                                <span className="evidence-note">
                                    Specific tool decision with clear rationale — adds credibility to the action narrative.
                                </span>
                            </div>
                        </div>
                        <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", background: "rgba(80,70,229,0.05)", borderLeft: "3px solid var(--primary)", borderRadius: "0 var(--radius) var(--radius) 0" }}>
                            <p style={{ fontSize: "0.82rem", color: "var(--text-2)", lineHeight: 1.6 }}>
                                <strong style={{ color: "var(--primary)", fontSize: "0.68rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>Coaching suggestion</strong><br />
                                Add the reasoning behind each step — what tradeoffs did you weigh? This turns a strong answer into a standout one.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Trust bar ────────────────────────────────────────────────── */}
            <div className="trust-bar">
                <span className="trust-item">9 research-backed frameworks</span>
                <span className="trust-dot" />
                <span className="trust-item">Multi-speaker detection</span>
                <span className="trust-dot" />
                <span className="trust-item">Results in under 60 seconds</span>
                <span className="trust-dot" />
                <span className="trust-item">Evidence tied to exact timestamps</span>
            </div>

            {/* ── Problem section ──────────────────────────────────────────── */}
            <div className="landing-section">
                <div className="section-eyebrow">Built for the people who care about communication</div>
                <div className="three-col-grid">
                    <div className="feature-card">
                        <h3 className="feature-card-headline">Stop evaluating interviews on instinct.</h3>
                        <p className="feature-card-body">
                            Score every candidate on the same structured dimensions.
                            STAR method analysis with evidence drawn directly from the conversation.
                        </p>
                    </div>
                    <div className="feature-card">
                        <h3 className="feature-card-headline">Know exactly where your meetings break down.</h3>
                        <p className="feature-card-body">
                            Measure participation balance, decision clarity, and follow-through.
                            Every gap is tied to a specific moment in the recording.
                        </p>
                    </div>
                    <div className="feature-card">
                        <h3 className="feature-card-headline">Feedback without evidence is just opinion.</h3>
                        <p className="feature-card-body">
                            Every coaching observation cites the exact words and timestamp that support it.
                            No black box. No vague assessments.
                        </p>
                    </div>
                </div>
            </div>

            {/* ── How it works ─────────────────────────────────────────────── */}
            <div style={{ background: "var(--surface-2)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
                <div className="landing-section">
                    <div className="section-eyebrow">How it works</div>
                    <h2 className="section-headline">From recording to coaching report in 60 seconds.</h2>
                    <div className="steps-row">
                        <div className="step-item">
                            <div className="step-number">1</div>
                            <div className="step-title">Upload your recording</div>
                            <p className="step-body">
                                Any format: MP3, WAV, M4A. Up to 60 minutes.
                                Multi-speaker recordings are automatically diarized — each speaker is identified and tracked separately.
                            </p>
                        </div>
                        <div className="step-item">
                            <div className="step-number">2</div>
                            <div className="step-title">Select a coaching framework</div>
                            <p className="step-body">
                                Choose from 9 frameworks built on communication research — STAR interviews, SPIN sales,
                                meeting effectiveness, Rosenshine's teaching principles, and more.
                            </p>
                        </div>
                        <div className="step-item">
                            <div className="step-number">3</div>
                            <div className="step-title">Read your coaching report</div>
                            <p className="step-body">
                                Every dimension is scored. Every score is explained by a direct quote from your transcript,
                                linked to the exact moment it occurred. Not generic advice — specific, citable coaching.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Framework showcase ───────────────────────────────────────── */}
            <div className="landing-section">
                <div className="section-eyebrow">9 frameworks</div>
                <h2 className="section-headline">Built on real communication research.</h2>
                <div className="fw-showcase-grid">
                    {frameworks.map(fw => (
                        <div key={fw.id} className="fw-showcase-card">
                            <div className="fw-showcase-icon">{fw.icon}</div>
                            <div className="fw-showcase-name">{fw.name}</div>
                            <div className="fw-showcase-desc">{fw.description}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── Evidence advantage ───────────────────────────────────────── */}
            <div style={{ background: "var(--surface-2)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
                <div className="landing-section-narrow" style={{ textAlign: "center" }}>
                    <div className="section-eyebrow">What makes us different</div>
                    <h2 className="section-headline">The coach that shows its work.</h2>
                    <p style={{ fontSize: "1rem", color: "var(--text-2)", lineHeight: 1.75, maxWidth: "560px", margin: "0 auto 2.5rem" }}>
                        Every score comes with a direct quote from your transcript and the timestamp where it occurred.
                        Coaching you can act on immediately — and share with your team.
                    </p>
                    <div className="evidence-demo-card" style={{ maxWidth: "560px", margin: "0 auto", textAlign: "left" }}>
                        <div className="evidence-demo-header">
                            <span className="evidence-demo-dim">D6 — Confidence & Delivery</span>
                            <span className="evidence-demo-score">6.2 / 10</span>
                        </div>
                        <div className="evidence-demo-score-bar">
                            <div className="evidence-demo-score-fill" style={{ width: "62%", background: "var(--warning)" }} />
                        </div>
                        <div className="evidence-demo-item">
                            <div className="ts-badge">0:38</div>
                            <div className="evidence-content">
                                <span className="evidence-speaker">Speaker 0</span>
                                <span className="evidence-quote">
                                    "Um, so I guess what I would say is, like, I'm not totally sure but basically what happened was..."
                                </span>
                                <span className="evidence-note">
                                    5 filler words in a single sentence — signals uncertainty and undermines credibility from the opening.
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── CTA banner ───────────────────────────────────────────────── */}
            <div className="landing-cta-section">
                <h2>Start improving your conversations today.</h2>
                <p>Free to start. No credit card required.</p>
                <Link to="/signup" className="btn-primary-light">
                    Analyze a recording
                </Link>
            </div>

        </div>
    );
}
