import React, { useEffect, useState } from 'react'; import { animate } from 'framer-motion';
export const Count = ({ to = 0 }) => { const [v, setV] = useState(0); useEffect(() => { const c = animate(0, to, { duration: .9, onUpdate: x => setV(Math.round(x)) }); return () => c.stop(); }, [to]); return <>{v}</>; };
export const Skeleton = ({ n = 4 }) => <div className="cards">{Array.from({ length: n }).map((_, i) => <div key={i} className="sk" />)}</div>;
export const Badge = ({ s }) => <span className={'badge ' + (['rejected', 'cancelled', 'withdrawn', 'expired', 'blocked'].includes(s) ? 'bad' : ['pending', 'countered'].includes(s) ? 'warn' : '')}>{s}</span>;
export const Field = () => <svg viewBox="0 0 400 150" preserveAspectRatio="none"><path d="M0 110 Q100 70 200 100 T400 80 V150 H0Z" fill="#2f6b3a" opacity=".55"/><path d="M0 130 Q120 95 220 120 T400 105 V150 H0Z" fill="#1f4d2b" opacity=".6"/><g stroke="#f6e9a8" strokeWidth="2" opacity=".8">{[60,110,160,210,260,310].map(x => <path key={x} d={`M${x} 140 V100 M${x} 112 l-8 -8 M${x} 112 l8 -8 M${x} 124 l-8 -8 M${x} 124 l8 -8`} />)}</g><circle cx="330" cy="30" r="22" fill="#fff4b0" opacity=".9"/></svg>;
export const crops = {
  rice: '🌾', maize: '🌽', corn: '🌽', cotton: '☁️', soybean: '🌰', groundnut: '🥜', jowar: '🌾', bajra: '🌾', ragi: '🌾',
  tur: '🌰', moong: '🌰', urad: '🌰', sesame: '🌿', sunflower: '🌻', jute: '🌿', sugarcane: '🎋', turmeric: '🟡',
  ginger: '🌿', okra: '🌿', brinjal: '🍆', chilli: '🌶️', tomato: '🍅', cowpea: '🌰', tapioca: '🥔', pineapple: '🍍',
  banana: '🍌', cucumber: '🥒', 'bottle gourd': '🥒', 'bitter gourd': '🥒', 'ridge gourd': '🥒', castor: '🌿',
  'cluster bean': '🌿', 'sweet potato': '🍠', colocasia: '🌿', wheat: '🌾', barley: '🌾', chickpea: '🌰', mustard: '🌼',
  lentil: '🌰', peas: '🌿', potato: '🥔', onion: '🧅', garlic: '🧄', cabbage: '🥬', cauliflower: '🥦', carrot: '🥕',
  radish: '🌸', spinach: '🥬', coriander: '🌿', fenugreek: '🌿', linseed: '🌾', safflower: '🌼', beetroot: '🟣',
  'horse gram': '🌰', turnip: '⚪', fennel: '🌿', watermelon: '🍉', muskmelon: '🍈', pumpkin: '🎃',
  'fodder sorghum': '🌾', papaya: '🥭', amaranthus: '🥬', mango: '🥭', coconut: '🥥', cashew: '🌰', lemon: '🍋',
  grapes: '🍇', orange: '🍊', apple: '🍎'
};
export const icon = n => crops[(n || '').toLowerCase().trim()] || '🌱';