import { useState } from 'react'
import { ArrowRight, ArrowRightLeft, ListChecks, GitFork } from 'lucide-react'
import { FEATURE, type Branch } from './git'
import { BranchTag, CommitDot, Head, usePlotWidth } from './Graph'

function Demo({ play }: { play: () => void }) {
  const [active, setActive] = useState<Branch>('main')
  const onMain = active === 'main'
  const [container, width] = usePlotWidth()
  const narrow = width < 440
  const [start, fork, next, end] = narrow ? [33, 99, 165, 231] : [48, 149, 250, 351]
  const demo = [
    { id: 'a13f9c', x: start, y: 82, branch: 'main' },
    { id: 'e42d5a', x: fork, y: 82, branch: 'main' },
    { id: 'f8a91d', x: next, y: 82, branch: 'main' },
    { id: 'c7d08b', x: end, y: 82, branch: 'main' },
    { id: '3f4a8b', x: next, y: 190, branch: FEATURE },
    { id: '9e2c1f', x: end, y: 190, branch: FEATURE },
  ] as const
  return (
    <section className="demo panel" aria-labelledby="demo-title">
      <div className="panel-title">
        <h2 id="demo-title"><GitFork className="rotate-icon" />Граф коммитов</h2>
        <span className="demo-badge"><span />Демо</span>
      </div>
      <div className="plot demo-plot" ref={container}>
        <svg viewBox={`0 0 ${narrow ? 452 : 574} 252`} role="img" aria-label={`Две ветки, main и feature/login. HEAD на ${active}.`}>
          <path className="edge feature" d={`M${fork} 82 C${fork + 49} 82 ${next - 44} 190 ${next} 190 H${end}`} />
          <path className="edge main" d={`M${start} 82 H${end}`} />
          {demo.map(node => {
            const tip = node.x === end
            return (
              <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                <CommitDot active={tip && active === node.branch} branch={node.branch} />
                <text className="hash" y="38">{narrow ? node.id.slice(0, 5) : node.id}</text>
                {tip && <BranchTag branch={node.branch} x={34} />}
              </g>
            )
          })}
          <Head x={end} y={onMain ? 82 : 190} />
        </svg>
      </div>
      <div className="demo-footer">
        <code aria-live="polite"><span className="prompt">$</span> git switch <span className={onMain ? 'main' : 'feature'}>{active}</span></code>
        <button className="secondary" onClick={() => {
          play()
          setActive(onMain ? FEATURE : 'main')
        }}>
          <ArrowRightLeft />Переключить ветку
        </button>
      </div>
    </section>
  )
}

export default function Home({ start, play, label }: { start: () => void, play: () => void, label: string }) {
  return (
    <main className="home wrap">
      <div className="intro">
        <div className="eyebrow">
          <svg width="26" height="20" viewBox="0 0 26 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M4 2h7v2h4V2h7v2h2v4h2v10h-2v2h-4v-2h-2v-2H8v2H6v2H2v-2H0V8h2V4h2zM6 6v2H4v2h2v2h2v-2h2V8H8V6zm13 0v2h2V6zm-3 3v2h2V9z"/>
          </svg>
          Интерактивный тренажёр
        </div>
        <h1>Освой <span>Git</span><br />на практике</h1>
        <p>Вводи команды в терминал и сразу смотри,<br className="wide-break" /> как меняется граф коммитов.</p>
        <div className="start-row">
          <button className="primary" onClick={start}>{label} <ArrowRight /></button>
          <button className="duration" onClick={() => { location.hash = 'course' }}><ListChecks />20 заданий</button>
        </div>
      </div>
      <Demo play={play} />
    </main>
  )
}
