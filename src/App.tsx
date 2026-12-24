import { useEffect, useMemo, useRef, useState } from 'react'
import rawData from './data.json'
import { APP_VERSION, UPDATED_AT } from './version'

type ItemKind = 'video' | 'none' | 'empty' | 'note'

interface Item {
  id: string
  code: string
  title: string
  url: string | null
  kind: ItemKind
}

interface Section {
  id: string
  title: string
  roundLabel: string
  items: Item[]
}

interface Note {
  text: string
  url?: string
  linkText?: string
}

interface Course {
  id: string
  sheet: string
  book: string
  bookNo: number
  title: string
  classLabel: string
  rounds: string[]
  notes: Note[]
  links: { label: string; url: string }[]
  sections: Section[]
  videoCount: number
  itemCount: number
}

interface Data {
  title: string
  subtitle: string
  courses: Course[]
}

const DATA = rawData as unknown as Data

const STORE_WATCHED = 'kimssam.watched.v1'
const STORE_TAB = 'kimssam.tab.v1'

type Filter = 'all' | 'unwatched' | 'watched'

function loadWatched(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORE_WATCHED)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      const out: Record<string, number> = {}
      for (const id of parsed) if (typeof id === 'string') out[id] = 1
      return out
    }
    if (parsed && typeof parsed === 'object') {
      const out: Record<string, number> = {}
      for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof value === 'number') out[id] = value
        else if (value) out[id] = 1
      }
      return out
    }
  } catch {
    /* ignore broken storage */
  }
  return {}
}

