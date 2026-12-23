"use client";

import "./landing.css";

import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Play,
  ShieldCheck,
  Activity,
  Sparkles,
  Database,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";

const IntelligenceScene = dynamic(
  () => import("./IntelligenceScene"),
  {
    ssr: false,
    loading: () => (
      <div className="ds-scene-loading">
        Loading data intelligence...
      </div>
    ),
  }
);

const features = [
  {
    number: "01",
    icon: Activity,
    title: "Advanced Analytics",
    description:
      "Understand your datasets through detailed profiling, statistics and visual insights.",
  },
  {
    number: "02",
    icon: ShieldCheck,
    title: "Anomaly Detection",
    description:
      "Identify unusual patterns and potential data issues before they affect decisions.",
  },
  {
    number: "03",
    icon: Sparkles,
    title: "Smart Recommendations",
    description:
      "Discover actionable recommendations to improve the reliability of your data.",
  },
  {
    number: "04",
    icon: Database,
    title: "Secure Processing",
    description:
      "Analyze datasets directly in your browser without uploading them to a remote server.",
  },
];

export default function LandingPage({
  onExplore,
}: {
  onExplore: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const explore = () => {
    setMenuOpen(false);
    onExplore();
  };

  return (
    <main className="ds-landing">
      <header className="ds-navbar">
        <a href="#" className="ds-brand">
          <span className="ds-brand-mark">D</span>
          <span>
            DataSentry<span className="ds-brand-dot">.</span>
          </span>
        </a>

        <nav className={`ds-nav-links ${menuOpen ? "open" : ""}`}>
          {["Product", "Solutions", "Resources", "Platform", "About"].map(
            (item) => (
              <a
                key={item}
                href={`#${item.toLowerCase()}`}
                onClick={() => setMenuOpen(false)}
              >
                {item}
              </a>
            )
          )}
        </nav>

        <div className="ds-nav-actions">
          <button className="ds-signin" onClick={explore}>
            Sign In
          </button>

          <button className="ds-get-started" onClick={explore}>
            Get Started <ArrowRight size={15} />
          </button>
        </div>

        <button
          className="ds-menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>

      <section className="ds-hero" id="product">
        <div className="ds-hero-content">
          <motion.div
            className="ds-eyebrow"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <span className="ds-eyebrow-dot" />
            NEXT-GEN DATA INTELLIGENCE PLATFORM
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 35 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.12 }}
          >
            Transform Data
            <br />
            into <span>Trusted</span>
            <br />
            Intelligence.
          </motion.h1>

          <motion.p
            className="ds-hero-description"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.25 }}
          >
            Detect anomalies, ensure data quality, and uncover valuable
            insights with intelligent data analysis.
          </motion.p>

          <motion.div
            className="ds-hero-buttons"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.38 }}
          >
            <button className="ds-primary-button" onClick={explore}>
              Explore Platform <ArrowRight size={17} />
            </button>

            <button
              className="ds-demo-button"
              onClick={() =>
                document
                  .getElementById("intelligence")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <span>
                <Play size={14} fill="currentColor" />
              </span>
              Watch Demo
            </button>
          </motion.div>

          <motion.div
            className="ds-built-for"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            <div className="ds-built-line" />
            <span>BUILT FOR MODERN DATA TEAMS</span>
          </motion.div>

          <div className="ds-word-strip">
            <span>DATA</span>
            <i />
            <span>ANALYTICS</span>
            <i />
            <span>INTELLIGENCE</span>
            <i />
            <span>QUALITY</span>
          </div>
        </div>

        <motion.div
          className="ds-hero-visual"
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, delay: 0.2 }}
        >
          <div className="ds-visual-glow" />

          <div className="ds-scene">
            <IntelligenceScene />
          </div>

          <motion.div
            className="ds-floating-card ds-quality-card"
            animate={{ y: [0, -9, 0] }}
            transition={{ duration: 5, repeat: Infinity }}
          >
            <div className="ds-card-heading">
              <span>Data Quality</span>
              <span className="ds-status-dot" />
            </div>

            <div className="ds-quality-number">98.7%</div>

            <div className="ds-quality-line">
              <span style={{ width: "98.7%" }} />
            </div>

            <div className="ds-quality-footer">
              Excellent data health
            </div>
          </motion.div>

          <motion.div
            className="ds-floating-card ds-anomaly-card"
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 5.5, repeat: Infinity }}
          >
            <div className="ds-card-heading">
              Anomaly Detection
            </div>

            <div className="ds-anomaly-content">
              <span className="ds-anomaly-icon">!</span>
              <div>
                <strong>2 potential issues</strong>
                <small>Requires attention</small>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="ds-floating-card ds-insight-card"
            animate={{ y: [0, -7, 0] }}
            transition={{ duration: 4.8, repeat: Infinity }}
          >
            <div className="ds-card-heading">Data Insights</div>
            <div className="ds-insight-number">+42%</div>
            <small>Data confidence</small>

            <div className="ds-mini-bars">
              {[35, 48, 40, 65, 55, 78, 70, 95].map(
                (height, index) => (
                  <span
                    key={index}
                    style={{ height: `${height}%` }}
                  />
                )
              )}
            </div>
          </motion.div>

          <motion.div
            className="ds-floating-card ds-record-card"
            animate={{ y: [0, 7, 0] }}
            transition={{ duration: 5.2, repeat: Infinity }}
          >
            <div className="ds-record-icon">
              <Database size={17} />
            </div>

            <div>
              <small>Dataset Overview</small>
              <strong>12.4M</strong>
              <small>Records analyzed</small>
            </div>
          </motion.div>
        </motion.div>

        <div className="ds-hero-bottom">
          <span>01 / DATA INTELLIGENCE</span>
          <span>SCROLL TO EXPLORE ↓</span>
        </div>
      </section>

      <section
        className="ds-intelligence-section"
        id="intelligence"
      >
        <div className="ds-section-label">
          <span>01</span> &nbsp; INTELLIGENCE IN MOTION
        </div>

        <div className="ds-intelligence-heading">
          <h2>
            Data has a story.
            <br />
            <span>Discover what it tells.</span>
          </h2>

          <p>
            Go beyond the basics with powerful data insights.
            Turn complex datasets into information you can understand
            and act on.
          </p>
        </div>

        <div className="ds-feature-grid" id="solutions">
          {features.map((feature, index) => {
            const Icon = feature.icon;

            return (
              <motion.article
                className="ds-feature-card"
                key={feature.number}
                initial={{ opacity: 0, y: 35 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.6,
                  delay: index * 0.12,
                }}
              >
                <div className="ds-feature-top">
                  <span>{feature.number}</span>
                  <Icon size={22} strokeWidth={1.5} />
                </div>

                <h3>{feature.title}</h3>
                <p>{feature.description}</p>

                <div className="ds-feature-arrow">
                  <ArrowRight size={18} />
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      <section className="ds-cta-section" id="platform">
        <div className="ds-cta-inner">
          <div className="ds-section-label">
            <span>02</span> &nbsp; YOUR DATA. YOUR INTELLIGENCE.
          </div>

          <h2>
            Make every dataset
            <br />
            <span>count.</span>
          </h2>

          <p>
            Bring your data into focus. Discover issues, understand
            patterns, and build confidence in every analysis.
          </p>

          <button
            className="ds-primary-button"
            onClick={explore}
          >
            Explore DataSentry <ArrowRight size={17} />
          </button>
        </div>
      </section>

      <footer className="ds-footer" id="about">
        <a href="#" className="ds-brand">
          <span className="ds-brand-mark">D</span>
          <span>
            DataSentry<span className="ds-brand-dot">.</span>
          </span>
        </a>

        <div className="ds-footer-center">
          DATA SENTRY &nbsp; • &nbsp; ANALYZE &nbsp; • &nbsp; DETECT
          &nbsp; • &nbsp; TRANSFORM
        </div>

        <span className="ds-footer-copy">
          © 2026 DataSentry
        </span>
      </footer>
    </main>
  );
}