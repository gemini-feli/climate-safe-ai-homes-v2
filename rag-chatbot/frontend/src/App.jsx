import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Camera,
  Check,
  CloudSun,
  Copy,
  Flame,
  Home,
  Info,
  Keyboard,
  LayoutGrid,
  Mic,
  Paperclip,
  Pencil,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Thermometer,
  Volume2,
  Waves,
  X,
  Zap,
} from 'lucide-react'
import './App.css'

const API_BASE =
  import.meta.env.VITE_API_BASE ||
  (window.location.port === '5173' ? '' : 'http://127.0.0.1:8000')

const suggestions = [
  { Icon: Waves, title: 'Prepare for a flood', prompt: 'How can I prepare my home for a flood?' },
  { Icon: Thermometer, title: 'Stay safe in a heatwave', prompt: 'How can I keep my home safe during a heatwave?' },
  { Icon: Home, title: 'Make my home safer', prompt: 'What can I do to make my home safer during extreme weather?' },
]

const emergencyActions = [
  {
    Icon: Waves,
    title: 'Flood',
    description: 'Rising water or flooding',
    prompt: 'Water is entering my house. What should I do right now?',
    style: 'flood',
  },
  {
    Icon: Flame,
    title: 'Fire',
    description: 'Fire or smoke nearby',
    prompt: 'There is a fire or smoke emergency near my home. What should I do right now?',
    style: 'fire',
  },
  {
    Icon: Thermometer,
    title: 'Heatwave',
    description: 'Extreme heat safety',
    prompt: 'How can I protect myself and my household during a heatwave?',
    style: 'heat',
  },
  {
    Icon: ShieldAlert,
    title: 'Other emergency',
    description: 'Get safety guidance',
    prompt: 'I may be experiencing an emergency. Help me identify the immediate safety steps I should take.',
    style: 'other',
  },
]

function BrandMark() {
  return <div className="brand-mark" aria-hidden="true">⌂<span>✦</span></div>
}

// Parse API responses defensively so an empty body, HTML proxy error, or JSON
// null never causes a React render crash.
async function readApiResponse(response, serviceName) {
  const responseText = await response.text()
  let data = null

  try {
    data = responseText ? JSON.parse(responseText) : null
  } catch {
    throw new Error(
      `${serviceName} returned an unreadable response (HTTP ${response.status}). Check the Python API terminal.`
    )
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(
      `${serviceName} returned an empty or invalid response (HTTP ${response.status}). Check the Python API terminal.`
    )
  }

  return data
}

