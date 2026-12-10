import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioLines, Mic, MicOff } from 'lucide-react'
import { detectPitch } from '../lib/tuner'

const tunings: Record<string, { label: string; strings: string[] }> = {
  'Violão / Guitarra': { label: 'Padrão · E A D G B E', strings: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  'Contrabaixo 4 cordas': { label: 'Padrão · E A D G', strings: ['E1', 'A1', 'D2', 'G2'] },
  'Contrabaixo 5 cordas': { label: 'Padrão · B E A D G', strings: ['B0', 'E1', 'A1', 'D2', 'G2'] },
  'Ukulele': { label: 'Padrão · G C E A', strings: ['G4', 'C4', 'E4', 'A4'] },
  'Cavaquinho': { label: 'Ré maior · D G B D', strings: ['D3', 'G3', 'B3', 'D4'] },
  'Violino': { label: 'Padrão · G D A E', strings: ['G3', 'D4', 'A4', 'E5'] },
  'Cromático': { label: 'Todas as notas', strings: [] },
}
const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
function frequencyToNote(frequency: number) {
  const midi = Math.round(69 + 12 * Math.log2(frequency / 440))
  const note = noteNames[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 1
  const target = 440 * Math.pow(2, (midi - 69) / 12)
  return { name: note, octave, cents: Math.round(1200 * Math.log2(frequency / target)), target }
}
function noteToFrequency(note: string) {
  const match = note.match(/^([A-G])(#?)(-?\d+)$/)
  if (!match) return 0
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  const midi = (Number(match[3]) + 1) * 12 + semitones[match[1]] + (match[2] ? 1 : 0)
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export default function Tuner() {
  const [instrument, setInstrument] = useState('Violão / Guitarra')
  const [frequency, setFrequency] = useState<number | null>(null)
  const [note, setNote] = useState<ReturnType<typeof frequencyToNote> | null>(null)
  const [status, setStatus] = useState<'idle' | 'listening' | 'error'>('idle')
  const [message, setMessage] = useState('Ative o microfone e toque uma corda.')
  const [selectedString, setSelectedString] = useState('')
  const [permissionError, setPermissionError] = useState('')
  const streamRef = useRef<MediaStream | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const frameRef = useRef<number | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)

  const stop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    analyserRef.current = null
    const context = contextRef.current
    contextRef.current = null
    if (context && context.state !== 'closed') void context.close()
    setStatus('idle')
    setFrequency(null)
    setNote(null)
    setMessage('Microfone desligado.')
  }, [])

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach(track => track.stop())
    if (contextRef.current && contextRef.current.state !== 'closed') void contextRef.current.close()
  }, [])

  const start = async () => {
    setPermissionError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error')
      setPermissionError('Este navegador não disponibilizou o microfone. Abra o MUSIKA por uma conexão segura (HTTPS) e tente novamente.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      streamRef.current = stream
      const context = new AudioContext()
      contextRef.current = context
      await context.resume()
      const source = context.createMediaStreamSource(stream)
      const analyser = context.createAnalyser()
      analyser.fftSize = 4096
      analyser.smoothingTimeConstant = 0.15
      source.connect(analyser)
      analyserRef.current = analyser
      const buffer = new Float32Array(analyser.fftSize)
      setStatus('listening')
      setMessage('Ouvindo… toque uma corda isoladamente.')
      const update = () => {
        if (!analyserRef.current || !contextRef.current) return
        analyserRef.current.getFloatTimeDomainData(buffer)
        const detected = detectPitch(buffer, contextRef.current.sampleRate, { minFrequency: 28, maxFrequency: 1400, threshold: 0.78 })
        if (detected) {
          const result = frequencyToNote(detected)
          setFrequency(detected)
          setNote(result)
          setMessage(Math.abs(result.cents) <= 5 ? 'Afinação correta' : result.cents < 0 ? 'Nota abaixo · aperte a corda' : 'Nota acima · afrouxe a corda')
        } else {
          setFrequency(null)
          setNote(null)
          setMessage('Aguardando uma nota estável…')
        }
        frameRef.current = requestAnimationFrame(update)
      }
      update()
    } catch (error) {
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
      setStatus('error')
      const name = error instanceof DOMException ? error.name : ''
      setPermissionError(name === 'NotAllowedError' ? 'Permissão negada. Autorize o microfone nas configurações do navegador.' : name === 'NotFoundError' ? 'Nenhum microfone foi encontrado neste dispositivo.' : 'Não foi possível iniciar o microfone. Verifique as permissões e tente novamente.')
      setMessage('Microfone indisponível.')
    }
  }

  const targetFrequency = selectedString ? noteToFrequency(selectedString) : 0
  const targetCents = frequency && targetFrequency ? Math.round(1200 * Math.log2(frequency / targetFrequency)) : null
  const cents = targetCents ?? note?.cents ?? 0
  const needle = Math.max(-50, Math.min(50, cents))
  const tuned = note !== null && Math.abs(cents) <= 5

  return <section className="tuner-page">
    <div className="eyebrow">AFINAÇÃO EM TEMPO REAL</div>
    <h1 className="page-title">Afinador digital</h1>
    <p className="page-lead">Use o microfone do celular ou computador para identificar a nota e ajustar a afinação do instrumento.</p>
    <div className="tuner-panel">
      <div className="tuner-top">
        <div><div className="eyebrow">01 / INSTRUMENTO</div><h2>Escolha sua afinação</h2></div>
        <AudioLines size={24}/>
      </div>
      <label className="tuner-label" htmlFor="tuner-instrument">Instrumento</label>
      <select id="tuner-instrument" value={instrument} onChange={e => { setInstrument(e.target.value); setSelectedString(''); }}>
        {Object.keys(tunings).map(name => <option key={name} value={name}>{name}</option>)}
      </select>
      <p className="tuning-description">{tunings[instrument].label}</p>
      {tunings[instrument].strings.length > 0 && <div className="string-selector"><span>Corda alvo</span><div>{tunings[instrument].strings.map((string, index) => <button key={string + index} className={selectedString === string ? 'string-chip chosen' : 'string-chip'} onClick={() => setSelectedString(selectedString === string ? '' : string)}>{string}</button>)}</div></div>}
      <div className="tuner-gauge">
        <div className="gauge-labels"><span>♭ Abaixo</span><span>Afinado</span><span>Acima ♯</span></div>
        <div className="gauge-track"><div className="gauge-center"/><div className="gauge-needle" style={{ left: `calc(50% + ${needle}%)`, transform: "translateX(-50%)" }}/></div>
        <div className="gauge-scale"><span>-50</span><span>-25</span><span>0</span><span>+25</span><span>+50 cents</span></div>
      </div>
      <div className="detected-note">
        <div><span className="detected-caption">NOTA DETECTADA</span><strong>{note ? <>{note.name}<small>{note.octave}</small></> : '—'}</strong><span className="detected-frequency">{frequency ? `${frequency.toFixed(1)} Hz` : 'Aguardando áudio'}</span></div>
        <div className={tuned ? 'tuner-status is-tuned' : 'tuner-status'}>{note ? (tuned ? 'AFINADO' : `${cents > 0 ? '+' : ''}${cents} cents`) : 'SEM SINAL'}</div>
      </div>
      <p className="tuner-message" role="status">{message}</p>
      {permissionError && <p className="tuner-error" role="alert">{permissionError}</p>}
      <button className={status === 'listening' ? 'mic-button mic-stop' : 'mic-button'} onClick={status === 'listening' ? stop : start}>
        {status === 'listening' ? <MicOff size={18}/> : <Mic size={18}/>}
        {status === 'listening' ? 'Desligar microfone' : 'Ativar microfone'}
      </button>
      <p className="tuner-privacy">O áudio é processado no próprio navegador e não é gravado nem enviado ao servidor.</p>
    </div>
    <div className="tuner-tip"><strong>Dica:</strong> aproxime o instrumento do microfone, toque apenas uma corda por vez e aguarde a leitura estabilizar. Em ambientes silenciosos, a detecção tende a ser mais precisa.</div>
  </section>
}
