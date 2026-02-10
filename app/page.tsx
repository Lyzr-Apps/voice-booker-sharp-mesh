'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { FiMic, FiPhone, FiPhoneOff, FiAlertCircle, FiInfo, FiVolume2 } from 'react-icons/fi'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

// ---- Theme ----
const THEME_VARS = {
  '--background': '20 30% 4%',
  '--foreground': '35 20% 90%',
  '--card': '20 25% 7%',
  '--card-foreground': '35 20% 90%',
  '--popover': '20 25% 10%',
  '--popover-foreground': '35 20% 90%',
  '--primary': '35 20% 90%',
  '--primary-foreground': '20 30% 8%',
  '--secondary': '20 20% 12%',
  '--secondary-foreground': '35 20% 90%',
  '--accent': '36 60% 31%',
  '--accent-foreground': '35 20% 95%',
  '--destructive': '0 63% 31%',
  '--destructive-foreground': '0 0% 98%',
  '--muted': '20 18% 15%',
  '--muted-foreground': '35 15% 55%',
  '--border': '20 18% 16%',
  '--input': '20 20% 20%',
  '--ring': '36 60% 31%',
  '--radius': '0.5rem',
} as React.CSSProperties

// ---- Constants ----
const VOICE_AGENT_ID = '698ac4dd0e4cf2bf7e7911ec'
const SESSION_START_URL = 'https://voice-sip.studio.lyzr.ai/session/start'

// ---- Types ----
interface TranscriptEntry {
  id: string
  role: 'user' | 'agent'
  text: string
  timestamp: string
}

type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'listening' | 'agent-speaking' | 'processing' | 'disconnected' | 'error'

// ---- Sample Data ----
const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { id: 's1', role: 'agent', text: 'Welcome to The Heritage Grand. I am your personal concierge. How may I assist you with your stay today?', timestamp: '10:30 AM' },
  { id: 's2', role: 'user', text: 'Hello, I would like to book a deluxe suite for two nights starting this Friday.', timestamp: '10:30 AM' },
  { id: 's3', role: 'agent', text: 'Certainly. I have a lovely Deluxe Heritage Suite available for Friday and Saturday nights. It features a king-size four-poster bed, marble bathroom with soaking tub, and a private balcony overlooking the gardens. The nightly rate is $450. Shall I proceed with the reservation?', timestamp: '10:31 AM' },
  { id: 's4', role: 'user', text: 'That sounds wonderful. Yes, please go ahead. Could you also arrange an airport transfer for Friday afternoon?', timestamp: '10:31 AM' },
  { id: 's5', role: 'agent', text: 'Of course. I have reserved the Deluxe Heritage Suite for two nights beginning Friday. I will also arrange a luxury sedan transfer from the airport. What time does your flight arrive?', timestamp: '10:32 AM' },
]

// ---- Helper: generate unique ids without Math.random in render ----
let idCounter = 0
function generateId(): string {
  idCounter += 1
  return 'msg-' + idCounter.toString(36) + '-' + Date.now().toString(36)
}