function App() {
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [apiStatus, setApiStatus] = useState('checking')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [activeNav, setActiveNav] = useState('Overview')
  const [selectedImage, setSelectedImage] = useState(null)
  const [analyzingImage, setAnalyzingImage] = useState(false)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [activeFlow, setActiveFlow] = useState('overview')
  const [completedTasks, setCompletedTasks] = useState([])

  const conversationRef = useRef(null)
  const inputRef = useRef(null)
  const imageInputRef = useRef(null)
  const recognitionRef = useRef(null)
  const imageUrlsRef = useRef([])

  const busy = sending || analyzingImage
  const hasConversation = messages.length > 0

  function createTrackedObjectUrl(file) {
    const url = URL.createObjectURL(file)
    imageUrlsRef.current.push(url)
    return url
  }

  function revokeTrackedObjectUrl(url) {
    if (!url) return
    URL.revokeObjectURL(url)
    imageUrlsRef.current = imageUrlsRef.current.filter((item) => item !== url)
  }

  useEffect(() => {
    let cancelled = false

    async function checkApi() {
      try {
        const response = await fetch(`${API_BASE}/api/health`)
        if (!response.ok) throw new Error('API unavailable')
        const data = await response.json()
        if (!cancelled) {
          setApiStatus(data.chatbot_ready ? 'connected' : 'starting')
        }
      } catch {
        if (!cancelled) setApiStatus('offline')
      }
    }

    checkApi()
    const interval = window.setInterval(checkApi, 15000)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [])

  // Scroll only the conversation, never the whole page. This keeps the
  // header, emergency shortcuts and message composer in view.
  useEffect(() => {
    const conversation = conversationRef.current
    if (conversation) conversation.scrollTop = conversation.scrollHeight
  }, [messages, sending, analyzingImage])

  // Expand the composer as longer questions or voice transcripts are entered.
  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 124)}px`
  }, [question])

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort()
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
      imageUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      imageUrlsRef.current = []
    }
  }, [])

  async function sendMessage(text = question) {
    const cleanQuestion = text.trim()
    if (!cleanQuestion || busy) return

    setError('')
    setActiveFlow('conversation')
    setActiveNav('Assistant')
    setQuestion('')
    setMessages((current) => [...current, { role: 'user', content: cleanQuestion }])
    setSending(true)

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: cleanQuestion }),
      })
      const data = await readApiResponse(response, 'Chat API')

      if (!response.ok) {
        const detail = typeof data.detail === 'string'
          ? data.detail
          : 'The chatbot could not answer right now.'
        throw new Error(detail)
      }

      const answer = typeof data.answer === 'string' ? data.answer.trim() : ''
      if (!answer) {
        throw new Error('The chat API returned no answer. Check the Python API terminal.')
      }

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: answer,
          sources: Array.isArray(data.sources) ? data.sources : [],
          mode: typeof data.mode === 'string' ? data.mode : 'rag',
        },
      ])
      setApiStatus('connected')
      if (autoSpeak) speakText(answer.slice(0, 320))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred.'
      setError(
        message === 'Failed to fetch'
          ? 'Could not reach the chatbot API. Check that the Python server is running on port 8000.'
          : message
      )
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: 'I couldn’t process that message. Please check the error notice and try again.',
          sources: [],
          mode: 'error',
        },
      ])
      if (message === 'Failed to fetch') setApiStatus('offline')
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  async function analyzeSelectedImage() {
    if (!selectedImage || busy) return

    setError('')
    setActiveFlow('conversation')
    setActiveNav('Assistant')
    setAnalyzingImage(true)

    const imageToAnalyze = selectedImage
    const questionToAsk = question.trim() ||
      'Describe the visible hazards and suggest immediate safety steps.'
    const imageUrl = imageToAnalyze.previewUrl

    // Add the submitted photo to the conversation and retain its preview URL
    // until chat is cleared or the component is unmounted.
    setMessages((current) => [
      ...current,
      {
        role: 'user',
        content: `Photo: ${imageToAnalyze.file.name}\n${questionToAsk}`,
        imageUrl,
      },
    ])
    setSelectedImage(null)
    setQuestion('')
    if (imageInputRef.current) imageInputRef.current.value = ''

    const formData = new FormData()
    formData.append('image', imageToAnalyze.file)
    formData.append('question', questionToAsk)

    try {
      const response = await fetch(`${API_BASE}/api/analyze-image`, {
        method: 'POST',
        body: formData,
      })

      const data = await readApiResponse(response, 'Image-analysis API')

      if (!response.ok) {
        const detail = typeof data.detail === 'string'
          ? data.detail
          : `Image analysis failed (HTTP ${response.status}).`
        throw new Error(detail)
      }

      const answer = typeof data.answer === 'string' ? data.answer.trim() : ''
      if (!answer) {
        throw new Error(
          'The vision model returned no answer. Check the Python API terminal.'
        )
      }

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: answer,
          sources: Array.isArray(data.sources) ? data.sources : [],
          mode: typeof data.mode === 'string' ? data.mode : 'image',
        },
      ])
      setApiStatus('connected')
      if (autoSpeak) speakText(answer.slice(0, 320))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Image analysis failed.'
      setError(
        message === 'Failed to fetch'
          ? 'Could not reach the chatbot API. Check that the Python server is running on port 8000.'
          : message
      )
    } finally {
      setAnalyzingImage(false)
      inputRef.current?.focus()
    }
  }

  function handleImageSelection(event) {
    const file = event.target.files?.[0]
    if (!file) return

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      setError('Choose a JPG, PNG, or WEBP image.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Please choose an image smaller than 5 MB.')
      event.target.value = ''
      return
    }

    setError('')
    if (selectedImage?.previewUrl) revokeTrackedObjectUrl(selectedImage.previewUrl)
    setSelectedImage({ file, previewUrl: createTrackedObjectUrl(file) })
  }

  function removeSelectedImage() {
    if (selectedImage?.previewUrl) revokeTrackedObjectUrl(selectedImage.previewUrl)
    setSelectedImage(null)
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  function toggleVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

    if (!SpeechRecognition) {
      setError('Voice input is not supported by this browser. Try a recent version of Chrome or Edge, or type your message.')
      return
    }

    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = 'en-IN'
      recognition.interimResults = false
      recognition.continuous = false

      recognition.onstart = () => {
        setListening(true)
        setError('')
      }
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript
        if (transcript) {
          setQuestion((current) => current.trim() ? `${current.trim()} ${transcript}` : transcript)
        }
      }
      recognition.onerror = (event) => {
        setError(
          event.error === 'not-allowed'
            ? 'Microphone access was denied. Allow microphone access in your browser settings.'
            : `Voice input failed (${event.error}). You can type your message instead.`
        )
      }
      recognition.onend = () => setListening(false)

      recognitionRef.current = recognition
      recognition.start()
    } catch (err) {
      setListening(false)
      setError(err instanceof Error ? err.message : 'Could not start voice input.')
    }
  }

  function speakText(text) {
    if (!('speechSynthesis' in window)) {
      setError('Spoken responses are not supported by this browser.')
      return
    }

    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-IN'
    utterance.rate = 1
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  async function clearChat() {
    if (busy) return
    setError('')

    try {
      const response = await fetch(`${API_BASE}/api/clear`, { method: 'POST' })
      if (!response.ok) throw new Error('Could not clear conversation memory.')

      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
      setSpeaking(false)
      imageUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      imageUrlsRef.current = []
      setSelectedImage(null)
      setMessages([])
      setActiveFlow('overview')
      setActiveNav('Overview')
      setQuestion('')
      if (imageInputRef.current) imageInputRef.current.value = ''
      inputRef.current?.focus()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not clear conversation memory.'
      setError(`${message} Please check that the API is running.`)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (selectedImage) analyzeSelectedImage()
    else sendMessage()
  }

  function handleComposerKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (selectedImage) analyzeSelectedImage()
      else sendMessage()
    }
  }

  function promptForWeather() {
    setActiveNav('Weather')
    setActiveFlow('conversation')
    setQuestion('What is the weather forecast for ')
    setError('')
    inputRef.current?.focus()
  }

  function selectNav(item) {
    setActiveNav(item)
    if (item === 'Weather') promptForWeather()
    else if (item === 'Preparedness') setActiveFlow('prepare')
    else if (item === 'Report hazard') setActiveFlow('report')
    else if (item === 'Overview') setActiveFlow('overview')
    else {
      setActiveFlow('conversation')
      inputRef.current?.focus()
    }
  }

  function openFlow(flow) {
    setError('')
    setActiveFlow(flow)
    setActiveNav(flow === 'prepare' ? 'Preparedness' : flow === 'report' ? 'Report hazard' : 'Overview')
    if (flow === 'alert') {
      setQuestion('Please explain this weather or emergency alert: ')
      inputRef.current?.focus()
    } else if (flow === 'report') {
      setQuestion('I want to describe a hazard I noticed: ')
      inputRef.current?.focus()
    }
  }

  function toggleTask(id) {
    setCompletedTasks((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]
    )
  }

  async function copyAnswer(answer) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Copy is not available in this browser.')
      await navigator.clipboard.writeText(answer)
    } catch {
      setError('Could not copy the answer. Select the text and copy it manually.')
    }
  }

  const taskItems = [
    { id: 'contacts', label: 'Review emergency contacts', prompt: 'How should I make a household emergency contact plan?' },
    { id: 'kit', label: 'Check essential supplies', prompt: 'What should be in an emergency go-bag?' },
    { id: 'plan', label: 'Discuss a family safety plan', prompt: 'How can my family prepare an emergency evacuation plan?' },
  ]
  const tasksDone = completedTasks.length

  function renderRichText(content) {
    return content.split('\n').map((line, index) => {
      const pieces = line.split(/(\*\*[^*]+\*\*)/g).map((piece, part) =>
        piece.startsWith('**') && piece.endsWith('**')
          ? <strong key={part}>{piece.slice(2, -2)}</strong>
          : piece
      )
      const isStep = /^\s*\d+[.)]\s/.test(line)
      const isBullet = /^\s*[-•]\s/.test(line)
      if (!line.trim()) return <div className="answer-spacer" key={index} />
      return <p className={`answer-line ${isStep || isBullet ? 'answer-step' : ''}`} key={index}>{pieces}</p>
    })
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <button className="brand" type="button" onClick={() => selectNav('Overview')} aria-label="ClimaNest home">
          <BrandMark />
          <span className="brand-copy"><strong>ClimaNest<span className="brand-dot">.</span></strong><small>CLIMATE SAFE AI HOMES</small></span>
        </button>
        <div className="sidebar-label">YOUR WORKSPACE</div>
        <nav className="navigation" aria-label="Main navigation">
          {[
            ['Overview', LayoutGrid],
            ['Assistant', Sparkles],
            ['Weather', CloudSun],
            ['Preparedness', ShieldCheck],
            ['Report hazard', AlertTriangle],
          ].map(([item, NavIcon]) => (
            <button key={item} type="button" className={`nav-item ${activeNav === item ? 'active' : ''}`}
              onClick={() => selectNav(item)}>
              <span className="nav-icon" aria-hidden="true"><NavIcon size={17} strokeWidth={2.1} /></span><span>{item}</span>
              {activeNav === item && <span className="nav-indicator" aria-hidden="true" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-visual" aria-hidden="true">
          <div className="visual-sun" />
          <div className="visual-cloud visual-cloud-one" /><div className="visual-cloud visual-cloud-two" />
          <div className="visual-hill visual-hill-back"/><div className="visual-house"><div className="visual-roof"/><div className="visual-house-wall"><i/><i/></div></div>
          <div className="visual-hill visual-hill-front"/><div className="visual-water" />
          <div className="visual-caption">Ready for what's next.</div>
        </div>
        <div className="sidebar-foot">
          <span className="foot-sparkle"><ShieldCheck size={17} /></span>
          <div><strong>Safety comes first.</strong><p>One clear step at a time.</p></div>
        </div>
        <p className="sidebar-legal">Local prototype · Live official alerts unavailable</p>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="page-heading">
            <span className="topbar-eyebrow">CLIMANEST / AI COMPANION</span>
            <h1>Good to have a plan. <span>Better to feel ready.</span></h1>
            <p>Practical help for a safer home, in everyday moments and emergencies.</p>
          </div>
          <div className="topbar-actions">
            <a
              className="clear-button"
              href={window.location.port === '5173' ? 'http://localhost:5500/index.html' : '../index.html'}
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <ArrowLeft size={14} /> Dashboard
            </a>
            <span className={`connection-status ${apiStatus}`}>
              <span className="status-dot" />
              {apiStatus === 'connected' ? 'Assistant online' : apiStatus === 'offline' ? 'API offline' : apiStatus === 'starting' ? 'Assistant starting' : 'Checking connection'}
            </span>
            <button className="clear-button" type="button" onClick={clearChat} disabled={busy} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <RotateCcw size={14} /> New conversation
            </button>
          </div>
        </header>

        <div className="content-grid">
          <section className={`chat-panel ${messages.length ? 'has-messages' : ''}`} aria-label="ClimaNest assistant">
            {activeFlow === 'overview' && (
              <div className="dashboard-top">
                <div className="hero-intro">
                  <div className="hero-text">
                    <span className="hero-eyebrow"><span className="pulse-dot"/> YOUR SAFETY COMPANION</span>
                    <h2>Every safer step <em>starts here.</em></h2>
                    <p>Tell us what's happening, choose a quick action, or explore how to prepare. No long questions needed.</p>
                    <div className="hero-buttons">
                      <button className="hero-primary" type="button" onClick={() => openFlow('emergency')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Zap size={14} /> I need help now <ArrowRight size={14} />
                      </button>
                      <button className="hero-secondary" type="button" onClick={() => openFlow('prepare')}>Explore preparedness</button>
                    </div>
                  </div>
                  <div className="hero-graphic" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-center"><Home size={38} /><span><Sparkles size={16} /></span></div><span className="orbit-pin pin-1"><ShieldCheck size={14} /></span><span className="orbit-pin pin-2"><Sparkles size={14} /></span></div>
                </div>
                <div className="section-heading"><div><span className="tiny-kicker">HOW CAN WE HELP?</span><h3>Choose your next step</h3></div><span className="section-hint">Tap an option to begin</span></div>
                <div className="journey-grid">
                  {[
                    { key:'emergency', Icon: ShieldAlert, label:'Emergency help', desc:'Urgent guidance for floods, fire, heat & more', cls:'urgent' },
                    { key:'prepare', Icon: Home, label:'Prepare my home', desc:'A simple checklist for peace of mind', cls:'prepare' },
                    { key:'report', Icon: Camera, label:'Report a hazard', desc:'Describe a concern or attach a photo', cls:'report' },
                    { key:'alert', Icon: BellRing, label:'Understand an alert', desc:'Get an explanation of a warning', cls:'alert' },
                  ].map(({ key, Icon, label, desc, cls }) => (
                    <button type="button" className={`journey-card ${cls}`} key={key} onClick={() => openFlow(key)}>
                      <span className="journey-icon"><Icon size={18} /></span><span className="journey-copy"><strong>{label}</strong><small>{desc}</small></span><span className="journey-arrow" aria-hidden="true"><ArrowUpRight size={15} /></span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeFlow === 'emergency' && (
              <section className="flow-panel" aria-labelledby="flow-title">
                <div className="flow-heading"><div><span className="tiny-kicker">SAFETY FIRST</span><h2 id="flow-title">What emergency are you facing?</h2></div><button className="flow-back" type="button" onClick={() => openFlow('overview')}>← Back</button></div>
                <p className="flow-alert">If anyone is in immediate danger, contact local emergency services. Do not wait for the AI.</p>
                <div className="emergency-grid">
                  {emergencyActions.map(({ Icon, title, description, prompt, style }) => <button key={title} type="button" disabled={busy} className={`emergency-action ${style}`} onClick={() => sendMessage(prompt)}>
                    <span className="emergency-action-icon"><Icon size={18} /></span><span className="emergency-action-copy"><strong>{title}</strong><small>{description}</small></span><span className="emergency-action-arrow">→</span>
                  </button>)}
                </div>
                <p className="flow-footnote">Quick guidance does not mean local conditions have been verified.</p>
              </section>
            )}

            {activeFlow === 'prepare' && (
              <section className="flow-panel" aria-labelledby="flow-title">
                <div className="flow-heading"><div><span className="tiny-kicker">BUILD YOUR READINESS</span><h2 id="flow-title">Your 3-step home safety starter</h2></div><button className="flow-back" type="button" onClick={() => openFlow('overview')}>← Back</button></div>
                <p className="flow-subtitle">Small actions help you prepare. Tick an item only after completing it.</p>
                <div className="mission-tasks">
                  {taskItems.map((task) => <div className="mission-row" key={task.id}>
                    <label><input type="checkbox" checked={completedTasks.includes(task.id)} onChange={() => toggleTask(task.id)} /><span>{task.label}</span></label>
                    <button type="button" disabled={busy} onClick={() => sendMessage(task.prompt)}>Get help →</button>
                  </div>)}
                </div>
                <div className="mission-progress"><span style={{width:`${tasksDone / taskItems.length * 100}%`}}/></div>
                <p className="flow-footnote">{tasksDone} of {taskItems.length} completed · This progress stays in this browser session only and is not a Safe Score.</p>
              </section>
            )}

            {activeFlow === 'report' && (
              <section className="flow-panel" aria-labelledby="flow-title">
                <div className="flow-heading"><div><span className="tiny-kicker">SHARE WHAT YOU NOTICE</span><h2 id="flow-title">Describe or show a hazard</h2></div><button className="flow-back" type="button" onClick={() => openFlow('overview')}>← Back</button></div>
                <p className="flow-subtitle">Attach a photo or type what you observed. ClimaNest can describe visible concerns and suggest general precautions.</p>
                <div className="flow-actions"><button type="button" className="flow-action-main" disabled={busy} onClick={() => imageInputRef.current?.click()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Camera size={15} /> Choose a photo</button><button type="button" className="flow-action-quiet" onClick={() => inputRef.current?.focus()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Pencil size={15} /> Describe it in text</button></div>
                <p className="flow-footnote">This does not submit a report to Safe Net Hub. Photos cannot establish that a place or person is safe.</p>
              </section>
            )}

            {activeFlow === 'alert' && (
              <section className="flow-panel" aria-labelledby="flow-title">
                <div className="flow-heading"><div><span className="tiny-kicker">MAKE SENSE OF WARNINGS</span><h2 id="flow-title">Understand a weather alert</h2></div><button className="flow-back" type="button" onClick={() => openFlow('overview')}>← Back</button></div>
                <p className="flow-subtitle">Paste the text of an official warning into the message box. I'll explain its wording and general precautions, while noting what cannot be verified.</p>
                <div className="flow-actions"><button type="button" className="flow-action-main" onClick={() => inputRef.current?.focus()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Keyboard size={15} /> Paste alert text below <ArrowRight size={14} /></button><button type="button" className="flow-action-quiet" onClick={promptForWeather} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CloudSun size={15} /> Check a city's forecast</button></div>
                <p className="flow-footnote">ClimaNest does not currently check live official emergency alerts. Follow the issuing authority.</p>
              </section>
            )}

            {activeFlow === 'conversation' && (
              <div className="conversation-shortcuts"><div><span className="tiny-kicker">QUICK RESPONSE</span><strong>Need emergency guidance?</strong></div><div className="shortcut-buttons">
                {emergencyActions.map(({ Icon, title, description, prompt }) => <button title={description} key={title} type="button" disabled={busy} onClick={() => sendMessage(prompt)}><span><Icon size={13} /></span> {title}</button>)}
              </div></div>
            )}

            <div className="conversation-heading">
              <div><span className="heading-spark"><Sparkles size={16} /></span><strong>Conversation</strong><span className="conversation-count">{messages.filter((m) => m.role === 'user').length} messages sent</span></div>
              {messages.length > 0 && <button type="button" onClick={() => openFlow('overview')}>Explore actions ↗</button>}
            </div>
            <div className="conversation" ref={conversationRef} role="log" aria-label="Conversation history" aria-live="polite" aria-relevant="additions">
              {messages.length === 0 && <div className="conversation-empty"><span><Sparkles size={18} /></span><div><strong>Ask anything about staying safe.</strong><p>Try one of these to get started:</p></div><div className="starter-prompts">
                {suggestions.map(({ Icon, title, prompt }) => <button type="button" key={title} disabled={busy} onClick={() => sendMessage(prompt)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon size={14} /> {title} <span>↗</span></button>)}
              </div></div>}
              {messages.map((message,index) => <article key={`${index}-${message.role}`} className={`message-row ${message.role}`}>
                {message.role === 'assistant' && <span className="avatar assistant-avatar"><BrandMark /></span>}
                <div className="message-content"><span className="message-time">{message.role === 'user' ? 'You' : 'ClimaNest Companion'}</span><div className={`message-bubble ${message.role} ${message.mode === 'emergency' ? 'is-emergency' : ''}`}>
                  {message.role === 'assistant' ? <div className="answer-text">{renderRichText(message.content)}</div> : <><p>{message.content}</p>{message.imageUrl && <img className="message-image" src={message.imageUrl} alt="Submitted hazard photo" />}</>}
                  {message.role === 'assistant' && message.mode && message.mode !== 'error' && <span className={`answer-mode ${message.mode}`}>{message.mode === 'emergency' ? '⚠ General emergency guidance' : message.mode === 'weather' ? '☁ Weather data' : message.mode === 'image' ? '◉ Image observations · verify locally' : '✧ Knowledge-base answer'}</span>}
                  {message.role === 'assistant' && Array.isArray(message.sources) && message.sources.length > 0 && <details className="sources"><summary>Sources ({message.sources.length})</summary><ul>{message.sources.map((source,i) => <li key={i}>{source}</li>)}</ul></details>}
                  {message.role === 'assistant' && message.mode !== 'error' && <div className="message-tools"><button type="button" onClick={() => speaking ? stopSpeaking() : speakText(message.content)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>{speaking ? <><Square size={12} /> Stop</> : <><Volume2 size={13} /> Read aloud</>}</button><button type="button" onClick={() => copyAnswer(message.content)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Copy size={12} /> Copy</button></div>}
                </div></div>
                {message.role === 'user' && <span className="avatar user-avatar">Y</span>}
              </article>)}
              {busy && <div className="message-row assistant"><span className="avatar assistant-avatar"><BrandMark /></span><div className="typing-bubble" role="status"><span/><span/><span/><small>{analyzingImage ? 'Checking the photo for visible hazards…' : 'Finding the most relevant guidance…'}</small></div></div>}
            </div>

            {error && <div className="error-banner" role="alert"><span><AlertTriangle size={16} /></span><p>{error}</p><button type="button" aria-label="Dismiss error" onClick={() => setError('')}><X size={16} /></button></div>}
            {selectedImage && <div className="selected-image"><img src={selectedImage.previewUrl} alt="Selected photo preview"/><span>{selectedImage.file.name}</span><button type="button" onClick={removeSelectedImage} aria-label="Remove selected image"><X size={14} /></button><button type="button" disabled={busy} onClick={analyzeSelectedImage}>Analyze photo →</button></div>}
            <div className="composer-zone"><form className="composer" onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="chat-question">Ask ClimaNest</label>
              <input ref={imageInputRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageSelection} disabled={busy} aria-label="Select photo"/>
              <button type="button" className="composer-tool" title="Upload a photo" aria-label="Upload a photo" onClick={() => imageInputRef.current?.click()} disabled={busy}><Paperclip size={18} /></button>
              <button type="button" className={`composer-tool mic-tool ${listening?'listening':''}`} title="Voice input" aria-label={listening ? 'Stop voice input' : 'Speak a question'} disabled={busy} onClick={toggleVoiceInput}>{listening ? <Square size={15} /> : <Mic size={18} />}</button>
              <textarea ref={inputRef} id="chat-question" rows={1} value={question} onChange={(event)=>setQuestion(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder={listening ? 'Listening… speak now' : 'Describe your situation or ask a question…'} maxLength={2000} disabled={busy}/>
              <button type="submit" className="send-button" disabled={busy || (!question.trim() && !selectedImage)} aria-label={selectedImage?'Analyze photo':'Send message'} style={{ display: 'grid', placeItems: 'center' }}>{busy ? '…' : <Send size={17} />}</button>
            </form><div className="composer-meta"><span>↵ to send · Shift + ↵ for a new line</span><span>AI guidance is not a verified emergency alert</span></div></div>
          </section>

          <aside className="info-rail" aria-label="Additional assistance">
            <section className="rail-card readiness-card"><div className="rail-card-heading"><span className="rail-icon readiness-icon"><Check size={18} /></span><div><span className="tiny-kicker">YOUR NEXT STEPS</span><h3>Ready starts small.</h3></div></div><div className="progress-line"><span style={{width:`${tasksDone/3*100}%`}}/></div><div className="progress-label"><strong>{tasksDone} / 3</strong><span>Starter tasks completed</span></div><div className="readiness-items">{taskItems.map((task) => <label key={task.id}><input type="checkbox" checked={completedTasks.includes(task.id)} onChange={() => toggleTask(task.id)}/><span>{task.label}</span></label>)}</div><button className="rail-link" type="button" onClick={() => openFlow('prepare')}>Explore checklist <span>→</span></button><p className="rail-fine">Session-only checklist · Not an official Safe Score</p></section>
            <section className="rail-card forecast-card"><div className="rail-card-heading"><span className="rail-icon weather-icon"><CloudSun size={20} /></span><div><span className="tiny-kicker">LOCAL WEATHER</span><h3>Look ahead</h3></div></div><p>See current conditions or a forecast for the city you choose.</p><button className="rail-link" type="button" disabled={busy} onClick={promptForWeather}>Check city forecast <span>→</span></button><p className="rail-fine">OpenWeather data requires internet access</p></section>
            <section className="rail-card tool-card"><div className="rail-card-heading"><span className="rail-icon tool-icon"><Sparkles size={18} /></span><div><span className="tiny-kicker">MULTIMODAL TOOLS</span><h3>More than a chat</h3></div></div><div className="tool-entry"><span><Mic size={16} /></span><div><strong>Speak your situation</strong><small>Transcribe before sending</small></div></div><div className="tool-entry"><span><Camera size={16} /></span><div><strong>Share a photo</strong><small>Describe visible hazards</small></div></div><div className="tool-entry"><span><Volume2 size={16} /></span><div><strong>Listen to guidance</strong><small>Replay the response in audio</small></div></div><label className="auto-voice"><input type="checkbox" checked={autoSpeak} onChange={(event) => { setAutoSpeak(event.target.checked); if (!event.target.checked) stopSpeaking() }} /><span>Read new replies aloud <small>First 320 characters · browser speech</small></span></label></section>
            <section className="transparency-note"><span><Info size={16} /></span><p>Important: ClimaNest cannot confirm live shelter availability, evacuation routes, or official alerts in this standalone prototype.</p></section>
          </aside>
        </div>
      </section>
    </main>
  )
}

export default App
