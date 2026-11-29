import { useEffect, useState } from 'react'
import { useData } from './data.jsx'
import { useThema } from './themaContext.jsx'
import { toonVan } from './themaModel.js'
import { dagDatum, dagLabel, dagVanVandaag, emoji, isHuidig, nuAmsterdam } from './util.js'
import Modal from './Modal.jsx'
import PrintBlad from './PrintBlad.jsx'
import { txt } from './t.js'

const tijdFormat = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' })

function useNu() {
  const [nu, setNu] = useState(nuAmsterdam)
  useEffect(() => {
    const t = setInterval(() => setNu(nuAmsterdam()), 30000)
    return () => clearInterval(t)
  }, [])
  return nu
}

export default function Rooster() {
  const { data, laatst, fout } = useData()
  const { thema } = useThema()
  const toon = toonVan(thema)
  const nu = useNu()
  const eigen = data.leerling_id
  const startWie = () => (thema.standaard_weergave === 'klas' ? 'allen' : eigen || 'allen')
  const [gekozenWie, setWie] = useState(startWie)
  const [dag, setDag] = useState(() => dagVanVandaag(data.instellingen, nuAmsterdam()) || 1)
  const [printen, setPrinten] = useState(false)
  const [infoPopup, setInfoPopup] = useState(false)

  useEffect(() => setWie(startWie()), [eigen]) // eslint-disable-line react-hooks/exhaustive-deps

  // personal info pops up once per visit, only for the student themselves
  useEffect(() => {
    if (eigen && data.mijn_info && !sessionStorage.getItem('ks.info_gezien')) {
      sessionStorage.setItem('ks.info_gezien', '1')
      setInfoPopup(true)
    }
  }, [eigen, data.mijn_info])

  const naam = Object.fromEntries(data.leerlingen.map((l) => [l.id, l.naam]))
  // the selected student may have been removed in the meantime
  const wie = gekozenWie === 'allen' || naam[gekozenWie] ? gekozenWie : eigen || 'allen'
  const zichtbaar = data.activiteiten
    .filter((a) => a.dag === dag)
    .filter((a) => wie === 'allen' || a.globaal || a.leerlingen.includes(wie))
    .sort((a, b) => a.start.localeCompare(b.start))
  const dagbericht =
    data.dagberichten.find((b) => b.dag === dag && !b.globaal) || data.dagberichten.find((b) => b.dag === dag && b.globaal)

  const persoonInfo = wie === 'allen' ? '' : wie === eigen ? data.mijn_info : data.leerlingen.find((l) => l.id === wie)?.rol_info

  function voorWie(a) {
    if (a.globaal) return `👥 ${txt('Iedereen')}`
    if (wie === 'allen') return a.leerlingen.length ? `👥 ${a.leerlingen.map((id) => naam[id]).filter(Boolean).join(', ')}` : ''
    const anderen = a.leerlingen.filter((id) => id !== wie).map((id) => naam[id]).filter(Boolean)
    if (anderen.length === 0) return wie === eigen ? `★ ${txt('Alleen jij')}` : `★ ${txt('Alleen')} ${naam[wie] || ''}`
    return `★ ${txt('Met')}: ${anderen.join(', ')}`
  }

  return (
    <div className="stack">
      <div className="rij rij-onder">
        <label className="veld grow">
          <span>{txt('Rooster van')}</span>
          <select value={wie} onChange={(e) => setWie(e.target.value)}>
            <option value="allen">{txt('Hele klas (toon alles)')}</option>
            {data.leerlingen.map((l) => (
              <option key={l.id} value={l.id}>
                {l.naam}
                {l.id === eigen ? ' (jij)' : ''}
              </option>
            ))}
          </select>
        </label>
        <button className="btn ghost print-knop" onClick={() => setPrinten(true)}>
          🖨️ {txt('Printen')}
        </button>
      </div>

      <div className="segment" role="tablist">
        {[1, 2].map((d) => (
          <button key={d} role="tab" aria-selected={dag === d} onClick={() => setDag(d)}>
            {dagLabel(dagDatum(data.instellingen, d), d)}
          </button>
        ))}
      </div>

      {dagbericht && <p className="dagbericht">{dagbericht.bericht}</p>}

      {zichtbaar.length === 0 ? (
        <p className="note">{txt('Geen activiteiten op deze dag.')}</p>
      ) : (
        <ol className="activiteiten" data-stijl={thema.kaartstijl || 'kaart'}>
          {zichtbaar.map((a) => {
            const nuBezig = toon.nu && isHuidig(a, data.instellingen, nu)
            const wiens = toon.voor ? voorWie(a) : ''
            return (
              <li key={a.id} className={`activiteit c-${a.kleur.startsWith('#') ? 'eigen' : a.kleur}${nuBezig ? ' huidig' : ''}`} style={a.kleur.startsWith('#') ? { '--kc': a.kleur } : undefined}>
                <div className="act-tijd">
                  <strong>{a.start}</strong>
                  {toon.einde && <span>t/m {a.eind}</span>}
                </div>
                <div className="act-body">
                  {nuBezig && <span className="nu-badge">▶ {thema.nu_label || txt('Nu bezig')}</span>}
                  <strong>
                    {toon.emoji ? `${a.emoji || emoji(a.titel)} ` : ''}
                    {a.titel}
                  </strong>
                  {toon.locatie && a.locatie && <span className="meta">📍 {a.locatie}</span>}
                  {toon.omschrijving && a.omschrijving && <span className="meta">{a.omschrijving}</span>}
                  {wiens && <span className="voor">{wiens}</span>}
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {persoonInfo && (
        <div className="card info-kaart">
          <strong>🎭 {wie === eigen ? txt('Jouw persoonlijke info') : `${txt('Info van')} ${naam[wie]}`}</strong>
          <p>{persoonInfo}</p>
        </div>
      )}

      {fout && <p className="note">{txt('Verversen lukt nu niet. Je ziet de laatst geladen gegevens.')}</p>}
      {laatst && (
        <p className="note">
          {txt('Laatst bijgewerkt')}: {tijdFormat.format(laatst)}
        </p>
      )}

      {infoPopup && (
        <Modal titel={`🎭 ${txt('Jouw persoonlijke info')}`} onSluit={() => setInfoPopup(false)}>
          <p>{data.mijn_info}</p>
        </Modal>
      )}
      <PrintBlad open={printen} onSluit={() => setPrinten(false)} />
    </div>
  )
}