// ---- Voice Orb Component ----
function VoiceOrb({ status, audioLevel }: { status: ConnectionStatus; audioLevel: number }) {
  const isActive = status === 'listening' || status === 'agent-speaking' || status === 'processing'
  const isAgentSpeaking = status === 'agent-speaking'
  const isListening = status === 'listening'
  const clampedLevel = Math.min(1, Math.max(0, audioLevel))

  const baseSize = 160
  const pulseScale = isListening ? 1 + clampedLevel * 0.15 : isAgentSpeaking ? 1.05 : 1

  return (
    <div className="relative flex items-center justify-center" style={{ width: baseSize + 80, height: baseSize + 80 }}>
      {/* Outer ambient glow rings */}
      {isActive && (
        <>
          <div className="absolute rounded-full animate-ping" style={{ width: baseSize + 60, height: baseSize + 60, backgroundColor: 'hsl(36 60% 31% / 0.08)', animationDuration: '3s' }} />
          <div className="absolute rounded-full animate-ping" style={{ width: baseSize + 40, height: baseSize + 40, backgroundColor: 'hsl(36 60% 31% / 0.12)', animationDuration: '2s', animationDelay: '0.5s' }} />
        </>
      )}

      {/* Glow behind orb */}
      <div className="absolute rounded-full transition-all duration-500" style={{ width: baseSize + 20, height: baseSize + 20, background: isAgentSpeaking ? 'radial-gradient(circle, hsl(36 60% 31% / 0.4) 0%, transparent 70%)' : isListening ? 'radial-gradient(circle, hsl(35 20% 90% / 0.15) 0%, transparent 70%)' : 'radial-gradient(circle, hsl(36 60% 31% / 0.1) 0%, transparent 70%)', transform: `scale(${pulseScale})` }} />

      {/* Main orb */}
      <div className="absolute rounded-full transition-all duration-300 flex items-center justify-center" style={{ width: baseSize, height: baseSize, background: isAgentSpeaking ? 'radial-gradient(circle at 35% 35%, hsl(36 60% 40%), hsl(36 60% 25%))' : isListening ? 'radial-gradient(circle at 35% 35%, hsl(35 20% 50%), hsl(20 25% 20%))' : status === 'connecting' || status === 'processing' ? 'radial-gradient(circle at 35% 35%, hsl(20 25% 20%), hsl(20 25% 12%))' : 'radial-gradient(circle at 35% 35%, hsl(20 25% 15%), hsl(20 30% 8%))', boxShadow: isAgentSpeaking ? '0 0 60px hsl(36 60% 31% / 0.5), 0 0 120px hsl(36 60% 31% / 0.2), inset 0 -4px 12px hsl(36 60% 20% / 0.3)' : isListening ? '0 0 40px hsl(35 20% 90% / 0.15), inset 0 -4px 12px hsl(20 25% 10% / 0.3)' : '0 0 20px hsl(20 25% 10% / 0.3), inset 0 -4px 12px hsl(20 25% 5% / 0.3)', transform: `scale(${pulseScale})`, border: '1px solid hsl(36 60% 31% / 0.2)' }}>

        {/* Audio level bars when listening */}
        {isListening && (
          <div className="flex items-center gap-1">
            {[0, 1, 2, 3, 4].map((i) => {
              const barHeight = 20 + clampedLevel * 30 * (i === 2 ? 1.2 : i === 1 || i === 3 ? 0.9 : 0.6)
              return (
                <div key={i} className="rounded-full transition-all duration-100" style={{ width: 4, height: barHeight, backgroundColor: 'hsl(35 20% 90% / 0.8)' }} />
              )
            })}
          </div>
        )}

        {/* Agent speaking wave visualization */}
        {isAgentSpeaking && (
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-full animate-pulse" style={{ width: 4, height: 20 + (i === 2 ? 20 : i === 1 || i === 3 ? 14 : 8), backgroundColor: 'hsl(35 20% 95% / 0.9)', animationDelay: `${i * 150}ms`, animationDuration: '0.8s' }} />
            ))}
          </div>
        )}

        {/* Processing spinner */}
        {(status === 'connecting' || status === 'processing') && (
          <div className="animate-spin rounded-full border-2 border-transparent" style={{ width: 40, height: 40, borderTopColor: 'hsl(36 60% 31%)', borderRightColor: 'hsl(36 60% 31% / 0.3)' }} />
        )}

        {/* Idle microphone icon */}
        {(status === 'idle' || status === 'disconnected') && (
          <FiMic className="w-12 h-12" style={{ color: 'hsl(35 20% 60%)' }} />
        )}

        {/* Error icon */}
        {status === 'error' && (
          <FiAlertCircle className="w-12 h-12" style={{ color: 'hsl(0 63% 45%)' }} />
        )}
      </div>
    </div>
  )
}

// ---- Status Label ----
function StatusLabel({ status }: { status: ConnectionStatus }) {
  const labels: Record<ConnectionStatus, string> = {
    'idle': 'Ready to Connect',
    'connecting': 'Connecting...',
    'connected': 'Connected',
    'listening': 'Listening...',
    'agent-speaking': 'Concierge Speaking...',
    'processing': 'Processing...',
    'disconnected': 'Call Ended',
    'error': 'Connection Error',
  }

  const dotColor: Record<ConnectionStatus, string> = {
    'idle': 'bg-muted-foreground',
    'connecting': 'bg-yellow-600',
    'connected': 'bg-emerald-600',
    'listening': 'bg-emerald-500',
    'agent-speaking': 'bg-amber-500',
    'processing': 'bg-yellow-600',
    'disconnected': 'bg-muted-foreground',
    'error': 'bg-red-500',
  }

  return (
    <div className="flex items-center gap-2">
      <span className={`inline-block w-2 h-2 rounded-full ${dotColor[status]} ${status === 'connecting' || status === 'processing' ? 'animate-pulse' : ''}`} />
      <span className="text-sm font-sans font-medium text-muted-foreground tracking-wide uppercase">{labels[status]}</span>
    </div>
  )
}

