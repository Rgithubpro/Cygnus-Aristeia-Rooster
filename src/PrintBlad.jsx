import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useData } from './data.jsx'
import { useThema } from './themaContext.jsx'
import { afbeeldingSrc, berekenThema, toonVan } from './themaModel.js'
import { KLEUREN, dagDatum, dagLabel, emoji as autoEmoji } from './util.js'
import Modal from './Modal.jsx'
import { txt } from './t.js'

const STIJL_SLEUTEL = 'ksv.print_stijl'
const leesStijl = () => {
  try {
    return localStorage.getItem(STIJL_SLEUTEL) === 'mooi' ? 'mooi' : 'eenvoudig'
  } catch {
    return 'eenvoudig'
  }
}

const kleurHex = (k = '') => (k.startsWith('#') ? k : KLEUREN.find((x) => x[0] === k)?.[2] || '#2f56d9')

// Print sheets, one page per person. Two looks:
//  - eenvoudig: plain black-and-white table, no colors, no images (cheap and always readable)
//  - mooi: the class look (logo, colors, fonts, corners, emoji, activity colors) on white paper
export default function PrintBlad({ open, onSluit }) {
  const { data } = useData()
  const { thema } = useThema()
  const [gekozen, setGekozen] = useState([])
  const [stijl, setStijl] = useState(leesStijl)
  const [afdruk, setAfdruk] = useState(null)

  useEffect(() => {
    if (open) setGekozen(data.leerling_id ? [data.leerling_id] : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const kiesStijl = (s) => {
    setStijl(s)
    try {
      localStorage.setItem(STIJL_SLEUTEL, s)
    } catch {
      /* ignore */
    }
  }

  // Wait for the logo/banner to load before the print dialog opens, otherwise they are missing on paper.
  useEffect(() => {
    if (!afdruk) return
    let weg = false
    const klaar = () => setAfdruk(null)
    window.addEventListener('afterprint', klaar, { once: true })
    const start = async () => {
      const beelden = [...document.querySelectorAll('#print-area img')]
      const wacht = beelden.map((i) => (i.complete ? null : new Promise((r) => { i.onload = r; i.onerror = r })))
      await Promise.race([Promise.all(wacht), new Promise((r) => setTimeout(r, 2500))])
      if (!weg) setTimeout(() => window.print(), 80)
    }
    const t = setTimeout(start, 50)
    return () => {
      weg = true
      clearTimeout(t)
    }
  }, [afdruk])

  const wissel = (id) => setGekozen((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]))
  const naam = Object.fromEntries(data.leerlingen.map((l) => [l.id, l.naam]))

  function voor(a, id) {
    if (a.globaal) return txt('Iedereen')
    const anderen = a.leerlingen.filter((x) => x !== id).map((x) => naam[x]).filter(Boolean)
    return anderen.length ? `${txt('Met')}: ${anderen.join(', ')}` : txt('Alleen')
  }

  const items = (id, d) =>
    data.activiteiten
      .filter((a) => a.dag === d && (a.globaal || a.leerlingen.includes(id)))
      .sort((a, b) => a.start.localeCompare(b.start))

  const klasNaam = thema?._naam ?? (data.klas.weergavenaam || data.klas.naam)

  // ----- plain version -----
  function Eenvoudig({ id }) {
    return (
      <section key={id} className="print-pagina eenvoudig">
        <h1>
          {txt('Aristeia')}: {naam[id]} ({data.klas.naam})
        </h1>
        {[1, 2].map((d) => {
          const lijst = items(id, d)
          return (
            <div key={d}>
              <h2>{dagLabel(dagDatum(data.instellingen, d), d)}</h2>
              {lijst.length === 0 ? (
                <p>{txt('Geen activiteiten')}</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>{txt('Tijd')}</th>
                      <th>{txt('Activiteit')}</th>
                      <th>{txt('Locatie')}</th>
                      <th>{txt('Voor')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lijst.map((a) => (
                      <tr key={a.id}>
                        <td>
                          {a.start} – {a.eind}
                        </td>
                        <td>{a.titel}</td>
                        <td>{a.locatie}</td>
                        <td>{voor(a, id)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )
        })}
      </section>
    )
  }

  // ----- class look version -----
  // Always the light variant of the class palette: paper is white and a dark theme would waste ink.
  const toon = toonVan(thema)
  const { vars } = berekenThema(thema, false)
  const acc = vars['--accent'] || '#2f56d9'
  const accInk = vars['--accent-ink'] || '#ffffff'
  const acc2 = vars['--accent2'] || acc
  const acc2Ink = vars['--accent2-ink'] || accInk
  const papier = { '--p-acc': acc, '--p-acc-ink': accInk, '--p-acc2': acc2, '--p-acc2-ink': acc2Ink }
  const logo = toon.logo ? afbeeldingSrc(thema, 'logo') : null
  const banner = thema?.kop_stijl === 'banner' ? afbeeldingSrc(thema, 'banner') : null
  const slogan = toon.slogan && thema?.slogan ? thema.slogan : ''
  const emojis = thema?.emojis || []
  const strook = thema?.emoji_strook && emojis.length > 0 ? Array.from({ length: 18 }, (_, i) => emojis[i % emojis.length]).join(' ') : ''

  function Mooi({ id }) {
    let beeld = null
    if (toon.logo) {
      if (logo) beeld = <img crossOrigin="anonymous" className="pp-logo" src={logo} alt="" />
      else if (thema?.emoji) beeld = <span className="pp-emoji" aria-hidden="true">{thema.emoji}</span>
    }
    return (
      <section key={id} className="print-pagina mooi" style={papier}>
        <header
          className={`pp-kop${banner ? ' met-banner' : ''}`}
          style={banner ? { backgroundImage: `linear-gradient(rgba(0,0,0,.4), rgba(0,0,0,.4)), url("${banner}")` } : undefined}
        >
          {beeld}
          <div>
            <p className="pp-klas">{klasNaam}</p>
            <h1>{naam[id]}</h1>
            {slogan && <p className="pp-slogan">{slogan}</p>}
          </div>
        </header>
        {strook && <p className="pp-strook" aria-hidden="true">{strook}</p>}
        {[1, 2].map((d) => {
          const lijst = items(id, d)
          return (
            <div key={d} className="pp-dag">
              <h2>{dagLabel(dagDatum(data.instellingen, d), d)}</h2>
              {lijst.length === 0 ? (
                <p className="pp-leeg">{txt('Geen activiteiten')}</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>{txt('Tijd')}</th>
                      <th>{txt('Activiteit')}</th>
                      {toon.locatie && <th>{txt('Locatie')}</th>}
                      {toon.voor && <th>{txt('Voor')}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {lijst.map((a) => (
                      <tr key={a.id} style={{ '--kc': kleurHex(a.kleur) }}>
                        <td className="pp-tijd">
                          {a.start}
                          {toon.einde && <> – {a.eind}</>}
                        </td>
                        <td className="pp-titel">
                          {toon.emoji && <span className="pp-ae">{a.emoji || autoEmoji(a.titel)}</span>}
                          <strong>{a.titel}</strong>
                          {toon.omschrijving && a.omschrijving && <span className="pp-oms">{a.omschrijving}</span>}
                        </td>
                        {toon.locatie && <td>{a.locatie}</td>}
                        {toon.voor && <td>{voor(a, id)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )
        })}
      </section>
    )
  }

  return (
    <>
      {open && (
        <Modal titel={txt('Roosters printen')} onSluit={onSluit}>
          <p className="note">{txt('Per persoon één blaadje met alleen hun eigen activiteiten.')}</p>

          <div className="veld">
            <span>{txt('Hoe moet het eruitzien?')}</span>
            <div className="segment" role="tablist">
              <button role="tab" aria-selected={stijl === 'eenvoudig'} onClick={() => kiesStijl('eenvoudig')}>
                {txt('Eenvoudig')}
              </button>
              <button role="tab" aria-selected={stijl === 'mooi'} onClick={() => kiesStijl('mooi')}>
                {txt('Mooi')}
              </button>
            </div>
            <span className="meta">
              {stijl === 'mooi'
                ? txt('Met het logo, de kleuren, het lettertype en de emoji van je klas, op wit papier.')
                : txt('Simpel zwart-wit overzicht zonder plaatjes. Gebruikt het minste inkt.')}
            </span>
          </div>

          <div className="rij">
            <button className="btn ghost klein" onClick={() => setGekozen(data.leerlingen.map((l) => l.id))}>
              {txt('Iedereen')}
            </button>
            <button className="btn ghost klein" onClick={() => setGekozen([])}>
              {txt('Niemand')}
            </button>
          </div>
          <ul className="vinklijst">
            {data.leerlingen.map((l) => (
              <li key={l.id}>
                <label>
                  <input type="checkbox" checked={gekozen.includes(l.id)} onChange={() => wissel(l.id)} />
                  <span>{l.naam}</span>
                </label>
              </li>
            ))}
          </ul>
          <button
            className="btn"
            disabled={gekozen.length === 0}
            onClick={() => {
              setAfdruk({ ids: gekozen, stijl })
              onSluit()
            }}
          >
            🖨️ {txt('Printen')}
          </button>
        </Modal>
      )}
      {afdruk &&
        createPortal(
          <div id="print-area">
            {afdruk.ids.map((id) => (afdruk.stijl === 'mooi' ? Mooi({ id }) : Eenvoudig({ id })))}
          </div>,
          document.body,
        )}
    </>
  )
}
