
import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API = '/api';

const initialStats = [
  { label: 'Videos analyzed', value: '—', note: 'Saved in your workspace' },
  { label: 'Positive sentiment', value: '—', note: 'Available after analysis' },
  { label: 'Topics discovered', value: '—', note: 'Across analyzed videos' },
];

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    play: <><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/></>,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2z"/><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2z"/></>,
    bulb: <><path d="M9 18h6M10 22h4"/><path d="M8 14c-1.2-1-2-2.5-2-4a6 6 0 1 1 12 0c0 1.5-.8 3-2 4-.7.6-1 1.3-1 2h-6c0-.7-.3-1.4-1-2z"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2z"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      {paths[name] || paths.spark}
    </svg>
  );
}

const navItems = [
  ['Overview', 'grid'],
  ['Analyze video', 'play'],
  ['Audience insights', 'chart'],
  ['Video assistant', 'message'],
  ['Creator studio', 'bulb'],
];

function getSentimentPercentages(report) {
  return report?.sentiment?.percentages || {
    positive: 0,
    neutral: 0,
    negative: 0,
  };
}

function App() {
  const [page, setPage] = useState('Overview');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analyses, setAnalyses] = useState([]);
  const [active, setActive] = useState(null);
  const [health, setHealth] = useState('checking');
  const [question, setQuestion] = useState('');

  async function loadData() {
    try {
      const [healthResult, listResult] = await Promise.allSettled([
        fetch(`${API}/health`),
        fetch(`${API}/analysis`),
      ]);

      if (healthResult.status === 'fulfilled' && healthResult.value.ok) {
        const h = await healthResult.value.json();
        setHealth(h.database === 'connected' ? 'connected' : 'demo');
      } else {
        setHealth('offline');
      }

      if (listResult.status === 'fulfilled' && listResult.value.ok) {
        const list = await listResult.value.json();
        const items = list.items || [];

        setAnalyses(items);
        setActive((current) => {
          if (!current && items.length) return items[0];
          return current;
        });
      }
    } catch (err) {
      console.error('Unable to load dashboard data:', err);
      setHealth('offline');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function analyzeVideo(event) {
    event.preventDefault();
    setError('');

    if (!url.trim()) {
      setError('Please enter a YouTube video URL.');
      return;
    }

    setLoading(true);

    try {
      // Step 1: Collect YouTube data, analyze comments and save report.
      const response = await fetch(`${API}/youtube/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeUrl: url.trim(),
          maxComments: 100,
        }),
      });

      const payload = await response.json();

      if (!response.ok || !payload.success) {
        throw new Error(
          payload.error?.message ||
          payload.message ||
          'Unable to analyze this video.'
        );
      }

      const reportId = payload.data?.reportId;

      if (!reportId) {
        throw new Error('Analysis completed, but no report ID was returned.');
      }

      // Step 2: Retrieve the complete saved MongoDB report.
      const reportResponse = await fetch(`${API}/analysis/${reportId}`);
      const reportPayload = await reportResponse.json();

      if (!reportResponse.ok || !reportPayload.success || !reportPayload.item) {
        throw new Error(
          reportPayload.message || 'Unable to retrieve the saved report.'
        );
      }

      const savedReport = reportPayload.item;

      // Step 3: Update frontend state with actual database data.
      setActive(savedReport);

      setAnalyses((items) => [
        savedReport,
        ...items.filter((item) => item._id !== savedReport._id),
      ]);

      setUrl('');
      setPage('Audience insights');
      setHealth('connected');
    } catch (err) {
      console.error('Video analysis failed:', err);
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const report = active?.report;
  const percentages = getSentimentPercentages(report);

  const stats = useMemo(() => {
    if (!analyses.length) return initialStats;

    const latestReport = analyses[0]?.report;
    const latestSentiment = getSentimentPercentages(latestReport);

    return [
      {
        label: 'Videos analyzed',
        value: String(analyses.length),
        note: 'Saved in your workspace',
      },
      {
        label: 'Positive sentiment',
        value: `${latestSentiment.positive ?? 0}%`,
        note: 'From the latest report',
      },
      {
        label: 'Topics discovered',
        value: String(latestReport?.topics?.length ?? 0),
        note: 'In the latest report',
      },
    ];
  }, [analyses]);

  function selectNav(label) {
    setPage(label);

    if (label === 'Audience insights' && !active && analyses.length) {
      setActive(analyses[0]);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><span>CL</span></div>
          <div><strong>CreatorLens</strong><small>AI INTELLIGENCE</small></div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="nav-list" aria-label="Main navigation">
          {navItems.map(([label, icon]) => (
            <button
              key={label}
              className={`nav-item ${page === label ? 'active' : ''}`}
              onClick={() => selectNav(label)}
            >
              <Icon name={icon}/>
              <span>{label}</span>
              {label === 'Analyze video' && <span className="nav-plus">+</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Icon name="spark" size={16}/></div>
            <strong>Make sense of every view.</strong>
            <p>Turn video conversations into clearer decisions.</p>
          </div>

          <button className="nav-item muted">
            <Icon name="settings"/>
            <span>Settings</span>
          </button>

          <div className="profile">
            <div className="avatar">CL</div>
            <div>
              <strong>Project workspace</strong>
              <small>Group 9 · CreatorLens AI</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span><b>/</b><strong>{page}</strong>
          </div>

          <div className="topbar-right">
            <span className={`connection ${health}`}>
              <i/>
              {health === 'connected'
                ? 'Database connected'
                : health === 'demo'
                  ? 'Database unavailable'
                  : health === 'offline'
                    ? 'API unavailable'
                    : 'Checking API'}
            </span>
            <div className="top-avatar">CL</div>
          </div>
        </header>

        <div className="content">
          {page === 'Overview' && (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">YOUR VIDEO INTELLIGENCE WORKSPACE</div>
                  <h1>Understand the conversation<br/><span>behind every video.</span></h1>
                  <p className="lead">
                    Analyze video content, discover what audiences are saying,
                    and turn those insights into your next move.
                  </p>
                </div>

                <div className="welcome-art">
                  <div className="art-orbit orbit-one"/>
                  <div className="art-orbit orbit-two"/>
                  <div className="art-core"><Icon name="play" size={30}/></div>
                  <span className="art-chip chip-one">Audience</span>
                  <span className="art-chip chip-two">Insights</span>
                  <span className="art-chip chip-three">AI</span>
                </div>
              </section>

              <section className="stats-grid">
                {stats.map((s, i) => (
                  <article className="stat-card" key={s.label}>
                    <div className="stat-top">
                      <span>{s.label}</span>
                      <span className={`stat-icon stat-${i}`}>
                        <Icon name={['play', 'chart', 'spark'][i]} size={17}/>
                      </span>
                    </div>
                    <strong>{s.value}</strong>
                    <small>{s.note}</small>
                  </article>
                ))}
              </section>

              <section className="section-heading">
                <div><h2>Start exploring</h2><p>Choose a workflow to get started.</p></div>
              </section>

              <section className="action-grid">
                <button className="action-card primary-action" onClick={() => setPage('Analyze video')}>
                  <div className="action-icon"><Icon name="play" size={20}/></div>
                  <strong>Analyze a video</strong>
                  <p>Paste a YouTube link to create an insight report.</p>
                  <span className="action-link">Start analysis <Icon name="arrow" size={15}/></span>
                </button>

                <button className="action-card" onClick={() => setPage('Audience insights')}>
                  <div className="action-icon lavender"><Icon name="chart" size={20}/></div>
                  <strong>Explore audience</strong>
                  <p>Understand sentiment, recurring themes and questions.</p>
                  <span className="action-link">View insights <Icon name="arrow" size={15}/></span>
                </button>

                <button className="action-card" onClick={() => setPage('Creator studio')}>
                  <div className="action-icon amber"><Icon name="bulb" size={20}/></div>
                  <strong>Grow your content</strong>
                  <p>Turn audience feedback into ideas for future videos.</p>
                  <span className="action-link">Open creator studio <Icon name="arrow" size={15}/></span>
                </button>
              </section>

              <section className="section-heading recent-heading">
                <div><h2>Recent analyses</h2><p>Your latest video workspaces.</p></div>
                <button className="text-button" onClick={() => setPage('Analyze video')}>
                  New analysis <Icon name="arrow" size={14}/>
                </button>
              </section>

              <RecentList
                items={analyses}
                onSelect={(item) => {
                  setActive(item);
                  setPage('Audience insights');
                }}
              />
            </>
          )}

          {page === 'Analyze video' && (
            <section className="page-section">
              <div className="eyebrow">VIDEO WORKSPACE</div>
              <h1 className="page-title">Analyze a video</h1>
              <p className="page-description">
                Submit a YouTube URL to retrieve its comments, analyze audience
                sentiment and save a report.
              </p>

              <div className="analyze-panel">
                <div className="panel-heading">
                  <div className="youtube-icon"><Icon name="play" size={22}/></div>
                  <div>
                    <h2>New video analysis</h2>
                    <p>Paste the link to the video you want to understand.</p>
                  </div>
                </div>

                <form onSubmit={analyzeVideo}>
                  <label htmlFor="youtube-url">YouTube video URL</label>
                  <div className="url-field">
                    <input
                      id="youtube-url"
                      type="url"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      required
                    />
                    <button className="primary-button" disabled={loading}>
                      {loading ? 'Analyzing…' : 'Analyze video'}
                      {!loading && <Icon name="arrow" size={16}/>}
                    </button>
                  </div>

                  {error && <div className="error-message">{error}</div>}

                  {loading && (
                    <div className="form-hint">
                      <Icon name="clock" size={14}/>
                      Fetching comments and generating your report. This may take a moment.
                    </div>
                  )}

                  {!loading && (
                    <div className="form-hint">
                      <Icon name="check" size={14}/>
                      Supports standard YouTube watch, Shorts and youtu.be links.
                    </div>
                  )}
                </form>
              </div>

              <div className="notice">
                <Icon name="spark" size={18}/>
                <div>
                  <strong>Live analysis enabled</strong>
                  <p>
                    CreatorLens retrieves available YouTube comments, analyzes
                    them through the AI service and saves the resulting report
                    in MongoDB. Analysis is based on viewer comments, not the
                    video's transcript.
                  </p>
                </div>
              </div>

              <div className="how-grid">
                <div><span>01</span><strong>Submit a link</strong><p>Enter a supported YouTube URL.</p></div>
                <div><span>02</span><strong>Analyze comments</strong><p>Discover sentiment, topics and questions.</p></div>
                <div><span>03</span><strong>Explore insights</strong><p>View your saved report and recommendations.</p></div>
              </div>
            </section>
          )}

          {page === 'Audience insights' && (
            <section className="page-section">
              <div className="eyebrow">AUDIENCE INTELLIGENCE</div>
              <h1 className="page-title">Audience insights</h1>
              <p className="page-description">
                Explore the sentiment, discussion themes and questions in your selected report.
              </p>

              {!report ? (
                <EmptyState
                  onClick={() => setPage('Analyze video')}
                  title="No audience report yet"
                  body="Analyze a YouTube video to see its audience insight report."
                />
              ) : (
                <>
                  <div className="report-banner">
                    <div>
                      <span className="demo-pill">LIVE ANALYSIS</span>
                      <h2>{active.title}</h2>
                      <p>{active.youtubeUrl}</p>
                      <p>{active.channelName || 'Unknown channel'} · {report.commentsAnalyzed ?? active.totalFetched ?? 0} comments analyzed</p>
                    </div>
                    <span className="report-date">
                      <Icon name="clock" size={14}/>
                      {active.createdAt ? new Date(active.createdAt).toLocaleDateString() : 'Recently'}
                    </span>
                  </div>

                  <style>{`
                    .comment-quality-card { margin: 18px 0 20px; }
                    .comment-quality-metrics {
                      display: grid;
                      grid-template-columns: repeat(4, minmax(0, 1fr));
                      gap: 12px;
                      margin-top: 16px;
                    }
                    .comment-quality-metric {
                      background: #f7f9fc;
                      border: 1px solid #e8edf3;
                      border-radius: 12px;
                      padding: 14px 16px;
                      min-width: 0;
                    }
                    .comment-quality-metric strong {
                      display: block;
                      color: #17243a;
                      font-size: 24px;
                      line-height: 1.2;
                      margin-bottom: 5px;
                    }
                    .comment-quality-metric span {
                      color: #71809a;
                      font-size: 12px;
                    }
                    .spam-comment-list {
                      display: grid;
                      gap: 8px;
                      margin-top: 16px;
                    }
                    .spam-comment-row {
                      display: flex;
                      justify-content: space-between;
                      align-items: flex-start;
                      gap: 16px;
                      padding: 10px 12px;
                      border-radius: 9px;
                      background: #fff8f3;
                      color: #48556b;
                      font-size: 13px;
                    }
                    .spam-comment-row small {
                      color: #b86b37;
                      white-space: nowrap;
                    }
                    .comment-quality-note {
                      color: #71809a;
                      font-size: 12px;
                      margin: 12px 0 0;
                    }
                    @media (max-width: 700px) {
                      .comment-quality-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                      .spam-comment-row { flex-direction: column; gap: 4px; }
                    }
                  `}</style>

                  <article className="content-card comment-quality-card">
                    <div className="card-title">
                      <div>
                        <h3>Comment quality</h3>
                        <p>Overview of collected comments and spam filtering</p>
                      </div>
                    </div>

                    <div className="comment-quality-metrics">
                      <div className="comment-quality-metric">
                        <strong>{Number(active.totalFetched ?? 0)}</strong>
                        <span>Comments fetched</span>
                      </div>
                      <div className="comment-quality-metric">
                        <strong>{Number(report.commentsAnalyzed ?? 0)}</strong>
                        <span>Comments analyzed</span>
                      </div>
                      <div className="comment-quality-metric">
                        <strong>{Number(report.totalSpamFiltered ?? report.spamComments?.length ?? 0)}</strong>
                        <span>Spam filtered</span>
                      </div>
                      <div className="comment-quality-metric">
                        <strong>{Math.max(
                          0,
                          Number(active.totalFetched ?? 0) -
                          Number(report.commentsAnalyzed ?? 0) -
                          Number(report.totalSpamFiltered ?? report.spamComments?.length ?? 0)
                        )}</strong>
                        <span>Not analyzed / unclassified</span>
                      </div>
                    </div>

                    <p className="comment-quality-note">
                      Spam comments are excluded from sentiment analysis, topic extraction and audience questions.
                      Counts are based on the saved report.
                    </p>

                    {report.spamComments?.length > 0 && (
                      <div className="spam-comment-list">
                        <h4 className="small-heading">Filtered comments</h4>
                        {report.spamComments.map((item, i) => (
                          <div className="spam-comment-row" key={`${item.comment}-${i}`}>
                            <span>{item.comment}</span>
                            <small>{item.reason || 'Detected as spam'}</small>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>

                  <div className="insight-grid">
                    <article className="content-card sentiment-card">
                      <div className="card-title">
                        <div>
                          <h3>Audience sentiment</h3>
                          <p>Distribution across analyzed comments</p>
                        </div>
                      </div>

                      <div className="sentiment-total">
                        <strong>{percentages.positive ?? 0}%</strong>
                        <span>Positive</span>
                      </div>

                      <div className="sentiment-bar">
                        <i style={{ width: `${percentages.positive ?? 0}%` }}/>
                        <i style={{ width: `${percentages.neutral ?? 0}%` }}/>
                        <i style={{ width: `${percentages.negative ?? 0}%` }}/>
                      </div>

                      <div className="legend">
                        <span><i className="positive"/>Positive {percentages.positive ?? 0}%</span>
                        <span><i className="neutral"/>Neutral {percentages.neutral ?? 0}%</span>
                        <span><i className="negative"/>Negative {percentages.negative ?? 0}%</span>
                      </div>
                    </article>

                    <article className="content-card">
                      <div className="card-title">
                        <div><h3>Top discussion themes</h3><p>Extracted from viewer comments</p></div>
                      </div>

                      {report.topics?.length ? (
                        <div className="topic-list">
                          {report.topics.map((topic, i) => {
                            const maxMentions = Math.max(
                              ...report.topics.map((t) => Number(t.mentions) || 0),
                              1
                            );
                            const width = ((Number(topic.mentions) || 0) / maxMentions) * 100;

                            return (
                              <div className="topic-row" key={`${topic.name}-${i}`}>
                                <div className="topic-name">
                                  <span>{String(i + 1).padStart(2, '0')}</span>
                                  <strong>{topic.name}</strong>
                                </div>
                                <div className="topic-meter">
                                  <i style={{ width: `${width}%` }}/>
                                </div>
                                <small>{topic.mentions ?? 0}</small>
                              </div>
                            );
                          })}
                        </div>
                      ) : <p>No discussion topics were extracted.</p>}
                    </article>
                  </div>

                  <div className="insight-grid lower-grid">
                    <article className="content-card">
                      <div className="card-title">
                        <div><h3>What viewers are asking</h3><p>Questions extracted from comments</p></div>
                      </div>

                      {report.audienceQuestions?.length ? (
                        report.audienceQuestions.map((q, i) => (
                          <div className="question-row" key={`${q}-${i}`}>
                            <span>Q{i + 1}</span><p>{q}</p>
                          </div>
                        ))
                      ) : <p>No audience questions were detected.</p>}
                    </article>

                    <article className="content-card">
                      <div className="card-title">
                        <div><h3>Discussion summary</h3><p>Summary of viewer comments</p></div>
                      </div>

                      <p className="summary-copy">
                        {report.summary || 'No summary is available for this report.'}
                      </p>

                      <h4 className="small-heading">Key takeaways</h4>
                      {report.keyTakeaways?.length ? (
                        report.keyTakeaways.map((item, i) => (
                          <div className="takeaway" key={`${item}-${i}`}>
                            <Icon name="check" size={15}/><span>{item}</span>
                          </div>
                        ))
                      ) : <p>No key takeaways available.</p>}
                    </article>
                  </div>

                  {report.areasToImprove?.length > 0 && (
                    <article className="content-card">
                      <div className="card-title">
                        <div><h3>Areas to improve</h3><p>Issues and concerns raised by viewers</p></div>
                      </div>
                      {report.areasToImprove.map((item, i) => (
                        <div className="takeaway" key={`${item}-${i}`}>
                          <Icon name="arrow" size={15}/><span>{item}</span>
                        </div>
                      ))}
                    </article>
                  )}

                  <p className="source-note">
                    Based on {report.commentsAnalyzed ?? active.totalFetched ?? 0} analyzed YouTube comments.
                    Topic counts represent extracted topic mentions.
                  </p>
                </>
              )}
            </section>
          )}

          {page === 'Video assistant' && (
            <section className="page-section">
              <div className="eyebrow">VIDEO ASSISTANT</div>
              <h1 className="page-title">Ask better questions.</h1>
              <p className="page-description">A focused space for exploring the ideas inside a video.</p>

              <div className="assistant-panel">
                <div className="assistant-welcome">
                  <div className="assistant-symbol"><Icon name="spark" size={26}/></div>
                  <h2>Your video research companion</h2>
                  <p>
                    Question answering from video content is not part of the
                    current analysis integration.
                  </p>
                </div>

                <div className="suggestion-chips">
                  <button onClick={() => setQuestion('What are the main ideas in this video?')}>What are the main ideas?</button>
                  <button onClick={() => setQuestion('Explain the most discussed topic.')}>Explain a discussed topic</button>
                  <button onClick={() => setQuestion('What should I learn next?')}>What should I learn next?</button>
                </div>

                <form className="assistant-input" onSubmit={(e) => e.preventDefault()}>
                  <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask a question about your video…"
                  />
                  <button type="submit" disabled={!question.trim()}>
                    <Icon name="arrow" size={18}/>
                  </button>
                </form>

                <p className="assistant-footnote">
                  Question answering is not active in this build.
                </p>
              </div>
            </section>
          )}

          {page === 'Creator studio' && (
            <section className="page-section">
              <div className="eyebrow">CREATOR GROWTH STUDIO</div>
              <h1 className="page-title">Turn feedback into your next idea.</h1>
              <p className="page-description">
                Use recurring audience questions and content gaps to plan more relevant videos.
              </p>

              {!report ? (
                <EmptyState
                  onClick={() => setPage('Analyze video')}
                  title="Start with audience feedback"
                  body="Create a video analysis first. Creator ideas will be based on its audience questions and themes."
                />
              ) : (
                <>
                  {report.creatorRecommendations?.length ? (
                    <div className="creator-grid">
                      {report.creatorRecommendations.map((idea, i) => (
                        <article className="content-card idea-card" key={`${idea}-${i}`}>
                          <span className="idea-number">IDEA {String(i + 1).padStart(2, '0')}</span>
                          <div className="idea-icon"><Icon name="bulb" size={19}/></div>
                          <h3>{idea}</h3>
                          <p>Generated from the analyzed audience discussion.</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="content-card">
                      No creator recommendations are available in this report.
                    </div>
                  )}
                </>
              )}

              <div className="notice">
                <Icon name="spark" size={18}/>
                <div>
                  <strong>Evidence-led creator support</strong>
                  <p>Recommendations are generated from audience discussion analysis.</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function RecentList({ items, onSelect }) {
  if (!items.length) {
    return (
      <div className="recent-empty">
        <div className="empty-icon"><Icon name="play" size={20}/></div>
        <div><strong>No analyses yet</strong><p>Your analyzed videos will appear here.</p></div>
      </div>
    );
  }

  return (
    <div className="recent-list">
      {items.slice(0, 4).map((item) => (
        <button className="recent-item" key={item._id} onClick={() => onSelect(item)}>
          <div className="recent-thumb"><Icon name="play" size={17}/></div>
          <div className="recent-info">
            <strong>{item.title}</strong>
            <small>{item.channelName || item.youtubeUrl}</small>
          </div>
          <span className="recent-status"><i/> Saved report</span>
          <Icon name="arrow" size={16}/>
        </button>
      ))}
    </div>
  );
}

function EmptyState({ onClick, title, body }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name="chart" size={22}/></div>
      <h2>{title}</h2>
      <p>{body}</p>
      <button className="primary-button" onClick={onClick}>
        Analyze a video <Icon name="arrow" size={16}/>
      </button>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode><App/></React.StrictMode>
);
