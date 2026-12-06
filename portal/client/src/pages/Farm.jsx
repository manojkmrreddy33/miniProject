import React, { useEffect, useState } from 'react'; import { motion } from 'framer-motion'; import api, { err } from '../api'; import { useToast } from '../App'; import { icon } from '../ui';
const SOILS = ['alluvial', 'black', 'red', 'laterite', 'sandy', 'loamy', 'clay'];
export default function Farm() {
  const toast = useToast(); const [f, setF] = useState({ soilType: '', location: '', landArea: '', irrigation: '', season: '' }); const [recs, setRecs] = useState(null);
  useEffect(() => { api.get('/me').then(r => { const farm = r.data.farm; if (farm) { setF(x => ({ ...x, ...farm })); farm.soilType && suggest(farm.soilType, farm.season || ''); } }); }, []);
  const suggest = async (soil, season) => { try { setRecs((await api.get('/recommend', { params: { soil, season } })).data); } catch (e) { toast(err(e), 1); } };
  const save = async () => { try { await api.put('/farm', f); toast('Farm details saved'); suggest(f.soilType, f.season); } catch (e) { toast(err(e), 1); } };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return <><div className="box bar"><select value={f.soilType || ''} onChange={set('soilType')}><option value="">Soil type</option>{SOILS.map(s => <option key={s}>{s}</option>)}</select>
    <select value={f.season || ''} onChange={set('season')}><option value="">Any season</option><option value="kharif">Kharif (monsoon)</option><option value="rabi">Rabi (winter)</option><option value="zaid">Zaid (summer)</option></select>
    <input placeholder="Location" value={f.location || ''} onChange={set('location')} /><input placeholder="Land area (acres)" value={f.landArea || ''} onChange={set('landArea')} /><input placeholder="Irrigation (e.g. drip, canal)" value={f.irrigation || ''} onChange={set('irrigation')} />
    <button disabled={!f.soilType} onClick={save}>Save & suggest crops</button></div>
    {recs && (recs.length ? <div className="grid">{recs.map((c, i) => <motion.div key={c.crop} className="card crop" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .06 }}><div className="wrap"><div className="img">{icon(c.crop)}</div></div><div className="in"><div className="bar" style={{ justifyContent: 'space-between', marginBottom: 6 }}><b>{c.crop}</b><span className="badge">{c.season}</span></div>
      <small>🌦️ {c.conditions}</small><div style={{ marginTop: 8 }}>{c.price ? <><b style={{ color: 'var(--forest)', fontSize: 20 }}>₹{c.price.modal}</b><br /><small>Latest actual modal price, {c.price.market} ({String(c.price.date).slice(0, 10)})</small></> : <small>No market price recorded yet</small>}</div></div></motion.div>)}</div> : <div className="box">No suggestions for that soil and season. Try "Any season".</div>)}
    <p style={{ fontSize: 12, color: 'var(--earth)' }}>Suggestions follow standard soil and season guidelines and are not market forecasts. Prices shown are actual recorded prices.</p></>;
}