function loadTab(): string {
  try {
    const saved = localStorage.getItem(STORE_TAB)
    if (saved && DATA.courses.some((c) => c.id === saved)) return saved
  } catch {
    /* ignore */
  }
  return DATA.courses[0].id
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5l8 7-8 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function App() {
  const [watched, setWatched] = useState<Record<string, number>>(loadWatched)
  const [courseId, setCourseId] = useState<string>(loadTab)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({})
  const [showBackup, setShowBackup] = useState(false)
  const [importMessage, setImportMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORE_WATCHED, JSON.stringify(watched))
    } catch {
      /* storage full / private mode */
    }
  }, [watched])

  useEffect(() => {
    try {
      localStorage.setItem(STORE_TAB, courseId)
    } catch {
      /* ignore */
    }
  }, [courseId])

  const validIds = useMemo(() => {
    const set = new Set<string>()
    for (const c of DATA.courses) for (const s of c.sections) for (const it of s.items) if (it.url) set.add(it.id)
    return set
  }, [])

  const course = DATA.courses.find((c) => c.id === courseId) ?? DATA.courses[0]

  const watchedValid = useMemo(() => {
    const set = new Set<string>()
    for (const id of Object.keys(watched)) if (validIds.has(id)) set.add(id)
    return set
  }, [watched, validIds])

  const totalVideos = useMemo(() => DATA.courses.reduce((n, c) => n + c.videoCount, 0), [])
  const totalWatched = watchedValid.size

  const courseWatched = useMemo(() => {
    let n = 0
    for (const s of course.sections) for (const it of s.items) if (it.url && watchedValid.has(it.id)) n++
    return n
  }, [course, watchedValid])

  const q = query.trim().toLowerCase()
  const searching = q.length > 0 || filter !== 'all'

  const sectionsView = useMemo(() => {
    const list: { section: Section; items: Item[] }[] = []
    for (const s of course.sections) {
      const items = s.items.filter((it) => {
        if (filter === 'watched' && !watchedValid.has(it.id)) return false
        if (filter === 'unwatched' && (!it.url || watchedValid.has(it.id))) return false
        if (q) {
          const hay = `${it.code} ${it.title}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      if (items.length) list.push({ section: s, items })
    }
    return list
  }, [course, filter, q, watchedValid])

  const defaultOpenId = useMemo(() => {
    for (const s of course.sections) {
      const vids = s.items.filter((it) => it.url)
      if (vids.some((it) => !watchedValid.has(it.id))) return s.id
    }
    return course.sections[0]?.id ?? ''
  }, [course, watchedValid])

  const isSectionOpen = (id: string) => {
    if (searching) return true
    if (openMap[id] !== undefined) return openMap[id]
    return id === defaultOpenId
  }

  const toggleWatched = (it: Item) => {
    if (!it.url) return
    setWatched((prev) => {
      const next = { ...prev }
      if (next[it.id]) delete next[it.id]
      else next[it.id] = Date.now()
      return next
    })
  }

  const toggleSection = (id: string) => {
    setOpenMap((prev) => ({ ...prev, [id]: !isSectionOpen(id) }))
  }

  const expandAll = () => {
    const next: Record<string, boolean> = {}
    for (const s of course.sections) next[s.id] = true
    setOpenMap(next)
  }

  const collapseAll = () => {
    const next: Record<string, boolean> = {}
    for (const s of course.sections) next[s.id] = false
    setOpenMap(next)
  }

  const switchCourse = (id: string) => {
    setCourseId(id)
    setQuery('')
    setFilter('all')
    setOpenMap({})
    window.scrollTo({ top: 0 })
  }

  const resetCourse = () => {
    const ids = new Set<string>()
    for (const s of course.sections) for (const it of s.items) if (it.url) ids.add(it.id)
    if (!window.confirm(`要把「${course.sheet}」${ids.size} 部影片的勾全部清除嗎？`)) return
    setWatched((prev) => {
      const next = { ...prev }
      for (const id of ids) delete next[id]
      return next
    })
  }

  const resetAll = () => {
    if (!window.confirm(`要把全部 ${totalVideos} 部影片的勾全部清除嗎？`)) return
    setWatched({})
  }

  const exportProgress = () => {
    const payload = {
      app: 'kimssam-class-videos',
      version: 1,
      exportedAt: new Date().toISOString(),
      watched,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const date = new Date().toISOString().slice(0, 10)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `kimssam-watched-${date}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importProgress = async (file: File) => {
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      const source =
        parsed && typeof parsed === 'object' && 'watched' in parsed
          ? (parsed as { watched?: unknown }).watched
          : parsed
      let entries: [string, number][] = []
      if (Array.isArray(source)) {
        entries = source.filter((x): x is string => typeof x === 'string').map((id) => [id, 1])
      } else if (source && typeof source === 'object') {
        for (const [id, value] of Object.entries(source as Record<string, unknown>)) {
          if (typeof value === 'number') entries.push([id, value])
          else if (value) entries.push([id, 1])
        }
      }
      const accepted = entries.filter(([id]) => validIds.has(id))
      if (!accepted.length) {
        setImportMessage('這個檔案裡沒有可辨識的打勾紀錄。')
        return
      }
      setWatched((prev) => {
        const next = { ...prev }
        for (const [id, ts] of accepted) next[id] = Math.min(ts, Date.now()) || Date.now()
        return next
      })
      setImportMessage(`已匯入 ${accepted.length} 筆打勾紀錄（與原有進度合併）。`)
    } catch {
      setImportMessage('檔案讀取失敗，請確認是從這裡匯出的 JSON 檔。')
    }
  }

  const pct = course.videoCount ? Math.round((courseWatched / course.videoCount) * 100) : 0
  const totalPct = totalVideos ? Math.round((totalWatched / totalVideos) * 100) : 0

  return (
    <div className="app">
      <header className="top">
        <div className="top-row">
          <div>
            <p className="eyebrow">{DATA.title}</p>
            <h1>{DATA.subtitle}</h1>
          </div>
          <button className="ghost-btn" onClick={() => { setImportMessage(''); setShowBackup(true) }} aria-label="進度備份">
            備份
          </button>
        </div>
        <div className="overall">
          <div className="overall-text">
            <span>全部已看</span>
            <b>{totalWatched}</b>
            <span className="slash">/</span>
            <span>{totalVideos} 部</span>
            <span className="overall-pct">{totalPct}%</span>
          </div>
          <div className="bar"><div className="bar-fill" style={{ width: `${totalPct}%` }} /></div>
        </div>
      </header>

      <nav className="tabs" aria-label="課本分頁">
        {DATA.courses.map((c) => {
          let done = 0
          for (const s of c.sections) for (const it of s.items) if (it.url && watchedValid.has(it.id)) done++
          const complete = c.videoCount > 0 && done === c.videoCount
          return (
            <button
              key={c.id}
              className={`tab ${c.id === course.id ? 'on' : ''} ${complete ? 'done' : ''}`}
              onClick={() => switchCourse(c.id)}
              aria-pressed={c.id === course.id}
            >
              <span className="tab-book">{c.book}</span>
              <span className="tab-sheet">{c.sheet}</span>
              <span className="tab-count">{complete ? '✓ 已看完' : `${done}/${c.videoCount}`}</span>
            </button>
          )
        })}
      </nav>

      <main className="main">
        <section className="course-head">
          <div className="course-title-row">
            <div>
              <h2>{course.sheet}</h2>
              <p className="course-sub">{course.book}・{course.title}</p>
            </div>
            {course.classLabel && <span className="class-badge">{course.classLabel.replace('2月班/', '')}</span>}
          </div>

          <div className="course-progress">
            <div className="course-progress-text">
              <span>這冊已看</span>
              <b>{courseWatched}</b>
              <span className="slash">/</span>
              <span>{course.videoCount} 部</span>
              <span className="overall-pct">{pct}%</span>
            </div>
            <div className="bar lg"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
          </div>

          {course.notes.length > 0 && (
            <div className="notes">
              {course.notes.map((n, i) => (
                <p key={i}>
                  {n.text}
                  {n.url && (
                    <>
                      {' '}
                      <a href={n.url} target="_blank" rel="noopener noreferrer">{n.linkText ?? '連結'} ↗</a>
                    </>
                  )}
                </p>
              ))}
            </div>
          )}

          {course.rounds.length > 0 && (
            <details className="rounds">
              <summary>輪次與開課資訊</summary>
              <ul>
                {course.rounds.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </details>
          )}

          {course.links.length > 0 && (
            <div className="link-row">
              {course.links.map((l) => (
                <a key={l.url} className="pill-link" href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              ))}
            </div>
          )}
        </section>

        <section className="controls">
          <div className="search-box">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋標題或編號（例如 1-4-3-1、문법）"
              aria-label="搜尋影片"
              enterKeyHint="search"
            />
            {query && (
              <button className="clear-btn" onClick={() => setQuery('')} aria-label="清除搜尋">✕</button>
            )}
          </div>
          <div className="filter-row">
            <div className="chips" role="group" aria-label="篩選">
              {(
                [
                  ['all', '全部'],
                  ['unwatched', '未看'],
                  ['watched', '已看'],
                ] as [Filter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  className={`chip ${filter === value ? 'on' : ''}`}
                  onClick={() => setFilter(value)}
                  aria-pressed={filter === value}
                >
                  {label}
                </button>
              ))}
            </div>
            {!searching && (
              <div className="expand-btns">
                <button className="text-btn" onClick={expandAll}>全部展開</button>
                <span>·</span>
                <button className="text-btn" onClick={collapseAll}>全部收合</button>
              </div>
            )}
          </div>
          {searching && (
            <p className="result-note">
              找到 {sectionsView.reduce((n, x) => n + x.items.length, 0)} 項
              {filter === 'unwatched' && `（未看影片共 ${course.videoCount - courseWatched} 部）`}
            </p>
          )}
        </section>

        <section className="sections">
          {sectionsView.length === 0 && (
            <div className="empty">
              <p>沒有符合的項目。</p>
              {filter === 'unwatched' && course.videoCount === courseWatched && (
                <p className="empty-sub">這冊的影片都打勾了 🎉</p>
              )}
              {(q || filter !== 'all') && (
                <button className="outline-btn" onClick={() => { setQuery(''); setFilter('all') }}>
                  清除搜尋與篩選
                </button>
              )}
            </div>
          )}

          {sectionsView.map(({ section, items }) => {
            const vids = section.items.filter((it) => it.url)
            const done = vids.filter((it) => watchedValid.has(it.id)).length
            const open = isSectionOpen(section.id)
            const full = vids.length > 0 && done === vids.length
            const secPct = vids.length ? Math.round((done / vids.length) * 100) : 0
            return (
              <article key={section.id} className={`section ${open ? 'open' : ''} ${full ? 'full' : ''}`}>
                <button
                  className="section-head"
                  onClick={() => toggleSection(section.id)}
                  aria-expanded={open}
                >
                  <span className="chev"><ChevronIcon /></span>
                  <span className="section-title">
                    {section.title}
                    {section.roundLabel && <small>{section.roundLabel}</small>}
                  </span>
                  <span className="section-count">
                    {full ? '已看完' : vids.length ? `${done}/${vids.length}` : `${section.items.length} 項`}
                  </span>
                  <span className="mini-bar"><span style={{ width: `${secPct}%` }} /></span>
                </button>

                {open && (
                  <ul className="items">
                    {items.map((it) => {
                      const isWatched = watchedValid.has(it.id)
                      const hasUrl = Boolean(it.url)
                      return (
                        <li key={it.id} className={`item ${isWatched ? 'watched' : ''} ${hasUrl ? '' : 'novideo'}`}>
                          <button
                            className={`check ${isWatched ? 'on' : ''}`}
                            role="checkbox"
                            aria-checked={isWatched}
                            aria-label={hasUrl ? `標記「${it.title}」為${isWatched ? '未看' : '已看'}` : `${it.title}（無影片）`}
                            disabled={!hasUrl}
                            onClick={() => toggleWatched(it)}
                          >
                            {isWatched && <CheckIcon />}
                          </button>
                          {hasUrl ? (
                            <a className="item-link" href={it.url ?? undefined} target="_blank" rel="noopener noreferrer">
                              {it.code && <span className="code">{it.code}</span>}
                              <span className="title">{it.title}</span>
                              <span className="ext" aria-hidden="true">↗</span>
                            </a>
                          ) : (
                            <div className="item-static">
                              {it.code && <span className="code">{it.code}</span>}
                              <span className="title">{it.title}</span>
                              <span className="tag">無影片</span>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </article>
            )
          })}
        </section>

        <section className="howto">
          <p>點標題會開 Facebook 影片（另開新視窗），看完回來按左邊方框打勾。</p>
          <p>打勾紀錄存在這台裝置的瀏覽器裡；換手機或清除瀏覽資料不會帶過去，可用右上角「備份」匯出／匯入。</p>
        </section>

        <footer className="foot">
          <span>v{APP_VERSION} · {UPDATED_AT}</span>
          <span>共 {totalVideos} 部影片・{DATA.courses.length} 冊</span>
        </footer>
      </main>

      {showBackup && (
        <div className="modal-backdrop" onClick={() => setShowBackup(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="進度備份" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>進度備份</h3>
              <button className="clear-btn" onClick={() => setShowBackup(false)} aria-label="關閉">✕</button>
            </div>
            <p className="modal-note">
              打勾目前記在這台裝置。換裝置時可以匯出檔案，再到新裝置匯入（會與那裡原有的進度合併）。
            </p>
            <div className="modal-actions">
              <button className="primary-btn" onClick={exportProgress}>匯出進度檔</button>
              <button className="outline-btn" onClick={() => fileRef.current?.click()}>匯入進度檔</button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden-input"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) importProgress(f)
                  e.target.value = ''
                }}
              />
            </div>
            {importMessage && <p className="import-msg">{importMessage}</p>}
            <hr />
            <div className="modal-actions">
              <button className="danger-btn" onClick={resetCourse}>清除「{course.sheet}」的勾</button>
              <button className="danger-btn" onClick={resetAll}>清除全部打勾</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
