import { GitBranch } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { BASE_ID, history, type Repository, type Branch } from './git'

export function usePlotWidth() {
  const container = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  useLayoutEffect(() => {
    const element = container.current!
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [container, width] as const
}

export function CommitDot({ branch, active }: { branch?: Branch, active: boolean }) {
  return (
    <g className={`node ${branch === 'main' ? 'main' : branch ? 'feature' : ''} ${active ? 'active' : ''}`}>
      <circle className="halo" r="22" />
      <circle className="ring" r="12" />
      <circle className="core" r="6" />
    </g>
  )
}

const tagWidth = (branch: Branch) => Math.max(88, Math.ceil(branch.length * 9.3 + 49))

export function BranchTag({ branch, x, y = 0, selected }: {
  branch: Branch, x: number, y?: number, selected?: boolean
}) {
  return (
    <g className={`tag ${branch === 'main' ? 'main' : 'feature'}`} transform={`translate(${x} ${y - 17})`}>
      <rect width={tagWidth(branch)} height="34" rx="8" />
      <GitBranch x={12} y={8} width={18} height={18} />
      <text x="37" y="22.5">{branch}</text>
      {selected && <circle r="4" cx={tagWidth(branch) / 2} cy="43" fill="currentColor" />}
    </g>
  )
}

export function Head({ x, y, inline = false }: { x: number, y: number, inline?: boolean }) {
  return (
    <g className="head" style={{ transform: `translate(${x}px, ${y}px)` }}>
      <g transform={inline ? undefined : 'translate(0 -46)'}>
        <rect x="-29" y="-13" width="58" height="26" rx="6" />
        {!inline && <path d="M-7 12 L0 19 L7 12" />}
        <text y="5">HEAD</text>
      </g>
    </g>
  )
}

function layout(repo: Repository, width: number) {
  const names = Object.keys(repo.branches).sort((a, b) => Number(b === 'main') - Number(a === 'main'))
  const reachable = new Set(names.flatMap(branch => history(repo, branch)))
  const fork = reachable.size === 3
  const shared = reachable.size === 1 && names.length === 2
  const vertical = width < 470
  const height = vertical ? (fork ? 350 : 260) : 304
  const nodes = [...reachable].sort((a, b) => Number(!!a.parent) - Number(!!b.parent)).map((commit, i) => {
    const labels = names.filter(branch => repo.branches[branch] === commit.id)
    const active = labels.includes(repo.active)
    const branch = active ? repo.active : labels[0]
    const root = commit.id === BASE_ID
    let x = width * (reachable.size === 1 ? 0.5 : root ? 0.24 : 0.73)
    let y = 124
    if (vertical) {
      x = fork && i === 2 ? 53 : 27
      y = shared ? 88 : fork ? 58 + i * 112 : 68 + i * 123
    } else if (fork) {
      x = root ? width * 0.21 : Math.min(width * 0.56, width - 219)
      y = root ? 147 : branch === 'main' ? 78 : 222
    }
    return { ...commit, x, y, branch, active, labels, indent: fork ? 82 - x : 29 }
  })
  return { nodes, fork, shared, vertical, height }
}

function CompactGraph({ repo }: { repo: Repository }) {
  const [container, measured] = usePlotWidth()
  const width = Math.max(334, measured)
  const { nodes, fork, shared, vertical, height } = layout(repo, width)
  const head = nodes.find(node => node.active)!
  const description = Object.keys(repo.branches).map(name => {
    const { id, message } = repo.commits[repo.branches[name]]
    return `${name} указывает на ${id}, ${message}.`
  }).join(' ')

  return (
    <div ref={container} className="plot repo-plot">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`HEAD на ${repo.active}. ${description}`}>
        {nodes.map(node => {
          const parent = nodes.find(item => item.id === node.parent)
          if (!parent) return null
          const { x, y } = node
          const mid = parent.x + (x - parent.x) * 0.6
          const path = vertical
            ? `M${parent.x} ${parent.y} Q${x} ${parent.y + 32} ${x} ${parent.y + 55} V${y}`
            : `M${parent.x} ${parent.y} C${mid} ${parent.y} ${mid} ${y} ${x} ${y}`
          return <path key={node.id} className={`edge ${node.branch === 'main' ? 'main' : 'feature'}`} d={path} />
        })}
        {nodes.map(({ id, x, y, active, branch, message, labels, indent }) => (
          <g className="commit" key={id} style={{ transform: `translate(${x}px, ${y}px)` }}>
            <g className="reveal">
              <CommitDot active={active} branch={branch} />
              <g className={vertical ? 'left-align' : ''} transform={vertical ? `translate(${indent} -57)` : undefined}>
                <text className="hash" y="37">{id}</text>
                <text className="message" y="60">{message}</text>
              </g>
              {labels.map((name, i) => {
                const offset = shared ? (i ? -35 : -135) : -tagWidth(name) / 2
                return <BranchTag key={name} branch={name}
                  x={vertical ? indent : fork ? 31 : offset}
                  y={vertical ? 34 + i * 43 : fork ? 0 : 101}
                  selected={!vertical && shared && repo.active === name} />
              })}
            </g>
          </g>
        ))}
        <Head inline={vertical} x={vertical ? head.x + head.indent + tagWidth(repo.active) + 37 : head.x}
          y={vertical ? head.y + 34 + head.labels.indexOf(repo.active) * 43 : head.y} />
      </svg>
    </div>
  )
}

function timeline(repo: Repository, width: number) {
  const names = Object.keys(repo.branches)
  const order = new Set<string>()
  for (const name of names.slice().reverse()) {
    for (const commit of history(repo, name).reverse()) order.add(commit.id)
  }
  const slots: (string | null)[] = []
  function lane(id: string) {
    if (!slots.includes(id)) {
      const empty = slots.indexOf(null)
      slots[empty < 0 ? slots.length : empty] = id
    }
    return slots.indexOf(id)
  }
  const inset = Math.max(0, (width - 510) * 0.4)
  let top = 14
  const rows = [...order].reverse().map(id => {
    const commit = repo.commits[id]
    const index = lane(id)
    slots[index] = null
    if (commit.parent) lane(commit.parent)
    if (commit.mergeParent) lane(commit.mergeParent)
    const refs = names.filter(name => repo.branches[name] === id)
    const height = (width < 490 ? 67 : 49) + refs.length * 35
    const row = { ...commit, refs, index, x: inset + 28 + index * 31, y: top + height / 2, height }
    top += height
    return row
  })
  return { rows, height: top + 14, left: inset + 25 + slots.length * 31 }
}

function HistoryGraph({ repo }: { repo: Repository }) {
  const [container, measured] = usePlotWidth()
  const width = Math.max(355, measured)
  const { rows, height, left } = timeline(repo, width)
  const stacked = width < 490
  const label = rows.map(row => [row.id, row.message, ...row.refs].join(' ')).join('. ')
  const active = rows.find(row => row.refs.includes(repo.active))!
  const tagY = (row: typeof active, i: number) => row.y - row.height / 2 + (stacked ? 68 : 51) + i * 35
  const headX = left + Math.min(tagWidth(repo.active) * 0.81, width - left - 72) + 35
  return (
    <div className="plot history-plot" ref={container}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`HEAD на ${repo.active}. ${label}`}>
        {rows.flatMap(row => [row.parent, row.mergeParent].map(id => {
          const parent = rows.find(item => item.id === id)
          if (!parent) return null
          const { x, y } = row
          const bend = row.mergeParent === id ? y + 34 : parent.y - 34
          const main = !row.index && !parent.index && (!row.refs.length || row.refs.includes('main'))
          return <path key={row.id + id} className={`edge ${main ? 'main' : 'feature'}`}
            d={`M${x} ${y} V${bend - 16} C${x} ${bend + 4} ${parent.x} ${bend - 4} ${parent.x} ${bend + 16} V${parent.y}`} />
        }))}
        {rows.map(row => {
          const isActive = row === active
          const color = isActive ? repo.active : row.refs[0]
          const y = row.y - row.height / 2 + 23
          const capacity = Math.floor((width - left - (stacked ? 20 : 100)) / 8.6)
          return (
            <g key={row.id} className="reveal">
              <title>{row.message}</title>
              <g transform={`translate(${row.x} ${row.y}) scale(.79)`}>
                <CommitDot active={isActive} branch={color} />
              </g>
              <g className="left-align">
                <text x={left} y={y} className="hash">{row.id}</text>
                <text x={left + (stacked ? 0 : 80)} y={y + (stacked ? 21 : 0)} className="message">
                  {row.message.length > capacity ? row.message.slice(0, capacity - 1) + '…' : row.message}
                </text>
              </g>
              {row.refs.map((name, i) => <g key={name}
                transform={`translate(${left} ${tagY(row, i)}) scale(${Math.min(.81, (width - left - 72) / tagWidth(name))})`}>
                <BranchTag branch={name} x={0} />
              </g>)}
            </g>
          )
        })}
        <Head x={headX} y={tagY(active, active.refs.indexOf(repo.active))} inline />
      </svg>
    </div>
  )
}

export function Graph({ repo }: { repo: Repository }) {
  const names = Object.keys(repo.branches)
  const compact = names.length <= 2 && names.includes('main') &&
    (repo.branches.main === BASE_ID || new Set(Object.values(repo.branches)).size === names.length) &&
    names.every(name => name.length <= 14 && history(repo, name).every(c =>
      c.id === BASE_ID || (c.parent === BASE_ID && !c.mergeParent && c.message.length <= 20)))
  const files = [['В работе', repo.working], ['В индексе', repo.staged], ['В stash', repo.stash.flat()]] as const
  return <>
    {compact ? <CompactGraph repo={repo} /> : <HistoryGraph repo={repo} />}
    {files.some(([, items]) => items.length) && <div className="file-strip" aria-live="polite">
      {files.map(([label, items]) => items.length > 0 && <span key={label}>{label} <code>{items.join(', ')}</code></span>)}
    </div>}
  </>
}