// ---- Transcript Panel ----
function TranscriptPanel({ entries }: { entries: TranscriptEntry[] }) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [entries])

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <FiInfo className="w-5 h-5 mb-2 opacity-50" />
        <p className="text-sm font-sans">Conversation transcript will appear here</p>
      </div>
    )
  }

  return (
    <div ref={scrollRef} className="max-h-80 overflow-y-auto pr-2 space-y-4 scrollbar-thin">
      {entries.map((entry) => (
        <div key={entry.id} className={`flex gap-3 ${entry.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-sans font-medium ${entry.role === 'agent' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-secondary-foreground'}`}>
            {entry.role === 'agent' ? 'C' : 'Y'}
          </div>
          <div className={`max-w-[80%] ${entry.role === 'user' ? 'text-right' : 'text-left'}`}>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-sans font-medium text-muted-foreground">
                {entry.role === 'agent' ? 'Concierge' : 'You'}
              </span>
              <span className="text-xs text-muted-foreground opacity-60">{entry.timestamp}</span>
            </div>
            <div className={`rounded-xl px-4 py-2.5 text-sm font-sans leading-relaxed ${entry.role === 'agent' ? 'bg-secondary text-secondary-foreground rounded-tl-sm' : 'bg-accent/20 text-foreground rounded-tr-sm'}`}>
              {entry.text}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ---- Agent Info Panel ----
function AgentInfoPanel({ status }: { status: ConnectionStatus }) {
  const isActive = status !== 'idle' && status !== 'disconnected' && status !== 'error'

  return (
    <Card className="bg-card border-border/50">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
              <FiVolume2 className="w-4 h-4 text-accent-foreground" style={{ color: 'hsl(36 60% 50%)' }} />
            </div>
            <div>
              <p className="text-sm font-sans font-medium text-foreground">Hotel Concierge Agent</p>
              <p className="text-xs font-sans text-muted-foreground">Voice-powered booking and concierge service</p>
            </div>
          </div>
          <Badge variant="outline" className={`text-xs font-sans ${isActive ? 'border-emerald-700 text-emerald-400' : 'border-border text-muted-foreground'}`}>
            {isActive ? 'Active' : 'Standby'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}

// ---- Main Page ----
export default function Home() {
  const [status, setStatus] = useState<ConnectionStatus>('idle')
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [audioLevel, setAudioLevel] = useState(0)
  const [showSampleData, setShowSampleData] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sampleRateRef = useRef(24000)
  const animFrameRef = useRef<number>(0)
  const audioQueueRef = useRef<Float32Array[]>([])
  const isPlayingRef = useRef(false)
  const playbackContextRef = useRef<AudioContext | null>(null)

  // Cleanup function
  const cleanup = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = 0
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect()
      analyserRef.current = null
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop())
      mediaStreamRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (playbackContextRef.current && playbackContextRef.current.state !== 'closed') {
      playbackContextRef.current.close().catch(() => {})
      playbackContextRef.current = null
    }
    audioQueueRef.current = []
    isPlayingRef.current = false
    setAudioLevel(0)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup()
    }
  }, [cleanup])

  // Audio level monitor
  const startAudioLevelMonitor = useCallback((analyser: AnalyserNode) => {
    const dataArray = new Uint8Array(analyser.frequencyBinCount)
    const tick = () => {
      analyser.getByteFrequencyData(dataArray)
      let sum = 0
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i]
      }
      const avg = sum / dataArray.length / 255
      setAudioLevel(avg)
      animFrameRef.current = requestAnimationFrame(tick)
    }
    tick()
  }, [])

  // Process audio queue for playback
  const processAudioQueue = useCallback(() => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return
    isPlayingRef.current = true

    const playNext = () => {
      if (audioQueueRef.current.length === 0) {
        isPlayingRef.current = false
        setStatus(prev => prev === 'agent-speaking' ? 'listening' : prev)
        return
      }

      const chunk = audioQueueRef.current.shift()
      if (!chunk) {
        isPlayingRef.current = false
        return
      }

      try {
        if (!playbackContextRef.current || playbackContextRef.current.state === 'closed') {
          playbackContextRef.current = new AudioContext({ sampleRate: sampleRateRef.current })
        }
        const ctx = playbackContextRef.current
        const buffer = ctx.createBuffer(1, chunk.length, sampleRateRef.current)
        buffer.getChannelData(0).set(chunk)
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.connect(ctx.destination)
        src.onended = playNext
        src.start()
        setStatus('agent-speaking')
      } catch {
        isPlayingRef.current = false
      }
    }

    playNext()
  }, [])

  // Play received audio
  const playAudioChunk = useCallback((base64Audio: string) => {
    try {
      const binaryString = atob(base64Audio)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      const pcm16 = new Int16Array(bytes.buffer)
      const float32 = new Float32Array(pcm16.length)
      for (let i = 0; i < pcm16.length; i++) {
        float32[i] = pcm16[i] / 32768
      }
      audioQueueRef.current.push(float32)
      processAudioQueue()
    } catch {
      // Silently ignore audio decode errors
    }
  }, [processAudioQueue])

  // Start voice session
  const startSession = useCallback(async () => {
    try {
      setStatus('connecting')
      setErrorMessage('')
      setTranscript([])

      // 1. Start session via HTTP
      const res = await fetch(SESSION_START_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error('Failed to start voice session: ' + res.statusText)
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sr = data?.audioConfig?.sampleRate ?? 24000
      sampleRateRef.current = sr

      if (!wsUrl) {
        throw new Error('No WebSocket URL received from session start')
      }

      // 2. Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: sr,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      mediaStreamRef.current = stream

      // 3. Set up audio context for recording
      const audioCtx = new AudioContext({ sampleRate: sr })
      audioContextRef.current = audioCtx

      const source = audioCtx.createMediaStreamSource(stream)
      sourceRef.current = source

      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 256
      analyserRef.current = analyser
      source.connect(analyser)

      const processor = audioCtx.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor

      // 4. Connect WebSocket
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setStatus('listening')

        // Start sending audio once connected
        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return
          const inputData = e.inputBuffer.getChannelData(0)
          const pcm16 = new Int16Array(inputData.length)
          for (let i = 0; i < inputData.length; i++) {
            const s = Math.max(-1, Math.min(1, inputData[i]))
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
          }
          const uint8 = new Uint8Array(pcm16.buffer)
          let binary = ''
          const chunkSize = 8192
          for (let offset = 0; offset < uint8.length; offset += chunkSize) {
            const slice = uint8.subarray(offset, Math.min(offset + chunkSize, uint8.length))
            binary += String.fromCharCode.apply(null, Array.from(slice))
          }
          const base64 = btoa(binary)
          ws.send(JSON.stringify({
            type: 'audio',
            audio: base64,
            sampleRate: sr,
          }))
        }

        source.connect(processor)
        processor.connect(audioCtx.destination)
        startAudioLevelMonitor(analyser)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          switch (msg.type) {
            case 'audio':
              if (msg.audio) {
                playAudioChunk(msg.audio)
              }
              break
            case 'transcript': {
              const role: 'user' | 'agent' = msg.role === 'user' ? 'user' : 'agent'
              const text = msg.text || msg.content || ''
              if (text.trim()) {
                setTranscript(prev => {
                  // Check if this is updating an existing partial transcript
                  const lastEntry = prev.length > 0 ? prev[prev.length - 1] : null
                  if (lastEntry && lastEntry.role === role && msg.partial) {
                    const updated = [...prev]
                    updated[updated.length - 1] = { ...lastEntry, text }
                    return updated
                  }
                  const now = new Date()
                  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  return [...prev, { id: generateId(), role, text, timestamp: timeStr }]
                })
              }
              break
            }
            case 'thinking':
              setStatus('processing')
              break
            case 'clear':
              // Clear current processing state
              break
            case 'error':
              setErrorMessage(msg.message || msg.error || 'An error occurred')
              break
          }
        } catch {
          // Ignore parse errors
        }
      }

      ws.onerror = () => {
        setStatus('error')
        setErrorMessage('WebSocket connection error. Please try again.')
      }

      ws.onclose = () => {
        if (status !== 'idle') {
          setStatus('disconnected')
        }
        cleanup()
      }
    } catch (err: unknown) {
      setStatus('error')
      const msg = err instanceof Error ? err.message : 'Failed to start voice session'
      setErrorMessage(msg)
      cleanup()
    }
  }, [cleanup, startAudioLevelMonitor, playAudioChunk, status])

  // End session
  const endSession = useCallback(() => {
    cleanup()
    setStatus('disconnected')
  }, [cleanup])

  // Start new conversation
  const resetSession = useCallback(() => {
    cleanup()
    setTranscript([])
    setStatus('idle')
    setErrorMessage('')
    setAudioLevel(0)
  }, [cleanup])

  const isCallActive = status === 'listening' || status === 'agent-speaking' || status === 'processing' || status === 'connected' || status === 'connecting'
  const displayTranscript = showSampleData && transcript.length === 0 ? SAMPLE_TRANSCRIPT : transcript

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans">
      {/* Ambient background decoration */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-[0.03]" style={{ background: 'radial-gradient(circle, hsl(36 60% 50%), transparent)' }} />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 rounded-full opacity-[0.02]" style={{ background: 'radial-gradient(circle, hsl(36 60% 40%), transparent)' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-[0.015]" style={{ background: 'radial-gradient(circle, hsl(27 61% 35%), transparent)' }} />
      </div>

      <div className="relative z-10 max-w-2xl mx-auto min-h-screen flex flex-col">
        {/* Header */}
        <header className="flex items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-2xl font-serif font-semibold tracking-tight text-foreground">HotelVoice</h1>
            <p className="text-xs font-sans text-muted-foreground tracking-wide mt-0.5">Personal Concierge</p>
          </div>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-toggle" className="text-xs font-sans text-muted-foreground cursor-pointer">Sample Data</Label>
            <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
          </div>
        </header>

        <Separator className="opacity-50" />

        {/* Main Content */}
        <main className="flex-1 flex flex-col items-center px-6 py-6">

          {/* Call Ended / Summary View */}
          {status === 'disconnected' && transcript.length > 0 ? (
            <div className="w-full flex flex-col items-center gap-6 animate-in fade-in duration-500">
              <div className="text-center mb-2">
                <h2 className="text-xl font-serif font-semibold text-foreground mb-1">Conversation Complete</h2>
                <p className="text-sm font-sans text-muted-foreground">Your call with the concierge has ended</p>
              </div>

              {/* Booking Summary Card */}
              <Card className="w-full bg-card border-border/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-serif font-semibold">Conversation Transcript</CardTitle>
                  <CardDescription className="font-sans text-sm">{transcript.length} messages exchanged</CardDescription>
                </CardHeader>
                <CardContent>
                  <TranscriptPanel entries={transcript} />
                </CardContent>
              </Card>

              <Button onClick={resetSession} className="bg-accent text-accent-foreground hover:bg-accent/90 font-sans font-medium px-8 py-5 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-amber-900/20">
                <FiPhone className="w-4 h-4 mr-2" />
                Start New Conversation
              </Button>
            </div>
          ) : (
            <>
              {/* Welcome / Active Call View */}
              <div className="flex-1 flex flex-col items-center justify-center w-full gap-6">

                {/* Welcome text when idle */}
                {status === 'idle' && (
                  <div className="text-center mb-4 animate-in fade-in duration-700">
                    <h2 className="text-3xl font-serif font-semibold text-foreground mb-3 tracking-tight">Welcome, Guest</h2>
                    <p className="text-sm font-sans text-muted-foreground max-w-sm mx-auto leading-relaxed">Tap below to speak with your personal hotel concierge. Book rooms, request services, or ask about amenities.</p>
                  </div>
                )}

                {/* Voice Orb */}
                <div className="relative flex flex-col items-center gap-5">
                  <button onClick={isCallActive ? undefined : startSession} disabled={isCallActive} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-transform duration-200 active:scale-95 disabled:cursor-default cursor-pointer" aria-label={isCallActive ? 'Call in progress' : 'Start voice call'}>
                    <VoiceOrb status={status} audioLevel={audioLevel} />
                  </button>

                  <StatusLabel status={status} />

                  {status === 'idle' && !showSampleData && (
                    <p className="text-xs font-sans text-muted-foreground animate-pulse">Tap the microphone to begin</p>
                  )}
                </div>

                {/* Error message */}
                {status === 'error' && errorMessage && (
                  <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-3 max-w-sm">
                    <FiAlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
                    <p className="text-sm font-sans text-destructive">{errorMessage}</p>
                  </div>
                )}

                {/* End Call Button */}
                {isCallActive && (
                  <Button onClick={endSession} variant="destructive" className="mt-2 font-sans font-medium px-6 py-5 rounded-xl transition-all duration-300">
                    <FiPhoneOff className="w-4 h-4 mr-2" />
                    End Call
                  </Button>
                )}

                {/* Error retry */}
                {status === 'error' && (
                  <Button onClick={resetSession} variant="outline" className="font-sans font-medium px-6 py-5 rounded-xl border-border">
                    Try Again
                  </Button>
                )}
              </div>

              {/* Live Transcript */}
              {(displayTranscript.length > 0 || isCallActive) && (
                <Card className="w-full bg-card border-border/50 mt-6">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base font-serif font-semibold">Live Transcript</CardTitle>
                      {isCallActive && (
                        <Badge variant="outline" className="border-emerald-700/50 text-emerald-400 text-xs font-sans animate-pulse">
                          Live
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <TranscriptPanel entries={displayTranscript} />
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </main>

        {/* Footer: Agent Info */}
        <footer className="px-6 pb-6 pt-2">
          <AgentInfoPanel status={status} />
        </footer>
      </div>
    </div>
  )
}
