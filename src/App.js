import { useMemo, useState } from 'react';
import './App.css';
import './components/Testcase.jsx';
import Testcase from './components/Testcase.jsx';
import Grid from './components/Grid.jsx';

const API_CANDIDATES = [
  process.env.REACT_APP_API_BASE_URL,
  'http://127.0.0.1:8000',
  'http://127.0.0.1:8001',
].filter(Boolean);
function getdata(x){
console.log(x)
}
async function getApiBaseUrl() {
  if (typeof window === 'undefined' || window.location.hostname === 'localhost') {
    return API_CANDIDATES[0] || 'http://127.0.0.1:8000';
  }

  for (const baseUrl of API_CANDIDATES) {
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) {
        return baseUrl;
      }
    } catch {
      // Try the next candidate.
    }
  }

  return API_CANDIDATES[0] || 'http://127.0.0.1:8000';
}

const initialInteractions = [
  {
    id: 1,
    hcpName: 'Dr. Elena Brooks',
    topic: 'Clinical evidence review',
    outcome: 'Follow-up needed',
    notes: 'Discussed onboarding support and next-step webinar invite.',
  },
  {
    id: 2,
    hcpName: 'Dr. Omar Hassan',
    topic: 'Therapy access',
    outcome: 'Positive interest',
    notes: 'Requested patient support material and a follow-up call.',
  },
];

