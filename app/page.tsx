'use client';

import React, { useState, useEffect } from 'react';

interface MXRecord {
  exchange: string;
  priority: number;
}

interface SMTPCheck {
  success: boolean;
  code: string;
  message: string;
}

interface VerificationResult {
  email: string;
  isValidSyntax: boolean;
  isDisposable: boolean;
  isFreeProvider: boolean;
  isRoleBased: boolean;
  hasMxRecords: boolean;
  mxRecords: MXRecord[];
  smtpCheck: SMTPCheck;
  status: 'deliverable' | 'risky' | 'undeliverable';
  message: string;
  timestamp?: string; // added client-side
}

interface GlobalStats {
  total: number;
  deliverable: number;
  undeliverable: number;
  risky: number;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function Home() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<VerificationResult[]>([]);
  const [stats, setStats] = useState<GlobalStats>({ total: 0, deliverable: 0, undeliverable: 0, risky: 0 });

  // Load history from localStorage and fetch global stats on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('apex_verifier_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('Failed to parse verification history from localStorage');
      }
    }
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/stats`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (err) {
      console.error('Error fetching global stats:', err);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.trim()) return;

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(`${API_BASE}/api/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Something went wrong while verifying.');
      }

      const data: VerificationResult = await response.json();
      const verifiedResult = { ...data, timestamp: new Date().toISOString() };

      setResult(verifiedResult);
      setEmail('');

      // Save to history list
      setHistory(prev => {
        // Prevent duplicates in history, move latest to top
        const filtered = prev.filter(item => item.email.toLowerCase() !== data.email.toLowerCase());
        const updated = [verifiedResult, ...filtered].slice(0, 15); // Limit to 15 items
        localStorage.setItem('apex_verifier_history', JSON.stringify(updated));
        return updated;
      });

      // Refresh Stats
      fetchStats();
    } catch (err: any) {
      setError(err.message || 'Could not connect to verification server.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectHistory = (item: VerificationResult) => {
    setResult(item);
    setError(null);
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem('apex_verifier_history');
  };

  const getStatusBadgeClass = (status: string) => {
    if (status === 'deliverable') return 'badge badge-deliverable';
    if (status === 'risky') return 'badge badge-risky';
    return 'badge badge-undeliverable';
  };

  const formatPercentage = (numerator: number, denominator: number) => {
    if (!denominator) return '0%';
    return `${Math.round((numerator / denominator) * 100)}%`;
  };

  return (
    <div className="main-wrapper">
      {/* Header section */}
      <header className="header-container">
        <h1 className="logo-glow">Apex Verifier</h1>
        <p className="header-subtitle">
          Secure, ultra-fast public email validation. Verify syntax, MX mail servers,
          disposable email hosts, and mailbox delivery checks.
        </p>
      </header>

      {/* Main Grid */}
      <main className="dashboard-grid">
        
        {/* Left Side: Form and Active Result */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Input Card */}
          <div className="glass-panel verifier-card">
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Verify Address</h2>
            <form onSubmit={handleVerify} className="input-group">
              <input
                type="text"
                placeholder="Enter email address (e.g. hello@domain.com)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                className="input-field"
              />
              <button type="submit" disabled={isLoading || !email.trim()} className="verify-button">
                {isLoading ? (
                  <>
                    <span className="loading-spinner"></span>
                    <span>Verifying...</span>
                  </>
                ) : (
                  <span>Verify</span>
                )}
              </button>
            </form>

            {error && (
              <div 
                className="fade-in" 
                style={{ 
                  color: 'var(--status-error)', 
                  background: 'var(--status-error-bg)',
                  border: '1px solid var(--status-error-border)',
                  padding: '1rem',
                  borderRadius: '10px',
                  fontSize: '0.9rem'
                }}
              >
                {error}
              </div>
            )}
          </div>

          {/* Verification Report Card */}
          {result && (
            <div className="glass-panel verifier-card fade-in">
              <div className="result-header">
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.05em' }}>
                    Verification Result
                  </div>
                  <h3 className="result-email">{result.email}</h3>
                </div>
                <span className={getStatusBadgeClass(result.status)}>
                  {result.status}
                </span>
              </div>

              {/* Status explanation */}
              <div className={`result-message-box ${result.status}`}>
                {result.message}
              </div>

              {/* Breakdown Grid */}
              <div className="metrics-grid">
                
                {/* Syntax */}
                <div className="metric-item">
                  <span className="metric-label">Format Syntax</span>
                  <div className="metric-value">
                    <span className={`dot ${result.isValidSyntax ? 'dot-green' : 'dot-red'}`}></span>
                    {result.isValidSyntax ? 'Valid Syntax' : 'Invalid Syntax'}
                  </div>
                </div>

                {/* MX DNS */}
                <div className="metric-item">
                  <span className="metric-label">MX Mail Servers</span>
                  <div className="metric-value">
                    <span className={`dot ${result.hasMxRecords ? 'dot-green' : 'dot-red'}`}></span>
                    {result.hasMxRecords 
                      ? `Resolved (${result.mxRecords[0]?.exchange || 'active'})` 
                      : 'No MX Records Found'}
                  </div>
                </div>

                {/* Disposable */}
                <div className="metric-item">
                  <span className="metric-label">Disposable Check</span>
                  <div className="metric-value">
                    <span className={`dot ${result.isDisposable ? 'dot-amber' : 'dot-green'}`}></span>
                    {result.isDisposable ? 'Disposable Address' : 'Safe / Permanent'}
                  </div>
                </div>

                {/* Role Accounts */}
                <div className="metric-item">
                  <span className="metric-label">Role Account Check</span>
                  <div className="metric-value">
                    <span className={`dot ${result.isRoleBased ? 'dot-amber' : 'dot-green'}`}></span>
                    {result.isRoleBased ? 'Role Account (admin/info)' : 'Personal / Regular'}
                  </div>
                </div>

                {/* Free Provider */}
                <div className="metric-item">
                  <span className="metric-label">Mail Provider Type</span>
                  <div className="metric-value">
                    <span className="dot dot-green" style={{ backgroundColor: 'var(--accent-secondary)' }}></span>
                    {result.isFreeProvider ? 'Free Provider (Gmail/Yahoo)' : 'Business / Custom Domain'}
                  </div>
                </div>

                {/* SMTP handshake */}
                <div className="metric-item">
                  <span className="metric-label">SMTP Connection</span>
                  <div className="metric-value">
                    <span className={`dot ${result.smtpCheck.success ? 'dot-green' : (result.smtpCheck.code === 'ERROR' || result.smtpCheck.code === 'TIMEOUT' ? 'dot-amber' : 'dot-red')}`}></span>
                    {result.smtpCheck.success ? 'Inbox Exists / Accepted' : result.smtpCheck.code === 'TIMEOUT' || result.smtpCheck.code === 'ERROR' ? 'Undetermined (Port 25)' : 'Inbox Rejected'}
                  </div>
                </div>

              </div>
            </div>
          )}

        </section>

        {/* Right Side: Stats Widget and Verification History */}
        <section className="sidebar-container">
          
          {/* Global Stats Widget */}
          <div className="glass-panel sidebar-card">
            <h2 className="sidebar-title">Global Verification Stats</h2>
            <div className="stats-container">
              <div className="stat-box">
                <div className="stat-num">{stats.total}</div>
                <div className="stat-label">Total Validated</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">
                  {formatPercentage(stats.deliverable, stats.total)}
                </div>
                <div className="stat-label">Deliverability</div>
              </div>
              <div className="stat-box">
                <div className="stat-num" style={{ color: 'var(--status-success)' }}>
                  {stats.deliverable}
                </div>
                <div className="stat-label">Deliverable</div>
              </div>
              <div className="stat-box">
                <div className="stat-num" style={{ color: 'var(--status-error)' }}>
                  {stats.undeliverable}
                </div>
                <div className="stat-label">Undeliverable</div>
              </div>
            </div>
          </div>

          {/* Verification History Widget */}
          <div className="glass-panel sidebar-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-card)', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0 }}>Your History</h2>
              {history.length > 0 && (
                <button 
                  onClick={clearHistory}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-subtle)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.color = 'var(--status-error)'}
                  onMouseOut={(e) => e.currentTarget.style.color = 'var(--text-subtle)'}
                >
                  Clear History
                </button>
              )}
            </div>

            <div className="history-list">
              {history.length === 0 ? (
                <div className="empty-state">No recent checks on this browser.</div>
              ) : (
                history.map((item, idx) => (
                  <div 
                    key={idx} 
                    className="history-item"
                    onClick={() => handleSelectHistory(item)}
                  >
                    <div className="history-email-group">
                      <span className="history-email" title={item.email}>{item.email}</span>
                      <span className="history-time">
                        {item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                    <span className={`${getStatusBadgeClass(item.status)} history-badge`}>
                      {item.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

        </section>

      </main>
    </div>
  );
}