function App() {
  const [activeView, setActiveView] = useState('form');
  const [interactions, setInteractions] = useState(initialInteractions);
  const [form, setForm] = useState({ hcpName: '', topic: '', outcome: 'Positive interest', notes: '', date: '', time: '', interactionType: 'Meeting', attendeesInput: '' });
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      text: 'I can draft a note, suggest follow-up actions, and help summarize the call context.',
    },
  ]);

  const summary = useMemo(() => {
    const nextCount = interactions.length;
    return `${nextCount} recent HCP touchpoints captured with AI-assisted summaries.`;
  }, [interactions]);

  const hcpSuggestions = ['Dr. Maya Chen', 'Dr. Elena Brooks', 'Dr. Omar Hassan', 'Dr. Omar Ali'];

  const parseAttendees = (input) =>
    input
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const parsePromptToForm = (prompt) => {
    const result = {};

    const correctionDoctor = prompt.match(/(?:it\s+was|actually|was\s+actually)\s+(?:Dr\.?\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/i);
    const explicitDoctor = prompt.match(/(?:name|hcp)(?:\s+was|\s+is|\s+was\s+actually|\s+is\s+actually)?\s+(?:not\s+)?(?:Dr\.?\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/i);
    const doctorMatches = Array.from(prompt.matchAll(/Dr\.?\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/g));
    const dr = correctionDoctor?.[1] || explicitDoctor?.[1] || doctorMatches.at(-1)?.[1];
    if (dr) result.hcpName = `Dr. ${dr}`;

    const discussed = prompt.match(/discussed\s+([\w\s\-\,]+?)(?:\.|,| and |$)/i);
    if (discussed) {
      result.topic = discussed[1].trim();
    } else {
      const about = prompt.match(/about\s+([\w\s\-\,]+?)(?:\.|,| and |$)/i);
      if (about) result.topic = about[1].trim();
    }

    const explicitSentiment = prompt.match(/(?:sentiment|outcome)\s+was\s+(positive|negative|neutral)/i);
    if (explicitSentiment) {
      result.outcome = explicitSentiment[1].toLowerCase() === 'negative' ? 'Objection raised' : 'Positive interest';
    } else if (/\bpositive\b|\binterested\b|\bpositively\b/i.test(prompt)) {
      result.outcome = 'Positive interest';
    } else if (/\bnegative\b|\bobjection\b|\bobjected\b/i.test(prompt)) {
      result.outcome = 'Objection raised';
    }

    if (/brochur|brochure|brochures|sample|samples|material|materials shared|shared/i.test(prompt)) {
      result.materialsShared = true;
    }

    if (/\btoday\b/i.test(prompt)) {
      result.date = new Date().toISOString().split('T')[0];
    }

    const mdate = prompt.match(/(\d{4}-\d{2}-\d{2})/);
    if (mdate) result.date = mdate[1];

    return result;
  };

  const applyParsedFormUpdates = (prompt, extraUpdates = {}) => {
    const parsedUpdates = Object.fromEntries(
      Object.entries({ ...parsePromptToForm(prompt), ...extraUpdates }).filter(([, value]) => value !== undefined && value !== null && value !== '')
    );

    if (Object.keys(parsedUpdates).length > 0) {
      setForm((prev) => ({ ...prev, ...parsedUpdates }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.hcpName.trim() || !form.topic.trim()) return;

    const nextEntry = {
      id: Date.now(),
      hcpName: form.hcpName.trim(),
      topic: form.topic.trim(),
      outcome: form.outcome,
      notes: form.notes.trim() || 'No additional notes captured.',
      date: form.date || undefined,
      time: form.time || undefined,
      interactionType: form.interactionType,
      attendees: parseAttendees(form.attendeesInput),
    };

    try {
      const apiBaseUrl = await getApiBaseUrl();
      const response = await fetch(`${apiBaseUrl}/api/interactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hcpName: nextEntry.hcpName,
          topic: nextEntry.topic,
          outcome: nextEntry.outcome,
          notes: nextEntry.notes,
        }),
      });

      if (!response.ok) throw new Error('Unable to save interaction');

      const savedEntry = await response.json();
      setInteractions([savedEntry, ...interactions]);
    } catch (error) {
      setInteractions([nextEntry, ...interactions]);
      setChatMessages((current) => [
        ...current,
        { role: 'assistant', text: `The server could not save the interaction: ${error.message}` },
      ]);
    }

    setForm({ hcpName: '', topic: '', outcome: 'Positive interest', notes: '', date: '', time: '', interactionType: 'Meeting', attendeesInput: '' });
    setActiveView('form');
  };

  const sendChat = async (event) => {
    event.preventDefault();
    if (!chatInput.trim()) return;

    const prompt = chatInput.trim();
    setChatMessages((current) => [...current, { role: 'user', text: prompt }]);
    setChatInput('');
    applyParsedFormUpdates(prompt);

    try {
      const apiBaseUrl = await getApiBaseUrl();
      const response = await fetch(`${apiBaseUrl}/api/agent/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (!response.ok) throw new Error('Agent dispatch failed');

      const payload = await response.json();

      // Apply any form updates the agent returned, then merge in the prompt-based fallback
      if (payload.formUpdates && Object.keys(payload.formUpdates).length > 0) {
        setForm((prev) => ({ ...prev, ...payload.formUpdates }));
      }

      setChatMessages((current) => [
        ...current,
        { role: 'assistant', text: payload.messages.join('\n') },
      ]);
    } catch (error) {
      // Network failed or agent unreachable — apply a local parsing fallback so tests and offline mode work.
      const localParsed = parsePromptToForm(prompt);

      if (localParsed && Object.keys(localParsed).length > 0) {
        setForm((prev) => ({ ...prev, ...localParsed }));
        setChatMessages((current) => [
          ...current,
          { role: 'assistant', text: `Applied local parse: ${JSON.stringify(localParsed)}` },
        ]);
      } else {
        setChatMessages((current) => [
          ...current,
          { role: 'assistant', text: `The agent could not respond: ${error.message}` },
        ]);
      }
    }
  };

  return (
    <div className="app-shell">
       {/* <Testcase getdata={getdata}/> */}
       <Grid/>
      {/* <header className="hero-card">
       
        <div>
          <p className="eyebrow">AI-first CRM • HCP module</p>
          <h1>HCP Interaction Log</h1>
          <p className="hero-copy">
            Give field teams a flexible workspace to log interactions through a structured form or an AI-guided chat flow.
          </p>
        </div>
        <div className="hero-badge">{summary}</div>
      </header>

      <section className="workspace-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Capture</p>
              <h2>Log interaction</h2>
            </div>
            <div className="toggle-group" role="tablist" aria-label="interaction mode">
              <button className={activeView === 'form' ? 'chip active' : 'chip'} onClick={() => setActiveView('form')}>
                Structured form
              </button>
              <button className={activeView === 'chat' ? 'chip active' : 'chip'} onClick={() => setActiveView('chat')}>
                Chat
              </button>
            </div>
          </div>

            <form className="form-stack" onSubmit={handleSubmit}>
              <label>
                <span>HCP name</span>
                <input
                  list="hcp-suggestions"
                  aria-label="HCP name"
                    value={form.hcpName}
                    onChange={(event) => setForm({ ...form, hcpName: event.target.value })}
                    disabled
                    placeholder="Search or select HCP..."
                />
                <datalist id="hcp-suggestions">
                  {hcpSuggestions.map((h) => (
                    <option key={h} value={h} />
                  ))}
                </datalist>
              </label>

              <div style={{ display: 'flex', gap: 12 }}>
                <label style={{ flex: 1 }}>
                  <span>Interaction Type</span>
                  <select
                    aria-label="Interaction type"
                    value={form.interactionType}
                    onChange={(e) => setForm({ ...form, interactionType: e.target.value })}
                    disabled
                  >
                    <option>Meeting</option>
                    <option>Call</option>
                    <option>Webinar</option>
                  </select>
                </label>

                <label style={{ flex: 1 }}>
                  <span>Date</span>
                  <input
                    aria-label="Date"
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    disabled
                  />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <label style={{ flex: 1 }}>
                  <span>Time</span>
                  <input
                    aria-label="Time"
                    type="time"
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    disabled
                  />
                </label>

                <label style={{ flex: 1 }}>
                  <span>Attendees</span>
                  <input
                    aria-label="Attendees"
                    placeholder="Enter names or comma-separated list..."
                    value={form.attendeesInput}
                    onChange={(e) => setForm({ ...form, attendeesInput: e.target.value })}
                    disabled
                  />
                </label>
              </div>

              <label>
                <span>Topics Discussed</span>
                <textarea
                  aria-label="Topic"
                  value={form.topic}
                  onChange={(event) => setForm({ ...form, topic: event.target.value })}
                  placeholder="Enter key discussion points..."
                  rows="4"
                  disabled
                />
              </label>

              <label>
                <span>Outcome</span>
                <input aria-label="Outcome" value={form.outcome} disabled />
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <a href="#" onClick={(e) => e.preventDefault()} style={{ fontSize: 14 }}>
                  Summarize from Voice Note (Requires Consent)
                </a>
              </div>

              <label>
                <span>Materials Shared / Samples Distributed</span>
                <div className="materials-placeholder">No materials added.</div>
              </label>

              <button type="submit" className="primary-button">Save interaction</button>
            </form>
        </div>

        <aside className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">AI Assistant</p>
              <h2>Log Interaction details here via chat</h2>
            </div>
          </div>
          <div className="chat-history" style={{ minHeight: 320 }}>
            {chatMessages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={`bubble ${message.role}`}>
                <strong>{message.role === 'assistant' ? 'LangGraph agent' : 'You'}</strong>
                <p>{message.text}</p>
              </div>
            ))}
          </div>
          <form className="chat-panel" onSubmit={sendChat}>
            <textarea
              aria-label="Chat composer"
              placeholder="Log interaction details here (e.g., 'Met Dr. Smith, discussed Product-X efficacy, positive sentiment, shared brochure') or ask for help."
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              rows="3"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
              <button type="submit" className="primary-button">Send to agent</button>
              <button type="button" className="chip" onClick={() => { setChatInput(''); setChatMessages([]); }}>Clear</button>
            </div>
          </form>
          <div style={{ marginTop: 18 }}>
            <h3 style={{ margin: '8px 0' }}>Recent HCP touchpoints</h3>
            <ul className="activity-list">
              {interactions.map((item) => (
                <li key={item.id} className="activity-card">
                  <div className="activity-topline">
                    <strong>{item.hcpName}</strong>
                    <span>{item.outcome}</span>
                  </div>
                  <p>{item.topic}</p>
                  <small>{item.notes}</small>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section> */}
    </div>
  );
}

export default App;
