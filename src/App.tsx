// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import { initializeApp } from "firebase/app";
import { getDatabase, ref as dbRef, set, get, onValue, update, remove } from "firebase/database";

// ════════════════════════════════════════════════════════════
//  ⚙️  Firebase configuratie
// ════════════════════════════════════════════════════════════
const firebaseConfig = {
  apiKey: "AIzaSyBlUnaR98BIeBjfqtzBv39L42R2oveMMs0",
  authDomain: "redactiesysteem-malive.firebaseapp.com",
  databaseURL: "https://redactiesysteem-malive-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "redactiesysteem-malive",
  storageBucket: "redactiesysteem-malive.firebasestorage.app",
  messagingSenderId: "282763197094",
  appId: "1:282763197094:web:4cf20c9586c7cbbc4d1267",
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getDatabase(firebaseApp);
const DB_KLAAR = true;

// ─── kleuren (licht thema) ────────────────────────────────
const BRAND = {
  roze: "#FF00E7",
  paars: "#6A0DAD",
  gradient: "linear-gradient(135deg, #FF00E7, #6A0DAD)",
};
const roleColors = {
  Eindredactie: "#CC00BB", Host: "#0097A7",
  Techniek: "#F57F17", Nieuwsredactie: "#2E7D32",
  Muziekredactie: "#6A0DAD",
};
const typeConfig = {
  muziek:    { label:"MUZIEK",    color:"#1565C0", icon:"♪",  bg:"#EBF3FF" },
  jingle:    { label:"JINGLE",    color:"#C62828", icon:"▶",  bg:"#FFEBEE" },
  tekst:     { label:"TEKST",     color:"#CC00BB", icon:"✎",  bg:"#FFF0FD" },
  nieuws:    { label:"NIEUWS",    color:"#2E7D32", icon:"📰", bg:"#F0FAF0" },
  interview: { label:"INTERVIEW", color:"#E64A19", icon:"🎙", bg:"#FFF3EE" },
  special:   { label:"SPECIAL",  color:"#00796B", icon:"★",  bg:"#E8F5F3" },
};

// ─── thema kleuren ────────────────────────────────────────
const T = {
  bg:         "#F5F6F8",
  bgCard:     "#FFFFFF",
  bgSidebar:  "#FFFFFF",
  bgHeader:   "#FFFFFF",
  border:     "#C8CDD5",
  borderDark: "#9CA3AF",
  text:       "#0D0F12",
  textMuted:  "#1F2937",
  textLight:  "#374151",
  inputBg:    "#F9FAFB",
  inputBorder:"#6B7280",
};

// ─── helpers ──────────────────────────────────────────────
const toSec = s => { if (!s) return 0; const p = s.toString().split(":"); return p.length===1 ? parseInt(p[0])*60 : parseInt(p[0])*60+parseInt(p[1]||0); };
const toMMSS = s => { if (!s) return ""; return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; };
const addSec = (t, s) => { const clean=cleanTime(t); const [h,m]=clean.split(":").map(Number); const tot=h*3600+m*60+Math.round(s); return `${String(Math.floor(tot/3600)).padStart(2,"0")}:${String(Math.floor((tot%3600)/60)).padStart(2,"0")}`; };
const timeToSec = t => { const clean=cleanTime(t); const [h,m]=clean.split(":").map(Number); return h*3600+m*60; };
function cleanTime(t) {
  if (!t) return "12:00";
  const s = String(t).trim();
  if (/^\d{1,2}:\d{2}$/.test(s)) return s;
  const timeMatch = s.match(/(\d{1,2}):(\d{2}):\d{2}/);
  if (timeMatch) return timeMatch[1].padStart(2,"0") + ":" + timeMatch[2];
  const shortMatch = s.match(/(\d{1,2}):(\d{2})/);
  if (shortMatch) return shortMatch[1].padStart(2,"0") + ":" + shortMatch[2];
  return "12:00";
}

const dagNamen = ["zondag","maandag","dinsdag","woensdag","donderdag","vrijdag","zaterdag"];
const maandNamen = ["januari","februari","maart","april","mei","juni","juli","augustus","september","oktober","november","december"];

function formatDatum(dateStr) {
  if (!dateStr) return "";
  const str = String(dateStr).trim();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, y, m, day] = isoMatch.map(Number);
    const d = new Date(y, m-1, day);
    if (str.includes("T")) {
      const timePart = str.split("T")[1]||"";
      const hour = parseInt(timePart.split(":")[0]||"0");
      if (hour >= 22) d.setDate(d.getDate()+1);
    }
    return `${dagNamen[d.getDay()]} ${d.getDate()} ${maandNamen[d.getMonth()]} ${d.getFullYear()}`;
  }
  try {
    const d = new Date(str);
    if (!isNaN(d.getTime()) && d.getFullYear() > 1900) {
      return `${dagNamen[d.getDay()]} ${d.getDate()} ${maandNamen[d.getMonth()]} ${d.getFullYear()}`;
    }
  } catch(e) {}
  return str;
}

// Datum van een uitzending als Date, met dezelfde regels als formatDatum. Geen leesbare datum geeft null.
function uitzendingDatum(u) {
  const str = String((u && u.datum) || "").trim();
  if (!str) return null;
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, y, m, day] = isoMatch.map(Number);
    const d = new Date(y, m-1, day);
    if (str.includes("T")) {
      const hour = parseInt((str.split("T")[1]||"").split(":")[0]||"0");
      if (hour >= 22) d.setDate(d.getDate()+1);
    }
    return d;
  }
  const d = new Date(str);
  return !isNaN(d.getTime()) && d.getFullYear() > 1900 ? d : null;
}

// Archief: eigen keuze (gearchiveerd true of false) gaat voor. Anders archief als de datum vóór vandaag ligt.
// Een uitzending zonder leesbare datum blijft altijd zichtbaar.
function inArchief(u) {
  if (u.gearchiveerd === true) return true;
  if (u.gearchiveerd === false) return false;
  const d = uitzendingDatum(u);
  if (!d) return false;
  const vandaag = new Date();
  vandaag.setHours(0,0,0,0);
  return d < vandaag;
}

function formatUitzendingNaam(u) {
  if (!u) return "";
  const naam = u.naam || "";
  const isRommel = !naam || naam === "undefined" || naam.includes("GMT") ||
    naam.includes("T22:") || naam.includes("T00:") || naam.includes("00:00:00") ||
    /^\d{4}-\d{2}-\d{2}T/.test(naam) || naam.match(/^\w{3} \w{3}/);
  if (isRommel) return formatDatum(u.datum);
  return naam;
}

// ─── basisrundown ──────────────────────────────────────────
const BASE_OFFSETS = [
  { id:1,  offset:0,    dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:2,  offset:180,  dur:5,   type:"jingle",    what:"Openingsjingle",            who:["Techniek"],               extra:{label:"Openingsjingle"},                    uur:1 },
  { id:3,  offset:180,  dur:120, type:"tekst",     what:"Opening show",              who:["Host"],                   extra:{tekst:"Goedemiddag, welkom bij MaLive. Wij zijn (…)."},                uur:1 },
  { id:4,  offset:300,  dur:15,  type:"tekst",     what:"Aankondiging nieuws",        who:["Host"],                   extra:{tekst:"Maar eerst beginnen we altijd de uitzending met het nieuws."}, uur:1 },
  { id:5,  offset:300,  dur:5,   type:"jingle",    what:"Nieuwsjingle",              who:["Techniek"],               extra:{label:"Nieuwsjingle"},                       uur:1 },
  { id:6,  offset:300,  dur:300, type:"nieuws",    what:"Het Nieuws",                who:["Nieuwsredactie"],         extra:{intro:"Mijn naam is [naam]: 'Dit is het nieuws van …dag/tijd'",berichten:""}, uur:1 },
  { id:7,  offset:600,  dur:30,  type:"tekst",     what:"Na nieuws",                 who:["Host"],                   extra:{tekst:"Bedankt (naam) voor het nieuws. Straks… Dus blijf luisteren!"}, uur:1 },
  { id:8,  offset:600,  dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:9,  offset:780,  dur:120, type:"tekst",     what:"Wat wil je delen?",         who:["Host"],                   extra:{tekst:"Wat heb je gespeeld, geluisterd of gezien?"},                  uur:1 },
  { id:10, offset:900,  dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:11, offset:1080, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:12, offset:1260, dur:300, type:"interview", what:"Interview nav nieuws",       who:["Host"],                   extra:{wie:"",type:"Studio",tel:"",functie:"",onderwerp:"",intro:"",vragen:"",achtergrond:"",bronnen:""},         uur:1 },
  { id:13, offset:1560, dur:210, type:"muziek",    what:"Verzoeknummer gast",        who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:""},                      uur:1 },
  { id:14, offset:1800, dur:30,  type:"tekst",     what:"Aankondiging Amsterdams nieuws", who:["Host"],              extra:{tekst:"Kondig af en bedank de gast…"},      uur:1 },
  { id:15, offset:1800, dur:5,   type:"jingle",    what:"Amsterdams Nieuwsjingle",   who:["Techniek"],               extra:{label:"Amsterdams Nieuwsjingle"},            uur:1 },
  { id:16, offset:2100, dur:300, type:"nieuws",    what:"Amsterdams nieuws",         who:["Nieuwsredactie"],         extra:{intro:"Mijn naam is [naam]: 'Dit is het Amsterdamse nieuws'",berichten:""}, uur:1 },
  { id:17, offset:2400, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:18, offset:2580, dur:180, type:"special",   what:"New Music",                 who:["Techniek","Muziekredactie"], extra:{tekst:"",stem_info:""},                 uur:1 },
  { id:19, offset:2760, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:20, offset:2940, dur:300, type:"nieuws",    what:"Entertainment nieuws",      who:["Nieuwsredactie"],         extra:{intro:"Ik heb weer wat lekkere nieuwtjes voor jullie.",berichten:""}, uur:1 },
  { id:21, offset:3240, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:22, offset:3420, dur:180, type:"muziek",    what:"Muziek (reserve)",          who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:1 },
  { id:23, offset:3600, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:2 },
  { id:24, offset:3780, dur:5,   type:"jingle",    what:"Openingsjingle",            who:["Techniek"],               extra:{label:"Openingsjingle"},                    uur:2 },
  { id:25, offset:3780, dur:60,  type:"tekst",     what:"Opening uur 2",             who:["Host"],                   extra:{tekst:"Welkom terug bij MaLive!"},          uur:2 },
  { id:26, offset:3840, dur:120, type:"special",   what:"Wat is het voor een dag",   who:["Host"],                   extra:{tekst:"Zoek op wat voor een special dag het vandaag is."}, uur:2 },
  { id:27, offset:3960, dur:300, type:"nieuws",    what:"Het Nieuws",                who:["Nieuwsredactie"],         extra:{intro:"Mijn naam is [naam]: 'Dit is het nieuws'",berichten:""}, uur:2 },
  { id:28, offset:4260, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:2 },
  { id:29, offset:4440, dur:180, type:"special",   what:"De Plaat en zijn Verhaal",  who:["Host","Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",verhaal:""},  uur:2 },
  { id:30, offset:4620, dur:180, type:"special",   what:"Reportage",                 who:["Eindredactie"],           extra:{omschrijving:"",link:""},                   uur:2 },
  { id:31, offset:4800, dur:180, type:"special",   what:"MaLive.nl / social",        who:["Host"],                   extra:{tekst:"Vanuit onze redactie is nu (naam) te gast."}, uur:2 },
  { id:32, offset:4980, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:2 },
  { id:33, offset:5160, dur:240, type:"special",   what:"LP van de week",            who:["Muziekredactie"],         extra:{lp_naam:"",artiest:"",tekst:""},            uur:2 },
  { id:34, offset:5400, dur:180, type:"muziek",    what:"Muziek (van LP)",           who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:""},                      uur:2 },
  { id:35, offset:5580, dur:300, type:"nieuws",    what:"Amsterdams nieuws",         who:["Nieuwsredactie"],         extra:{intro:"Mijn naam is [naam]",berichten:""},  uur:2 },
  { id:36, offset:5880, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:2 },
  { id:37, offset:6060, dur:180, type:"muziek",    what:"Muziek",                   who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:2 },
  { id:38, offset:6240, dur:300, type:"interview", what:"Interview nav nieuws",       who:["Host"],                   extra:{wie:"",type:"Studio",tel:"",functie:"",onderwerp:"",intro:"",vragen:"",achtergrond:"",bronnen:""},         uur:2 },
  { id:39, offset:6540, dur:210, type:"muziek",    what:"Verzoeknummer gast",        who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:""},                      uur:2 },
  { id:40, offset:6750, dur:180, type:"muziek",    what:"Muziek (reserve)",          who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""},            uur:2 },
  { id:41, offset:6930, dur:60,  type:"tekst",     what:"Afsluiting",                who:["Host"],                   extra:{tekst:"Beste luisteraars, dit was alweer de uitzending voor vandaag. Tot volgende week!"}, uur:2 },
];

function buildBase(startTijd = "12:00") {
  const startSec = timeToSec(startTijd);
  return BASE_OFFSETS.map(item => ({
    ...item,
    time: addSec("00:00", startSec + item.offset),
    duurGeplandSec: item.dur,
    duurWerkelijkSec: item.dur,
    spotifyUri: null,
  }));
}

function buildUurBase(uur, startTijd = "12:00") {
  const startSec = timeToSec(startTijd) + (uur - 1) * 3600;
  const ts = Date.now();
  const defaults = [
    { id:ts+1, offset:0,    dur:180, type:"muziek",    what:"Muziek",            who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""} },
    { id:ts+2, offset:180,  dur:5,   type:"jingle",    what:"Jingle",            who:["Techniek"],                  extra:{label:"Jingle"} },
    { id:ts+3, offset:185,  dur:60,  type:"tekst",     what:`Opening uur ${uur}`,who:["Host"],                      extra:{tekst:""} },
    { id:ts+4, offset:245,  dur:300, type:"nieuws",    what:"Nieuws",            who:["Nieuwsredactie"],            extra:{intro:"",berichten:""} },
    { id:ts+5, offset:545,  dur:180, type:"muziek",    what:"Muziek",            who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""} },
    { id:ts+6, offset:725,  dur:300, type:"interview", what:"Interview",         who:["Host"],                      extra:{wie:"",type:"Studio",tel:"",functie:"",onderwerp:"",intro:"",vragen:"",achtergrond:"",bronnen:""} },
    { id:ts+7, offset:1025, dur:180, type:"muziek",    what:"Muziek",            who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""} },
    { id:ts+8, offset:1205, dur:180, type:"muziek",    what:"Muziek",            who:["Techniek","Muziekredactie"], extra:{artiest:"",nummer:"",feitje:""} },
    { id:ts+9, offset:1385, dur:60,  type:"tekst",     what:"Afsluiting",        who:["Host"],                      extra:{tekst:""} },
  ];
  return defaults.map(item => ({
    ...item,
    time: addSec("00:00", startSec + item.offset),
    duurGeplandSec: item.dur,
    duurWerkelijkSec: item.dur,
    uur,
    spotifyUri: null,
  }));
}

// ─── podcast basistemplate ────────────────────────────────
const PODCAST_OFFSETS = [
  { id:201, offset:0,    dur:15,  type:"jingle",    what:"Intro jingle",          who:["Eindredactie"], extra:{label:"Intro jingle"} },
  { id:202, offset:15,   dur:45,  type:"tekst",     what:"Opening / welkom",      who:["Eindredactie"], extra:{tekst:"Welkom bij [naam podcast]. Ik ben [naam] en vandaag gaan we het hebben over..."} },
  { id:203, offset:60,   dur:45,  type:"tekst",     what:"Introductie onderwerp", who:["Eindredactie"], extra:{tekst:"Wat is er precies aan de hand? Waarom is dit onderwerp interessant?"} },
  { id:204, offset:105,  dur:180, type:"tekst",     what:"Segment 1",             who:["Eindredactie"], extra:{tekst:""} },
  { id:205, offset:285,  dur:15,  type:"jingle",    what:"Tussenjingle",          who:["Eindredactie"], extra:{label:"Tussenjingle"} },
  { id:206, offset:300,  dur:180, type:"tekst",     what:"Segment 2",             who:["Eindredactie"], extra:{tekst:""} },
  { id:207, offset:480,  dur:240, type:"interview", what:"Interview / gesprek",   who:["Eindredactie"], extra:{wie:"",type:"Studio",tel:"",functie:"",onderwerp:"",intro:"",vragen:"",achtergrond:"",bronnen:""} },
  { id:208, offset:720,  dur:90,  type:"tekst",     what:"Segment 3 / conclusie", who:["Eindredactie"], extra:{tekst:""} },
  { id:209, offset:810,  dur:75,  type:"tekst",     what:"Afsluiting",            who:["Eindredactie"], extra:{tekst:"Dat was het voor vandaag. Bedankt voor het luisteren naar [naam podcast]."} },
  { id:210, offset:885,  dur:15,  type:"jingle",    what:"Outro jingle",          who:["Eindredactie"], extra:{label:"Outro jingle"} },
];

function buildPodcast() {
  return PODCAST_OFFSETS.map(item => ({
    ...item,
    time: addSec("00:00", item.offset),
    duurGeplandSec: item.dur,
    duurWerkelijkSec: item.dur,
    uur: 1,
    spotifyUri: null,
  }));
}

function herbereken(items, startTijd = "12:00") {
  const startSec = timeToSec(startTijd);
  const uren = [...new Set(items.map(i => i.uur))].sort((a, b) => a - b);
  const res = [...items];
  uren.forEach(uur => {
    let cursor = startSec + (uur - 1) * 3600;
    res.filter(i => i.uur === uur).forEach(item => {
      const idx = res.findIndex(r => r.id === item.id);
      res[idx] = { ...res[idx], timeBerekend: addSec("00:00", cursor) };
      cursor += item.duurWerkelijkSec;
    });
  });
  return res;
}

function driftSec(items, uur, startTijd = "12:00", lengte = 3600) {
  const startSec = timeToSec(startTijd);
  const uurStart = startSec + (uur - 1) * 3600;
  return uurStart + items.filter(i => i.uur === uur).reduce((s, i) => s + i.duurWerkelijkSec, 0) - (uurStart + lengte);
}

// ════════════════════════════════════════════════════════════
//  Google Sheets API
// ════════════════════════════════════════════════════════════

// ─── Firebase sync helpers ─────────────────────────────────

const BASE_IDS = new Set(BASE_OFFSETS.map(b => b.id));

// Canonical item format for Firebase
function itemToFb(item) {
  return {
    extra: item.extra,
    duurWerkelijkSec: item.duurWerkelijkSec,
    spotifyUri: item.spotifyUri || null,
    type: item.type,
    what: item.what,
    who: item.who || [],
    uur: item.uur || 1,
  };
}

// Canonical JSON voor sync-vergelijking (gesorteerd op id)
function toSyncKey(rundown) {
  return JSON.stringify({
    order: rundown.map(i => String(i.id)),
    items: [...rundown]
      .sort((a, b) => String(a.id).localeCompare(String(b.id)))
      .map(i => ({ id: String(i.id), ...itemToFb(i) }))
  });
}

// Verwerk Firebase snapshot naar lokale rundown state
// recentlyEdited: Map van id (string) → timestamp
function applyFirebaseData(currentRundown, fbData, startTijd, recentlyEdited) {
  if (!fbData) return currentRundown;
  const { items: fbItems = {}, order: fbOrder = [] } = fbData;
  const now = Date.now();

  const currentById = Object.fromEntries(currentRundown.map(i => [String(i.id), i]));
  const mergedById = { ...currentById };

  Object.entries(fbItems).forEach(([idStr, fbItem]) => {
    if (!fbItem || fbItem._deleted) { delete mergedById[idStr]; return; } // tombstone — ook bij basisblokken
    const current = mergedById[idStr];
    const isProtected = now - (recentlyEdited.get(idStr) || 0) < 8000;

    if (!current) {
      // Nieuw item van collega
      const numId = Number(idStr);
      mergedById[idStr] = {
        id: isNaN(numId) ? idStr : numId,
        time: "00:00", timeBerekend: "00:00",
        type: fbItem.type || "tekst",
        what: fbItem.what || "Item",
        who: fbItem.who || [],
        extra: fbItem.extra || {},
        uur: fbItem.uur || 1,
        duurGeplandSec: fbItem.duurWerkelijkSec || 60,
        duurWerkelijkSec: fbItem.duurWerkelijkSec || 60,
        spotifyUri: fbItem.spotifyUri || null,
      };
    } else if (!isProtected) {
      // Update alleen als niet recent lokaal bewerkt
      mergedById[idStr] = {
        ...current,
        extra: fbItem.extra ?? current.extra,
        duurWerkelijkSec: fbItem.duurWerkelijkSec ?? current.duurWerkelijkSec,
        spotifyUri: fbItem.spotifyUri !== undefined ? fbItem.spotifyUri : current.spotifyUri,
        type: fbItem.type || current.type,
        what: fbItem.what || current.what,
        who: fbItem.who || current.who,
        uur: fbItem.uur || current.uur,
      };
    }
  });

  // Verwijder custom items die in Firebase zijn verwijderd
  Object.keys(currentById).forEach(idStr => {
    const id = Number(idStr) || idStr;
    if (!(idStr in fbItems) && !BASE_IDS.has(id)) {
      delete mergedById[idStr];
    }
  });

  // Volgorde uit Firebase toepassen
  const fbOrderStrs = (Array.isArray(fbOrder) ? fbOrder : Object.values(fbOrder)).map(String);
  let ordered;
  if (fbOrderStrs.length > 0) {
    ordered = [
      ...fbOrderStrs.map(id => mergedById[id]).filter(Boolean),
      ...Object.values(mergedById).filter(i => !fbOrderStrs.includes(String(i.id)))
    ];
  } else {
    ordered = [
      ...currentRundown.map(i => mergedById[String(i.id)]).filter(Boolean),
      ...Object.values(mergedById).filter(i => !currentRundown.find(c => String(c.id) === String(i.id)))
    ];
  }

  return herbereken(ordered, startTijd);
}

function useDebounce(value, delay) {
  const [dv, setDv] = useState(value);
  useEffect(() => { const t = setTimeout(()=>setDv(value), delay); return ()=>clearTimeout(t); }, [value, delay]);
  return dv;
}

// ════════════════════════════════════════════════════════════
//  SyncBadge
// ════════════════════════════════════════════════════════════
function SyncBadge({ status }) {
  const cfg = {
    idle:    { color:"#6B7280", label:"" },
    laden:   { color:"#F59E0B", label:"⟳ Laden…" },
    opslaan: { color:"#F59E0B", label:"⟳ Opslaan…" },
    ok:      { color:"#10B981", label:"✓ Gesynchroniseerd" },
    fout:    { color:"#EF4444", label:"✕ Sync mislukt" },
    lokaal:  { color:"#6B7280", label:"● Lokaal" },
  };
  const c = cfg[status] || cfg.idle;
  if (!c.label) return null;
  return (
    <div style={{fontSize:11,color:c.color,padding:"3px 10px",borderRadius:10,
      border:`1px solid ${c.color}55`,background:`${c.color}11`,fontWeight:500}}>
      {c.label}
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  UitzendingModal
// ════════════════════════════════════════════════════════════
function UitzendingModal({ open, uitzendingen, onSelect, onCreate, onClose, onDelete, onCopy, onRename, onArchiveer, laadFout, onHerlaad }) {
  const [archiefOpen, setArchiefOpen] = useState(false);
  const [nieuwDatum, setNieuwDatum] = useState("");
  const [nieuwNaam, setNieuwNaam] = useState("");
  const [nieuwStart, setNieuwStart] = useState("12:00");
  const [nieuwEind, setNieuwEind] = useState("14:00");
  const [rundownType, setRundownType] = useState("standaard"); // "standaard" of "leeg"
  const [aanmaken, setAanmaken] = useState(false);
  const [bevestigId, setBevestigId] = useState(null);
  const [kopieerInfo, setKopieerInfo] = useState(null);
  const [hernoemInfo, setHernoemInfo] = useState(null); // { id, naam }

  function handleHernoemClick(e, u) {
    e.stopPropagation();
    setBevestigId(null);
    setKopieerInfo(null);
    setHernoemInfo({ id: u.id, naam: formatUitzendingNaam(u) });
  }

  function handleCreate() {
    if (!nieuwDatum) return;
    const naam = nieuwNaam || formatDatum(nieuwDatum);
    onCreate({ datum: nieuwDatum, naam, startTijd: nieuwStart, eindTijd: nieuwEind, rundownType });
    setNieuwNaam("");
    setAanmaken(false);
  }

  function handleDeleteClick(e, id) {
    e.stopPropagation();
    setKopieerInfo(null);
    setBevestigId(id);
  }

  function handleDeleteConfirm(e) {
    e.stopPropagation();
    if (onDelete && bevestigId) onDelete(bevestigId);
    setBevestigId(null);
  }

  function handleKopieerClick(e, u) {
    e.stopPropagation();
    setBevestigId(null);
    setKopieerInfo({ id: u.id, datum: "", naam: `Kopie van ${formatUitzendingNaam(u)}`, startTijd: cleanTime(u.startTijd||"12:00"), eindTijd: cleanTime(u.eindTijd||"14:00"), leegKopie: false });
  }

  function handleKopieerBevestig(e) {
    e.stopPropagation();
    if (!kopieerInfo?.datum) return;
    onCopy(kopieerInfo.id, { datum: kopieerInfo.datum, naam: kopieerInfo.naam, startTijd: kopieerInfo.startTijd, eindTijd: kopieerInfo.eindTijd, leegKopie: kopieerInfo.leegKopie || false });
    setKopieerInfo(null);
  }

  if (!open) return null;
  const actieveLijst = uitzendingen.filter(u => !inArchief(u));
  const archiefLijst = uitzendingen.filter(u => inArchief(u)).reverse();
  const weergaveLijst = [
    ...actieveLijst,
    ...(archiefLijst.length > 0 ? [{ __archiefKop: true, aantal: archiefLijst.length }] : []),
    ...(archiefOpen ? archiefLijst : []),
  ];
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:"#fff",borderRadius:12,width:540,maxHeight:"80vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 20px 60px rgba(0,0,0,0.2)"}}>
        <div style={{padding:"20px 24px",borderBottom:`1px solid ${T.border}`,display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:36,height:36,borderRadius:8,background:BRAND.gradient,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:14,color:"#fff"}}>MA</div>
          <div>
            <div style={{fontSize:16,fontWeight:700,color:T.text}}>Uitzending kiezen</div>
            <div style={{fontSize:12,color:T.textMuted}}>Kies een bestaande uitzending of maak een nieuwe aan</div>
          </div>
          {onClose && uitzendingen.length > 0 && (
            <button onClick={onClose} style={{marginLeft:"auto",background:"transparent",border:"none",color:T.textLight,fontSize:20,cursor:"pointer"}}>✕</button>
          )}
        </div>

        <div style={{overflowY:"auto",flex:1}}>
          {uitzendingen.length === 0 && !aanmaken && (
            <div style={{padding:"32px 24px",textAlign:"center"}}>
              {laadFout ? (
                <>
                  <div style={{fontSize:13,color:"#EF4444",fontWeight:600,marginBottom:8}}>✕ Laden mislukt</div>
                  <div style={{fontSize:12,color:T.textMuted,marginBottom:16}}>Controleer je verbinding of probeer het opnieuw.</div>
                  <button onClick={onHerlaad} style={{padding:"8px 20px",background:BRAND.gradient,border:"none",color:"#fff",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:700}}>
                    ↺ Opnieuw proberen
                  </button>
                </>
              ) : (
                <div style={{fontSize:13,color:T.textMuted}}>
                  {DB_KLAAR ? "⏳ Uitzendingen worden geladen…" : "Firebase niet geconfigureerd."}
                </div>
              )}
            </div>
          )}
          {weergaveLijst.map(u => u.__archiefKop ? (
            <div key="archief-kop" onClick={()=>setArchiefOpen(o=>!o)} role="button" tabIndex={0}
              onKeyDown={e=>{ if (e.key==="Enter" || e.key===" ") { e.preventDefault(); setArchiefOpen(o=>!o); } }}
              style={{padding:"10px 24px",cursor:"pointer",display:"flex",alignItems:"center",gap:8,background:"#F3F4F6",
                borderTop:`1px solid ${T.border}`,borderBottom:`1px solid ${T.border}`,fontSize:12,fontWeight:700,color:T.textMuted}}>
              <span>🗄 Archief ({u.aantal})</span>
              <span style={{marginLeft:"auto"}}>{archiefOpen ? "▲" : "▼"}</span>
            </div>
          ) : (
            <div key={u.id}>
              <div onClick={()=>{ setBevestigId(null); setKopieerInfo(null); onSelect(u); }}
                onMouseEnter={e=>e.currentTarget.style.background="#F9FAFB"}
                onMouseLeave={e=>e.currentTarget.style.background="#fff"}
                style={{padding:"14px 24px",cursor:"pointer",display:"flex",alignItems:"center",gap:14,borderBottom: kopieerInfo?.id===u.id ? "none" : `1px solid ${T.border}`,transition:"background 0.1s"}}>
                <div style={{width:10,height:10,borderRadius:"50%",background:BRAND.gradient,flexShrink:0}}/>
                <div style={{flex:1}}>
                  <div style={{fontSize:14,fontWeight:600,color:T.text,display:"flex",alignItems:"center",gap:6}}>
                    {formatUitzendingNaam(u)}
                    {u.format==="podcast" && <span style={{fontSize:10,fontWeight:700,color:"#E64A19",background:"#FFF3EE",border:"1px solid #E64A19",borderRadius:4,padding:"1px 5px"}}>PODCAST</span>}
                  </div>
                  <div style={{fontSize:11,color:T.textMuted,marginTop:2}}>
                    {formatDatum(u.datum)}{u.format!=="podcast" && ` · ${cleanTime(u.startTijd||"12:00")} – ${cleanTime(u.eindTijd||"14:00")}`}
                    {u.aantalUren > 2 && u.format!=="podcast" && <span style={{marginLeft:6,color:BRAND.paars,fontWeight:600}}>{u.aantalUren} uur</span>}
                  </div>
                </div>
                {bevestigId === u.id ? (
                  <div style={{display:"flex",gap:6,alignItems:"center"}} onClick={e=>e.stopPropagation()}>
                    <span style={{fontSize:11,color:"#EF4444",fontWeight:600}}>Verwijderen?</span>
                    <button onClick={handleDeleteConfirm} style={{padding:"3px 10px",background:"#EF4444",border:"none",color:"#fff",borderRadius:4,cursor:"pointer",fontSize:11,fontWeight:700}}>Ja</button>
                    <button onClick={e=>{e.stopPropagation();setBevestigId(null);}} style={{padding:"3px 10px",background:"transparent",border:`1px solid ${T.borderDark}`,color:T.textMuted,borderRadius:4,cursor:"pointer",fontSize:11}}>Nee</button>
                  </div>
                ) : (
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <button onClick={e=>handleHernoemClick(e, u)} title="Naam aanpassen"
                      style={{background:"transparent",border:`1px solid ${T.border}`,color:T.textMuted,borderRadius:4,cursor:"pointer",fontSize:12,padding:"3px 7px",opacity:0.6,lineHeight:1}}
                      onMouseEnter={e=>e.currentTarget.style.opacity="1"}
                      onMouseLeave={e=>e.currentTarget.style.opacity="0.6"}>✏</button>
                    <button onClick={e=>handleKopieerClick(e, u)} title="Uitzending kopiëren"
                      style={{background:"transparent",border:`1px solid ${T.border}`,color:BRAND.paars,borderRadius:4,cursor:"pointer",fontSize:12,padding:"3px 7px",opacity:0.6,lineHeight:1}}
                      onMouseEnter={e=>e.currentTarget.style.opacity="1"}
                      onMouseLeave={e=>e.currentTarget.style.opacity="0.6"}>⧉</button>
                    <button onClick={e=>{ e.stopPropagation(); onArchiveer(u.id, !inArchief(u)); }}
                      title={inArchief(u) ? "Terugzetten uit archief" : "Naar archief"}
                      style={{background:"transparent",border:`1px solid ${T.border}`,color:T.textMuted,borderRadius:4,cursor:"pointer",fontSize:12,padding:"3px 7px",opacity:0.6,lineHeight:1}}
                      onMouseEnter={e=>e.currentTarget.style.opacity="1"}
                      onMouseLeave={e=>e.currentTarget.style.opacity="0.6"}>{inArchief(u) ? "↩" : "🗄"}</button>
                    <button onClick={e=>handleDeleteClick(e, u.id)} title="Uitzending verwijderen"
                      style={{background:"transparent",border:`1px solid ${T.border}`,color:"#EF4444",borderRadius:4,cursor:"pointer",fontSize:12,padding:"3px 7px",opacity:0.6,lineHeight:1}}
                      onMouseEnter={e=>e.currentTarget.style.opacity="1"}
                      onMouseLeave={e=>e.currentTarget.style.opacity="0.6"}>🗑</button>
                    <div style={{fontSize:12,color:BRAND.roze,fontWeight:600}}>Laden →</div>
                  </div>
                )}
              </div>
              {kopieerInfo?.id === u.id && (
                <div style={{padding:"12px 24px",background:"#F9F0FF",borderBottom:`1px solid ${T.border}`,display:"flex",flexDirection:"column",gap:8}} onClick={e=>e.stopPropagation()}>
                  <div style={{fontSize:11,color:BRAND.paars,fontWeight:600,letterSpacing:1,textTransform:"uppercase"}}>Kopiëren naar nieuwe uitzending</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
                    <div>
                      <div style={{fontSize:10,color:T.textMuted,marginBottom:3,fontWeight:500}}>NIEUWE DATUM</div>
                      <input type="date" value={kopieerInfo.datum} onChange={e=>setKopieerInfo(p=>({...p,datum:e.target.value}))}
                        style={{width:"100%",background:"#fff",border:`1px solid ${T.inputBorder}`,color:T.text,padding:"6px 8px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
                    </div>
                    <div>
                      <div style={{fontSize:10,color:T.textMuted,marginBottom:3,fontWeight:500}}>START</div>
                      <input type="time" value={kopieerInfo.startTijd||"12:00"} onChange={e=>setKopieerInfo(p=>({...p,startTijd:e.target.value}))}
                        style={{width:"100%",background:"#fff",border:`1px solid ${T.inputBorder}`,color:T.text,padding:"6px 8px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
                    </div>
                    <div>
                      <div style={{fontSize:10,color:T.textMuted,marginBottom:3,fontWeight:500}}>EIND</div>
                      <input type="time" value={kopieerInfo.eindTijd||"14:00"} onChange={e=>setKopieerInfo(p=>({...p,eindTijd:e.target.value}))}
                        style={{width:"100%",background:"#fff",border:`1px solid ${T.inputBorder}`,color:T.text,padding:"6px 8px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
                    </div>
                  </div>
                  <div>
                    <div style={{fontSize:10,color:T.textMuted,marginBottom:3,fontWeight:500}}>NAAM (optioneel)</div>
                    <input type="text" value={kopieerInfo.naam} onChange={e=>setKopieerInfo(p=>({...p,naam:e.target.value}))}
                      style={{width:"100%",background:"#fff",border:`1px solid ${T.inputBorder}`,color:T.text,padding:"6px 8px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
                  </div>
                  <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                    <button onClick={e=>{e.stopPropagation();setKopieerInfo(p=>({...p,leegKopie:!p.leegKopie}));}}
                      style={{padding:"6px 12px",background:kopieerInfo.leegKopie?"#F3E8FF":"transparent",border:`1px solid ${kopieerInfo.leegKopie?BRAND.paars:T.border}`,color:kopieerInfo.leegKopie?BRAND.paars:T.textMuted,borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:kopieerInfo.leegKopie?700:400}}>
                      {kopieerInfo.leegKopie ? "✓ Lege kopie" : "Lege kopie"}
                    </button>
                    <button onClick={handleKopieerBevestig} disabled={!kopieerInfo.datum}
                      style={{padding:"6px 16px",background:kopieerInfo.datum?BRAND.gradient:"#E5E7EB",border:"none",color:kopieerInfo.datum?"#fff":T.textMuted,borderRadius:6,cursor:kopieerInfo.datum?"pointer":"default",fontSize:12,fontWeight:700}}>Kopiëren</button>
                    <button onClick={e=>{e.stopPropagation();setKopieerInfo(null);}}
                      style={{padding:"6px 12px",background:"transparent",border:`1px solid ${T.border}`,color:T.textMuted,borderRadius:6,cursor:"pointer",fontSize:12}}>Annuleer</button>
                  </div>
                </div>
              )}
              {hernoemInfo?.id === u.id && (
                <div style={{padding:"12px 24px",background:"#F0F9FF",borderBottom:`1px solid ${T.border}`,display:"flex",gap:8,alignItems:"flex-end"}}
                  onClick={e=>e.stopPropagation()}>
                  <div style={{flex:1}}>
                    <div style={{fontSize:10,color:T.textMuted,marginBottom:3,fontWeight:500}}>NIEUWE NAAM</div>
                    <input autoFocus type="text" value={hernoemInfo.naam}
                      onChange={e=>setHernoemInfo(p=>({...p,naam:e.target.value}))}
                      onKeyDown={e=>{
                        if (e.key==="Enter" && hernoemInfo.naam.trim()) { onRename(hernoemInfo.id, hernoemInfo.naam.trim()); setHernoemInfo(null); }
                        if (e.key==="Escape") setHernoemInfo(null);
                      }}
                      style={{width:"100%",background:"#fff",border:`1px solid ${T.inputBorder}`,color:T.text,padding:"6px 10px",fontSize:13,borderRadius:6,boxSizing:"border-box"}}/>
                  </div>
                  <button onClick={()=>{ if(hernoemInfo.naam.trim()) { onRename(hernoemInfo.id, hernoemInfo.naam.trim()); setHernoemInfo(null); } }}
                    disabled={!hernoemInfo.naam.trim()}
                    style={{padding:"6px 16px",background:hernoemInfo.naam.trim()?BRAND.gradient:"#E5E7EB",border:"none",
                      color:hernoemInfo.naam.trim()?"#fff":T.textMuted,borderRadius:6,cursor:hernoemInfo.naam.trim()?"pointer":"default",fontSize:12,fontWeight:700,whiteSpace:"nowrap"}}>
                    Opslaan
                  </button>
                  <button onClick={()=>setHernoemInfo(null)}
                    style={{padding:"6px 12px",background:"transparent",border:`1px solid ${T.border}`,color:T.textMuted,borderRadius:6,cursor:"pointer",fontSize:12}}>
                    Annuleer
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={{borderTop:`1px solid ${T.border}`,padding:"16px 24px"}}>
          {!aanmaken ? (
            <button onClick={()=>setAanmaken(true)} style={{width:"100%",padding:"10px",background:"transparent",border:`1px dashed ${BRAND.roze}`,color:BRAND.roze,borderRadius:8,cursor:"pointer",fontSize:12,fontWeight:600}}>
              + Nieuwe uitzending aanmaken
            </button>
          ) : (
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              <div style={{fontSize:11,color:T.textMuted,fontWeight:600,letterSpacing:1,textTransform:"uppercase"}}>Nieuwe uitzending</div>
              <div style={{display:"grid",gridTemplateColumns:rundownType==="podcast" ? "1fr" : "2fr 1fr 1fr",gap:8}}>
                <div>
                  <div style={{fontSize:11,color:T.textMuted,marginBottom:4,fontWeight:500}}>DATUM</div>
                  <input type="date" value={nieuwDatum} onChange={e=>setNieuwDatum(e.target.value)}
                    style={{width:"100%",background:T.inputBg,border:`1px solid ${T.inputBorder}`,color:T.text,padding:"7px 10px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
                </div>
                {rundownType !== "podcast" && (
                  <>
                    <div>
                      <div style={{fontSize:11,color:T.textMuted,marginBottom:4,fontWeight:500}}>START</div>
                      <input type="time" value={nieuwStart} onChange={e=>setNieuwStart(e.target.value)}
                        style={{width:"100%",background:T.inputBg,border:`1px solid ${T.inputBorder}`,color:T.text,padding:"7px 10px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
                    </div>
                    <div>
                      <div style={{fontSize:11,color:T.textMuted,marginBottom:4,fontWeight:500}}>EIND</div>
                      <input type="time" value={nieuwEind} onChange={e=>setNieuwEind(e.target.value)}
                        style={{width:"100%",background:T.inputBg,border:`1px solid ${T.inputBorder}`,color:T.text,padding:"7px 10px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
                    </div>
                  </>
                )}
              </div>
              {rundownType === "podcast" && (
                <div style={{fontSize:11,color:T.textMuted,background:T.inputBg,border:`1px solid ${T.border}`,borderRadius:6,padding:"7px 10px"}}>
                  🎙 Podcast draaiboek — 15 min — tijden starten op 00:00
                </div>
              )}
              <div>
                <div style={{fontSize:11,color:T.textMuted,marginBottom:4,fontWeight:500}}>NAAM (optioneel)</div>
                <input type="text" value={nieuwNaam} onChange={e=>setNieuwNaam(e.target.value)}
                  placeholder={nieuwDatum ? formatDatum(nieuwDatum) : "Naam van de uitzending"}
                  style={{width:"100%",background:T.inputBg,border:`1px solid ${T.inputBorder}`,color:T.text,padding:"7px 10px",fontSize:12,borderRadius:6,boxSizing:"border-box"}}/>
              </div>
              <div>
                <div style={{fontSize:11,color:T.textMuted,marginBottom:6,fontWeight:500}}>STARTPUNT</div>
                <div style={{display:"flex",gap:8}}>
                  {["standaard","leeg","podcast"].map(t=>(
                    <button key={t} onClick={()=>setRundownType(t)} style={{flex:1,padding:"7px",fontSize:12,borderRadius:6,cursor:"pointer",fontWeight:rundownType===t?700:400,
                      border:`1px solid ${rundownType===t?BRAND.roze:T.border}`,
                      background:rundownType===t?`${BRAND.roze}12`:T.bg,
                      color:rundownType===t?BRAND.roze:T.textMuted}}>
                      {t==="standaard" ? "📋 Standaard" : t==="leeg" ? "⬜ Leeg" : "🎙 Podcast"}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{display:"flex",gap:8,marginTop:4}}>
                <button onClick={()=>setAanmaken(false)} style={{flex:1,padding:"8px",background:"transparent",border:`1px solid ${T.border}`,color:T.textMuted,borderRadius:6,cursor:"pointer",fontSize:12}}>Annuleer</button>
                <button onClick={handleCreate} disabled={!nieuwDatum} style={{flex:2,padding:"8px",background:BRAND.gradient,border:"none",color:"#fff",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:700,opacity:nieuwDatum?1:0.4}}>Aanmaken</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  ZoekModal
// ════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════
//  GeschiedenisModal — eerdere versies van een draaiboek terugzetten
// ════════════════════════════════════════════════════════════
const GESCH_INTERVAL_MS = 60000; // per draaiboek hooguit één kopie per minuut, hoeveel schermen er ook open zijn
const GESCH_MAX = 60;            // per draaiboek de laatste 60 kopieën bewaren (ruim een uur actief werk)

function GeschiedenisModal({ open, uitzId, onClose, onHerstel }) {
  const [lijst, setLijst] = useState(null);
  const [fout, setFout] = useState(false);
  const [bevestig, setBevestig] = useState(null);
  const [bezig, setBezig] = useState(false);

  useEffect(() => {
    if (!open || !uitzId) return;
    setLijst(null); setFout(false); setBevestig(null); setBezig(false);
    get(dbRef(db, `geschiedenisIndex/${uitzId}`))
      .then(snap => {
        const v = snap.exists() ? snap.val() : {};
        setLijst(Object.entries(v).map(([k, m]) => ({ key: k, ...m })).sort((a, b) => b.tijd - a.tijd));
      })
      .catch(() => setFout(true));
  }, [open, uitzId]);

  if (!open) return null;

  function tijdTekst(ts) {
    const d = new Date(ts), nu = new Date();
    const tijd = d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
    return d.toDateString() === nu.toDateString() ? `Vandaag ${tijd}` : `${d.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" })} ${tijd}`;
  }

  async function herstel(key) {
    setBezig(true);
    const ok = await onHerstel(key);
    setBezig(false);
    if (ok) onClose();
  }

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={onClose}>
      <div style={{background:"#fff",borderRadius:10,width:520,maxWidth:"calc(100vw - 32px)",maxHeight:"80vh",display:"flex",flexDirection:"column",boxShadow:"0 20px 60px rgba(0,0,0,0.2)"}} onClick={e=>e.stopPropagation()}>
        <div style={{padding:"14px 18px",borderBottom:`1px solid ${T.border}`}}>
          <div style={{fontSize:14,fontWeight:700,color:T.text}}>🕘 Geschiedenis</div>
          <div style={{fontSize:12,color:T.textMuted,marginTop:4}}>Is er tekst verdwenen? Kies een versie van vóór dat moment en zet die terug. De huidige stand wordt eerst bewaard, dus terugzetten kun je weer ongedaan maken.</div>
        </div>
        <div style={{overflowY:"auto",flex:1}}>
          {fout && <div style={{padding:"16px 18px",color:"#EF4444",fontSize:12}}>De geschiedenis kon niet geladen worden. Probeer het opnieuw.</div>}
          {!fout && lijst === null && <div style={{padding:"16px 18px",color:T.textMuted,fontSize:12}}>Laden…</div>}
          {!fout && lijst && lijst.length === 0 && <div style={{padding:"16px 18px",color:T.textMuted,fontSize:12}}>Nog geen versies bewaard. Zodra er in dit draaiboek gewerkt wordt, verschijnen ze hier.</div>}
          {!fout && lijst && lijst.map((v, i) => {
            const ouder = lijst[i + 1];
            const verlies = ouder && ouder.tekens > 200 && v.tekens < ouder.tekens * 0.7;
            return (
              <div key={v.key} style={{padding:"10px 18px",borderBottom:`1px solid ${T.border}`,display:"flex",alignItems:"center",gap:10,background:verlies?"#FEF2F2":"#fff"}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:600,color:T.text}}>{tijdTekst(v.tijd)}{v.reden==="voor terugzetten" && <span style={{fontWeight:400,color:T.textMuted}}> · vóór terugzetten</span>}</div>
                  <div style={{fontSize:11,color:verlies?"#B91C1C":T.textMuted,marginTop:2}}>
                    {v.blokken} blokken · {v.tekens.toLocaleString("nl-NL")} tekens tekst · {v.rol}{verlies ? " · ⚠ hier verdween veel tekst" : ""}
                  </div>
                </div>
                {bevestig === v.key ? (
                  <div style={{display:"flex",gap:4,flexShrink:0}}>
                    <button disabled={bezig} onClick={()=>herstel(v.key)} style={{padding:"5px 10px",fontSize:12,background:BRAND.roze,border:"none",color:"#fff",borderRadius:4,cursor:"pointer",fontWeight:700}}>{bezig?"…":"Ja, terugzetten"}</button>
                    <button disabled={bezig} onClick={()=>setBevestig(null)} style={{padding:"5px 10px",fontSize:12,background:"transparent",border:`1px solid ${T.borderDark}`,color:T.textMuted,borderRadius:4,cursor:"pointer"}}>Nee</button>
                  </div>
                ) : (
                  <button onClick={()=>setBevestig(v.key)} style={{flexShrink:0,padding:"5px 10px",fontSize:12,background:"transparent",border:`1px solid ${BRAND.roze}`,color:BRAND.roze,borderRadius:4,cursor:"pointer",fontWeight:600}}>Terugzetten</button>
                )}
              </div>
            );
          })}
        </div>
        <div style={{padding:"10px 18px",borderTop:`1px solid ${T.border}`,display:"flex",justifyContent:"flex-end"}}>
          <button onClick={onClose} style={{padding:"6px 14px",fontSize:12,background:"transparent",border:`1px solid ${T.borderDark}`,color:T.textMuted,borderRadius:6,cursor:"pointer"}}>Sluiten</button>
        </div>
      </div>
    </div>
  );
}

function ZoekModal({ open, onClose, onSelect }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(()=>{ if(open){setQ("");setResults([]);} },[open]);

  async function zoek() {
    if (!q.trim()) return;
    setLoading(true); setResults([]);
    try {
      const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=10&lang=nl_nl`);
      const d = await r.json();
      setResults((d.results||[]).map(t=>({
        id:t.trackId, artiest:t.artistName,
        nummer:t.trackName, album:t.collectionName,
        duurSec:Math.round((t.trackTimeMillis||0)/1000),
        cover:t.artworkUrl60,
      })));
    } catch { setResults([{fout:true}]); }
    setLoading(false);
  }

  if (!open) return null;
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={onClose}>
      <div style={{background:"#fff",borderRadius:10,width:500,maxHeight:"75vh",display:"flex",flexDirection:"column",boxShadow:"0 20px 60px rgba(0,0,0,0.2)"}} onClick={e=>e.stopPropagation()}>
        <div style={{padding:"14px 18px",borderBottom:`1px solid ${T.border}`,display:"flex",alignItems:"center"}}>
          <span style={{fontSize:14,fontWeight:700,color:T.text}}>🎵 Zoek nummer via iTunes</span>
        </div>
        <div style={{padding:"12px 18px",borderBottom:`1px solid ${T.border}`,display:"flex",gap:8}}>
          <input value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==="Enter"&&zoek()}
            placeholder="Artiest + nummer…" autoFocus
            style={{flex:1,background:T.inputBg,border:`1px solid ${T.inputBorder}`,color:T.text,padding:"8px 12px",fontSize:13,borderRadius:6}}/>
          <button onClick={zoek} style={{padding:"8px 18px",background:BRAND.gradient,border:"none",color:"#fff",borderRadius:6,cursor:"pointer",fontWeight:700,fontSize:13}}>
            {loading?"…":"Zoek"}
          </button>
        </div>
        <div style={{overflowY:"auto",flex:1}}>
          {results.map((r,i)=>r.fout
            ? <div key={i} style={{padding:"16px 18px",color:"#EF4444",fontSize:12}}>Zoeken mislukt.</div>
            : <div key={r.id} onClick={()=>{onSelect(r);onClose();}}
                onMouseEnter={e=>e.currentTarget.style.background=T.inputBg}
                onMouseLeave={e=>e.currentTarget.style.background="#fff"}
                style={{padding:"10px 18px",borderBottom:`1px solid ${T.border}`,cursor:"pointer",display:"flex",gap:10,alignItems:"center",transition:"background 0.1s"}}>
                <div style={{width:36,height:36,borderRadius:4,background:T.bg,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,overflow:"hidden"}}>
                  {r.cover?<img src={r.cover} style={{width:"100%",height:"100%",objectFit:"cover"}} alt=""/>:"♪"}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,color:T.text,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.nummer}</div>
                  <div style={{fontSize:11,color:T.textMuted}}>{r.artiest}{r.album?` · ${r.album}`:""}</div>
                </div>
                <div style={{flexShrink:0,fontSize:13,fontWeight:700,color:r.duurSec?BRAND.paars:T.textLight,fontFamily:"'IBM Plex Mono',monospace"}}>
                  {r.duurSec?toMMSS(r.duurSec):"?:??"}
                </div>
              </div>
          )}
          {!loading&&results.length===0&&q&&(
            <div style={{padding:"24px",color:T.textLight,fontSize:12,textAlign:"center"}}>Nog geen resultaten.</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  DuurInvoer
// ════════════════════════════════════════════════════════════
function DuurInvoer({ item, onChange, onZoek, showZoek=true }) {
  const [val, setVal] = useState(toMMSS(item.duurWerkelijkSec));
  useEffect(()=>setVal(toMMSS(item.duurWerkelijkSec)),[item.duurWerkelijkSec]);
  const drift = item.duurWerkelijkSec - item.duurGeplandSec;
  function commit(v) { const s=toSec(v); if(s>0) onChange(item.id,s); }
  return (
    <div style={{display:"flex",alignItems:"center",gap:8,marginTop:8,flexWrap:"wrap"}}>
      <span style={{fontSize:10,letterSpacing:1,color:T.textMuted,textTransform:"uppercase",fontWeight:500}}>Duur</span>
      <input value={val} onChange={e=>setVal(e.target.value)}
        onBlur={e=>commit(e.target.value)} onKeyDown={e=>e.key==="Enter"&&commit(val)}
        placeholder="m:ss"
        style={{width:60,background:T.inputBg,border:`1px solid ${T.inputBorder}`,color:T.text,padding:"4px 8px",fontSize:12,fontFamily:"'IBM Plex Mono',monospace",borderRadius:4,textAlign:"center"}}/>
      <span style={{fontSize:11,color:"#2D3444",fontWeight:500}}>gepland: {toMMSS(item.duurGeplandSec)}</span>
      {Math.abs(drift)>3 && (
        <span style={{fontSize:11,fontWeight:700,fontFamily:"'IBM Plex Mono',monospace",
          color:drift>0?"#D97706":"#059669",background:drift>0?"#FEF3C7":"#D1FAE5",
          padding:"2px 8px",borderRadius:8,border:drift>0?"1px solid #FDE68A":"1px solid #A7F3D0"}}>
          {drift>0?"+":""}{toMMSS(Math.abs(drift))}
        </span>
      )}
      {showZoek && <button onClick={onZoek}
        style={{marginLeft:"auto",padding:"4px 12px",fontSize:11,background:"#F3F4F6",
          border:`1px solid ${T.borderDark}`,color:T.text,borderRadius:4,cursor:"pointer",whiteSpace:"nowrap",fontWeight:500}}>
        🔍 Zoek nummer
      </button>}
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  DriftBalk
// ════════════════════════════════════════════════════════════
function DriftBalk({ items, uur, startTijd }) {
  const drift = driftSec(items, uur, startTijd);
  const abs = Math.abs(drift);
  const startSec = timeToSec(startTijd||"12:00");
  const uurEindTijd = addSec("00:00", startSec + uur * 3600);
  const label = abs<5 ? null : drift>0
    ? `⚠ +${toMMSS(abs)} te lang — eindigt om ${addSec(uurEindTijd, drift)}`
    : `↑ ${toMMSS(abs)} te kort — eindigt om ${addSec(uurEindTijd, drift)}`;
  return (
    <div style={{marginBottom:12,padding:"8px 12px",borderRadius:6,display:"flex",alignItems:"center",gap:10,
      background:!label?"#ECFDF5":drift>0?"#FFFBEB":"#EFF6FF",
      border:`1px solid ${!label?"#A7F3D0":drift>0?"#FDE68A":"#BFDBFE"}`}}>
      <span style={{fontSize:11,color:!label?"#065F46":drift>0?"#92400E":"#1E40AF",fontWeight:600}}>
        {label||"✓ Op schema"}
      </span>
      {label&&<div style={{flex:1,height:2,background:drift>0?"#FDE68A":"#BFDBFE",borderRadius:2}}>
        <div style={{height:"100%",borderRadius:2,background:drift>0?"#D97706":"#1D4ED8",width:`${Math.min(100,abs/36*100)}%`}}/>
      </div>}
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  TotaalBalk — overzicht van het hele uur, altijd zichtbaar
//  Alleen weergave: leest de blokken, schrijft niets weg.
// ════════════════════════════════════════════════════════════
function TotaalBalk({ items, uur, startTijd, onKlik, lengte = 3600 }) {
  const uurItems = items.filter(i => i.uur === uur);
  const drift = driftSec(items, uur, startTijd, lengte);
  const abs = Math.round(Math.abs(drift));
  const startSec = timeToSec(startTijd||"12:00");
  const uurStartTijd = addSec("00:00", startSec + (uur - 1) * 3600);
  const uurEindTijd = addSec("00:00", startSec + (uur - 1) * 3600 + lengte);
  const totaal = uurItems.reduce((s, i) => s + (i.duurWerkelijkSec||0), 0);
  const schaal = Math.max(lengte, totaal);
  const ok = abs < 5;
  const tekort = drift < 0;
  const kleur = ok ? "#047857" : tekort ? "#B45309" : "#B91C1C";
  const achtergrond = ok ? "#ECFDF5" : tekort ? "#FFF7ED" : "#FEF2F2";
  const rand = ok ? "#6EE7B7" : tekort ? "#FDBA74" : "#FCA5A5";
  const tijdTekst = s => {
    const m = Math.floor(s/60), r = s%60;
    return m>0 ? (r>0 ? `${m} min ${r} sec` : `${m} min`) : `${r} sec`;
  };
  const kop = ok ? "Het uur klopt" : tekort ? `Je mist nog ${tijdTekst(abs)}` : `Je zit ${tijdTekst(abs)} over`;
  const uitleg = ok
    ? `${uurStartTijd} tot ${uurEindTijd}`
    : `Het uur eindigt nu om ${addSec(uurEindTijd, drift)} in plaats van ${uurEindTijd}`;
  return (
    <div style={{position:"sticky",top:0,zIndex:20,background:T.bg,paddingBottom:6,marginBottom:2}}>
      <div title={uitleg} style={{display:"flex",alignItems:"center",gap:10,padding:"5px 10px",borderRadius:6,
        background:ok?T.bg:achtergrond,border:`1px solid ${ok?T.border:rand}`}}>
        <span style={{flexShrink:0,fontSize:12,fontWeight:600,color:kleur,whiteSpace:"nowrap"}}>{ok?"✓ ":"⚠ "}{kop}</span>
        <span style={{flexShrink:0,fontSize:10,fontWeight:500,color:T.textMuted,fontFamily:"'IBM Plex Mono',monospace"}}>{uurStartTijd}</span>
        <div style={{position:"relative",flex:1,minWidth:60,display:"flex",height:6,borderRadius:3,overflow:"hidden",background:"#E5E7EB"}}>
          {uurItems.map(item => {
            const tc = typeConfig[item.type] || typeConfig.tekst;
            const dur = item.duurWerkelijkSec || 0;
            return (
              <div key={item.id} onClick={()=>onKlik&&onKlik(item.id)}
                title={`${item.what||tc.label} · ${toMMSS(dur)}`}
                style={{width:`${dur/schaal*100}%`,flexShrink:0,background:tc.color,opacity:0.7,borderRight:"1px solid #fff",cursor:"pointer"}}/>
            );
          })}
          {totaal > lengte && (
            <div style={{position:"absolute",left:`${lengte/schaal*100}%`,top:0,bottom:0,width:2,background:"#000"}}/>
          )}
        </div>
        <span style={{flexShrink:0,fontSize:10,fontWeight:500,color:T.textMuted,fontFamily:"'IBM Plex Mono',monospace"}}>{uurEindTijd}</span>
      </div>
      {!ok && <div style={{fontSize:11,color:kleur,marginTop:3,paddingLeft:10}}>{uitleg}</div>}
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  BlokRegel — ingeklapt blok: één compacte regel
//  Alleen weergave: leest het blok, schrijft niets weg.
// ════════════════════════════════════════════════════════════
function BlokRegel({ item, onOpen, isPast }) {
  const tc = typeConfig[item.type] || typeConfig.tekst;
  const naam = (item.extra && item.extra._naam) || item.what;
  const tid = item.timeBerekend || item.time;
  const sub = item.type === "muziek" && item.extra && (item.extra.artiest || item.extra.nummer)
    ? [item.extra.artiest, item.extra.nummer].filter(Boolean).join(" — ") : "";
  return (
    <div onClick={onOpen} role="button" tabIndex={0} title="Klik om te openen"
      onKeyDown={e=>{ if (e.key==="Enter" || e.key===" ") { e.preventDefault(); onOpen(); } }}
      style={{display:"flex",alignItems:"center",gap:10,padding:"8px 12px",marginBottom:4,borderRadius:6,cursor:"pointer",
        background:tc.bg,border:`1px solid ${tc.color}33`,borderLeft:`4px solid ${tc.color}`,opacity:isPast?0.55:1}}>
      <span style={{width:48,flexShrink:0,fontSize:12,fontFamily:"'IBM Plex Mono',monospace",fontWeight:600,color:"#374151"}}>{tid}</span>
      <span style={{flexShrink:0,fontSize:10,letterSpacing:1,color:tc.color,fontWeight:700,background:`${tc.color}15`,padding:"2px 7px",borderRadius:4}}>{tc.icon} {tc.label}</span>
      <span style={{flex:1,minWidth:0,fontSize:13,fontWeight:600,color:"#0D0F12",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
        {naam}{sub ? ` · ${sub}` : ""}
      </span>
      <span style={{flexShrink:0,fontSize:11,fontWeight:500,color:"#2D3444"}}>{toMMSS(item.duurWerkelijkSec)}</span>
      <span style={{flexShrink:0,fontSize:12,color:tc.color}}>▼</span>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  TekstPopup
// ════════════════════════════════════════════════════════════
function TekstPopup({ open, label, value, onChange, onClose }) {
  const [voorlees, setVoorlees] = useState(false);
  if (!open) return null;
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:3000,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={onClose}>
      <div style={{background:"#fff",borderRadius:12,width:680,maxHeight:"85vh",display:"flex",flexDirection:"column",boxShadow:"0 20px 60px rgba(0,0,0,0.2)"}} onClick={e=>e.stopPropagation()}>
        <div style={{padding:"14px 20px",borderBottom:`1px solid ${T.border}`,display:"flex",alignItems:"center",gap:10}}>
          <div style={{fontSize:13,fontWeight:700,color:T.text,flex:1}}>{label}</div>
          <button onClick={()=>setVoorlees(v=>!v)} style={{padding:"5px 14px",borderRadius:20,border:"1px solid",cursor:"pointer",fontSize:12,fontWeight:600,
            borderColor:voorlees?BRAND.roze:T.borderDark,background:voorlees?`${BRAND.roze}15`:T.bg,color:voorlees?BRAND.roze:T.textMuted}}>
            {voorlees ? "📖 Voorlees aan" : "📖 Voorlees uit"}
          </button>
          <button onClick={onClose} style={{background:"transparent",border:"none",fontSize:20,cursor:"pointer",color:T.textMuted,marginLeft:4}}>✕</button>
        </div>
        <div style={{flex:1,padding:"16px 20px",overflowY:"auto"}}>
          <textarea value={value||""} onChange={e=>onChange(e.target.value)} autoFocus
            style={{width:"100%",minHeight:320,background:voorlees?"#FFFDF5":"#fff",border:`1px solid ${T.inputBorder}`,color:T.text,
              padding:"12px 14px",fontSize:voorlees?22:13,lineHeight:voorlees?2.2:1.6,
              fontFamily:voorlees?"'Georgia','Times New Roman',serif":"'IBM Plex Mono',monospace",
              borderRadius:6,boxSizing:"border-box",resize:"none",outline:"none",transition:"all 0.2s"}}/>
        </div>
        <div style={{padding:"10px 20px",borderTop:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{fontSize:11,color:T.textMuted,display:"flex",gap:16}}>
            <span>{(value||"").trim().split(/\s+/).filter(Boolean).length} woorden</span>
            <span style={{color:BRAND.paars,fontWeight:600}}>
              ⏱ ~{Math.ceil((value||"").trim().split(/\s+/).filter(Boolean).length / 130 * 60)} sec spreektijd
            </span>
          </div>
          <button onClick={onClose} style={{padding:"7px 20px",background:BRAND.gradient,border:"none",color:"#fff",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:600}}>
            Opslaan & sluiten
          </button>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  EditableField
// ════════════════════════════════════════════════════════════
function EF({ label, value, onChange, multiline=false, placeholder="", disabled=false, minHeight=192 }) {
  const [popupOpen, setPopupOpen] = useState(false);
  const s={width:"100%",background:disabled?"transparent":"rgba(255,255,255,0.7)",border:disabled?"none":`1px solid #9CA3AF`,color:"#0A0C10",padding:"7px 10px",fontSize:13,fontFamily:"'IBM Plex Mono',monospace",
    lineHeight:"1.5",borderRadius:4,boxSizing:"border-box",resize:"vertical"};
  if (disabled) return (
    <div style={{marginBottom:8}}>
      {label&&<div style={{fontSize:10,letterSpacing:1,color:"#0A0C10",textTransform:"uppercase",marginBottom:5,fontWeight:700}}>{label}</div>}
      <div style={{...s,whiteSpace:"pre-wrap",color:value?"#0A0C10":"#9CA3AF",minHeight:multiline?minHeight:undefined}}>{value||placeholder}</div>
    </div>
  );
  return (
    <div style={{marginBottom:8}}>
      {label&&<div style={{fontSize:10,letterSpacing:1,color:"#0A0C10",textTransform:"uppercase",marginBottom:5,fontWeight:700}}>{label}</div>}
      {multiline ? (
        <div style={{display:"flex",gap:6,alignItems:"flex-start"}}>
          <button onClick={()=>setPopupOpen(true)} title="Groter bewerken"
            style={{flexShrink:0,background:"#fff",border:`1px solid ${T.borderDark}`,cursor:"pointer",
              fontSize:13,color:BRAND.paars,padding:"6px 8px",borderRadius:4,fontWeight:700,lineHeight:1,
              boxShadow:"0 1px 3px rgba(0,0,0,0.1)",marginTop:1}}>⛶</button>
          <textarea value={value||""} onChange={e=>onChange(e.target.value)} placeholder={placeholder} style={{...s,minHeight,flex:1}}/>
          <TekstPopup open={popupOpen} label={label} value={value} onChange={onChange} onClose={()=>setPopupOpen(false)}/>
        </div>
      ) : (
        <input type="text" value={value||""} onChange={e=>onChange(e.target.value)} placeholder={placeholder} style={s}/>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  InterviewBlok
// ════════════════════════════════════════════════════════════
function InterviewBlok({ item, upd, onDuurChange, readOnly }) {
  const [uitklap, setUitklap] = useState(false);
  const e = item.extra;

  function berekenDuur(intro, vragen) {
    const sec = Math.max(60, Math.ceil(
      ((intro||"")+" "+(vragen||"")).trim().split(/\s+/).filter(Boolean).length / 130 * 60
    ));
    onDuurChange(item.id, sec);
  }

  return (
    <>
      <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr",gap:8}}>
        <EF label="Naam gast" value={e.wie} onChange={v=>upd("wie",v)} placeholder="Volledige naam" disabled={readOnly}/>
        <EF label="Studio / Telefonisch" value={e.type} onChange={v=>upd("type",v)} placeholder="Studio" disabled={readOnly}/>
        <EF label="Telefoonnummer" value={e.tel} onChange={v=>upd("tel",v)} placeholder="06-…" disabled={readOnly}/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        <EF label="Functie" value={e.functie} onChange={v=>upd("functie",v)} placeholder="Functie / rol" disabled={readOnly}/>
        <EF label="Onderwerp" value={e.onderwerp} onChange={v=>upd("onderwerp",v)} placeholder="Waar gaat het gesprek over?" disabled={readOnly}/>
      </div>
      <EF label="Introductietekst" value={e.intro}
        onChange={v=>{ upd("intro",v); berekenDuur(v, e.vragen); }}
        multiline minHeight={280} placeholder="Schrijf hier de introductietekst…" disabled={readOnly}/>
      <EF label="Interviewvragen" value={e.vragen}
        onChange={v=>{ upd("vragen",v); berekenDuur(e.intro, v); }}
        multiline minHeight={320} placeholder={"1. …\n2. …\n3. …"} disabled={readOnly}/>

      <button onClick={()=>setUitklap(u=>!u)} style={{display:"flex",alignItems:"center",gap:6,padding:"5px 0",
        background:"transparent",border:"none",cursor:"pointer",fontSize:11,color:T.textMuted,fontWeight:600,marginBottom:4}}>
        <span style={{fontSize:10}}>{uitklap?"▲":"▼"}</span>
        {uitklap?"Verberg extra info":"Achtergrond & bronnen"}
      </button>

      {uitklap&&<>
        <EF label="Achtergrond informatie" value={e.achtergrond||""} onChange={v=>upd("achtergrond",v)} multiline placeholder="Relevante achtergrond over de gast of het onderwerp…" disabled={readOnly}/>
        <EF label="Bronnen (links, artikelen, etc.)" value={e.bronnen||""} onChange={v=>upd("bronnen",v)} multiline placeholder={"https://…\nhttps://…"} disabled={readOnly}/>
      </>}

      <DuurInvoer item={item} onChange={onDuurChange} showZoek={false}/>
    </>
  );
}

// ════════════════════════════════════════════════════════════
//  ItemCard
// ════════════════════════════════════════════════════════════
const whoVis = {
  Eindredactie:  null,
  Host:          null,
  Techniek:      ["Techniek","Eindredactie"],
  Nieuwsredactie:["Nieuwsredactie","Eindredactie"],
  Muziekredactie:["Muziekredactie","Eindredactie"],
};

// ─── Blokslot: één bewerker per blok tegelijk ──────────────
function isBewerkVeld(el) {
  if (!el || !el.closest) return false;
  if (el.closest("[data-geen-slot]")) return false;
  return !!el.closest("input, textarea, select, button");
}
const SESSIE_ID = Math.random().toString(36).slice(2) + Date.now().toString(36); // uniek per tabblad
const SLOT_MS = 60000;        // slot vervalt een minuut na de laatste toetsaanslag
const SLOT_VERNIEUW_MS = 10000; // tijdens typen hooguit elke 10 seconden het slot verversen

function ItemCard({ item, role, onUpdate, onDuurChange, onZoek, onDeleteVraag, onDeleteBevestig, onDeleteAnnuleer, verwijderBevestig, onRename, isActive, isPast, onInklap, slot = "vrij", onSlotPak, onSlotLos, onSlotBezig }) {
  const tc = typeConfig[item.type]||typeConfig.tekst;
  if (whoVis[role]&&!item.who.some(w=>(whoVis[role]).includes(w))) return null;
  // Slot: "anders" = een collega bewerkt dit blok; "mijnVerlopen" = eigen slot verlopen na een minuut niets doen
  const readOnly = slot === "anders" || slot === "mijnVerlopen";
  const canEdit = role==="Eindredactie" || role==="Host" || item.who.includes(role);
  const kanHernoemen = role==="Eindredactie" && item.type !== "muziek" && !readOnly;
  const dimmed = isPast&&!isActive;
  const upd = (k,v)=>onUpdate(item.id,{...item.extra,[k]:v});
  const tidAfwijkt = item.timeBerekend && item.timeBerekend!==item.time;
  const displayNaam = item.extra._naam || item.what;

  return (
    <div style={{display:"flex",alignItems:"flex-start",opacity:dimmed?0.35:1,transition:"opacity 0.3s",
      outline:isActive?`2px solid ${tc.color}`:"none",outlineOffset:2,
      borderRadius:6,marginBottom:4,background:isActive?`${tc.color}08`:"transparent"}}>

      <div style={{width:56,flexShrink:0,paddingTop:12,textAlign:"right",paddingRight:10}}>
        <div style={{fontSize:12,fontFamily:"'IBM Plex Mono',monospace",fontWeight:isActive?700:500,
          color:isActive?tc.color:tidAfwijkt?"#D97706":"#374151"}}>
          {item.timeBerekend||item.time}
        </div>
        {tidAfwijkt&&<div style={{fontSize:9,color:T.textLight,textDecoration:"line-through",lineHeight:1.2}}>{item.time}</div>}
        <div style={{fontSize:9,color:"#2D3444",marginTop:1,fontWeight:500}}>{toMMSS(item.duurWerkelijkSec)}</div>
      </div>

      <div style={{width:3,flexShrink:0,background:tc.color,borderRadius:"2px 0 0 2px",alignSelf:"stretch",marginTop:4,marginBottom:4}}/>

      <div
        // Slot geldt voor het hele blok: titel, velden en tijd
        onFocusCapture={e=>{ if (!isBewerkVeld(e.target)) return; if (readOnly) { e.target.blur && e.target.blur(); return; } onSlotPak&&onSlotPak(item.id); }}
        onPointerDownCapture={e=>{ if (!readOnly && isBewerkVeld(e.target)) onSlotPak&&onSlotPak(item.id); }}
        onBlurCapture={e=>{
          // Pas na de focuswissel kijken waar de focus heen ging. Wisselen naar een ander tabblad of
          // programma (venster verliest focus) telt niet als "blok verlaten"; dan vervalt het slot pas na een minuut.
          const wrap=e.currentTarget;
          setTimeout(()=>{ if (!document.hasFocus()) return; if (!wrap.contains(document.activeElement)) onSlotLos&&onSlotLos(item.id); }, 0);
        }}
        onInputCapture={()=>{ if (!readOnly) onSlotBezig&&onSlotBezig(item.id); }}
        style={{flex:1,background:slot==="anders"?`linear-gradient(${tc.color}1F, ${tc.color}1F), ${tc.bg}`:tc.bg,borderRadius:"0 6px 6px 0",padding:"10px 14px",
        border:`1px solid ${tc.color}33`,borderLeft:"none",marginTop:4,marginBottom:4,
        boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
        <div onClick={onInklap} title={onInklap?"Klik om in te klappen":undefined}
          style={{display:"flex",alignItems:"center",gap:6,marginBottom:canEdit?8:0,cursor:onInklap?"pointer":"default",
          paddingBottom:canEdit?7:0,borderBottom:canEdit?`1px solid ${tc.color}33`:"none"}}>
          <span style={{fontSize:10,letterSpacing:1,color:tc.color,fontWeight:700,
            background:`${tc.color}15`,padding:"2px 7px",borderRadius:4}}>{tc.icon} {tc.label}</span>
          {item.type !== "muziek" && (
            kanHernoemen ? (
              <input value={displayNaam} onChange={e=>onRename(item.id, e.target.value)} onClick={e=>e.stopPropagation()}
                style={{fontSize:13,color:"#0D0F12",fontWeight:600,background:"transparent",
                  border:"none",borderBottom:"1px dashed #C8CDD5",outline:"none",
                  padding:"0 2px",minWidth:120,flex:1,fontFamily:"'Inter','Segoe UI',sans-serif"}}/>
            ) : (
              <span style={{fontSize:13,color:"#0D0F12",fontWeight:600}}>{displayNaam}</span>
            )
          )}
          <div data-geen-slot onClick={e=>e.stopPropagation()} style={{marginLeft:"auto",display:"flex",gap:4,flexWrap:"wrap",justifyContent:"flex-end",cursor:"default"}}>
            {item.who.map(w=>(
              <span key={w} style={{fontSize:10,padding:"2px 7px",borderRadius:10,
                background:`${roleColors[w]||"#6B7280"}18`,color:roleColors[w]||T.textMuted,
                border:`1px solid ${roleColors[w]||"#6B7280"}33`,fontWeight:500}}>{w}</span>
            ))}
            {onDeleteVraag && (
              verwijderBevestig ? (
                <div style={{display:"flex",gap:4,alignItems:"center",marginLeft:4}}>
                  <span style={{fontSize:10,color:"#EF4444",fontWeight:600}}>Verwijderen?</span>
                  <button onClick={onDeleteBevestig} style={{fontSize:10,padding:"2px 8px",background:"#EF4444",border:"none",color:"#fff",borderRadius:4,cursor:"pointer",fontWeight:700}}>Ja</button>
                  <button onClick={onDeleteAnnuleer} style={{fontSize:10,padding:"2px 8px",background:"transparent",border:`1px solid ${T.borderDark}`,color:T.textMuted,borderRadius:4,cursor:"pointer"}}>Nee</button>
                </div>
              ) : (
                <button onClick={()=>onDeleteVraag(item.id)}
                  style={{fontSize:11,padding:"1px 6px",background:"transparent",border:`1px solid #EF444433`,color:"#EF4444",borderRadius:4,cursor:"pointer",marginLeft:4}}>✕</button>
              )
            )}
          </div>
          {onInklap && <span style={{flexShrink:0,fontSize:12,color:tc.color,marginLeft:4}}>▲</span>}
        </div>

        {canEdit && slot === "anders" && (
          <div style={{fontSize:12,fontWeight:600,color:"#92400E",background:"#FEF3C7",border:"1px solid #FCD34D",borderRadius:4,padding:"6px 10px",marginBottom:8}}>
            🔒 Een collega is dit blok aan het bewerken.
          </div>
        )}
        {canEdit && slot === "mijnVerlopen" && (
          <button data-geen-slot onClick={()=>onSlotPak&&onSlotPak(item.id)}
            style={{display:"block",width:"100%",textAlign:"left",fontSize:12,fontWeight:600,color:"#1E40AF",background:"#DBEAFE",border:"1px solid #93C5FD",borderRadius:4,padding:"6px 10px",marginBottom:8,cursor:"pointer"}}>
            ⏸ Je was een minuut niet actief. Klik hier om verder te bewerken.
          </button>
        )}
        {canEdit&&<div style={readOnly?{pointerEvents:"none",opacity:0.75}:undefined}>
          {item.type==="muziek"&&<>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              <EF label="Artiest" value={item.extra.artiest} onChange={v=>upd("artiest",v)} placeholder="Artiestnaam" disabled={readOnly}/>
              <EF label="Nummer" value={item.extra.nummer} onChange={v=>upd("nummer",v)} placeholder="Titel" disabled={readOnly}/>
              {"feitje" in item.extra&&<div style={{gridColumn:"span 2"}}><EF label="Feitje / nieuwtje" value={item.extra.feitje} onChange={v=>{upd("feitje",v); const sec=Math.max(5,Math.ceil(v.trim().split(/\s+/).filter(Boolean).length/130*60)); onDuurChange(item.id,sec);}} multiline placeholder="Showhost vertelt…" disabled={readOnly}/></div>}
            </div>
            <DuurInvoer item={item} onChange={onDuurChange} onZoek={()=>onZoek(item.id)}/>
          </>}
          {item.type==="tekst"&&<>
            <EF label="Presentatietekst" value={item.extra.tekst} onChange={v=>{
              upd("tekst",v);
              const sec = Math.max(10, Math.ceil(v.trim().split(/\s+/).filter(Boolean).length / 130 * 60));
              onDuurChange(item.id, sec);
            }} multiline placeholder="Voer tekst in…" disabled={readOnly}/>
            <DuurInvoer item={item} onChange={onDuurChange} showZoek={false}/>
          </>}
          {item.type==="jingle"&&<div style={{fontSize:12,color:"#2D3444",fontStyle:"italic",fontWeight:500,padding:"4px 0"}}>{item.extra.label}</div>}
          {item.type==="nieuws"&&<>
            <EF label="Intro" value={item.extra.intro} onChange={v=>{
              upd("intro",v);
              const sec = Math.max(30, Math.ceil(((v||"")+" "+(item.extra.berichten||"")).trim().split(/\s+/).filter(Boolean).length / 130 * 60));
              onDuurChange(item.id, sec);
            }} placeholder="Spreektekst intro…" disabled={readOnly}/>
            <EF label="Berichten" value={item.extra.berichten} onChange={v=>{
              upd("berichten",v);
              const sec = Math.max(30, Math.ceil(((item.extra.intro||"")+" "+(v||"")).trim().split(/\s+/).filter(Boolean).length / 130 * 60));
              onDuurChange(item.id, sec);
            }} multiline placeholder="Voer nieuwsberichten in…" disabled={readOnly}/>
            <DuurInvoer item={item} onChange={onDuurChange} showZoek={false}/>
          </>}
          {item.type==="interview"&&<InterviewBlok item={item} upd={upd} onDuurChange={onDuurChange} readOnly={readOnly}/>}
          {item.type==="special"&&item.what.includes("LP")&&<>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              <EF label="LP / Album" value={item.extra.lp_naam} onChange={v=>upd("lp_naam",v)} placeholder="Albumtitel" disabled={readOnly}/>
              <EF label="Artiest" value={item.extra.artiest} onChange={v=>upd("artiest",v)} placeholder="Artiest" disabled={readOnly}/>
            </div>
            <EF label="Tekst over LP" value={item.extra.tekst} onChange={v=>upd("tekst",v)} multiline placeholder="Uitgebreide beschrijving…" disabled={readOnly}/>
            <DuurInvoer item={item} onChange={onDuurChange} showZoek={false}/>
          </>}
          {item.type==="special"&&item.what.includes("Plaat")&&<>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              <EF label="Artiest" value={item.extra.artiest} onChange={v=>upd("artiest",v)} placeholder="Artiest" disabled={readOnly}/>
              <EF label="Nummer" value={item.extra.nummer} onChange={v=>upd("nummer",v)} placeholder="Plaattitel" disabled={readOnly}/>
            </div>
            <EF label="Verhaal achter de plaat" value={item.extra.verhaal} onChange={v=>upd("verhaal",v)} multiline placeholder="Het verhaal…" disabled={readOnly}/>
            <DuurInvoer item={item} onChange={onDuurChange} showZoek={false}/>
          </>}
          {item.type==="special"&&item.what==="Reportage"&&<>
            <EF label="Omschrijving" value={item.extra.omschrijving} onChange={v=>upd("omschrijving",v)} multiline placeholder="Waar gaat de reportage over?" disabled={readOnly}/>
            <EF label="Link / bestand" value={item.extra.link} onChange={v=>upd("link",v)} placeholder="URL of bestandsnaam" disabled={readOnly}/>
            <DuurInvoer item={item} onChange={onDuurChange} showZoek={false}/>
          </>}
          {item.type==="special"&&!["LP","Plaat","Reportage"].some(w=>item.what.includes(w))&&<>
            <EF label="Tekst / notitie" value={item.extra.tekst} onChange={v=>upd("tekst",v)} multiline placeholder="Notitie…" disabled={readOnly}/>
            <DuurInvoer item={item} onChange={onDuurChange} showZoek={false}/>
          </>}
        </div>}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  ToevoegenKnop
// ════════════════════════════════════════════════════════════
function ToevoegenKnop({ uur, onAdd }) {
  const [open, setOpen] = useState(false);
  const types = [
    { key:"muziek",    label:"♪ Muziek",    color:typeConfig.muziek.color },
    { key:"tekst",     label:"✎ Tekst",     color:typeConfig.tekst.color },
    { key:"nieuws",    label:"📰 Nieuws",   color:typeConfig.nieuws.color },
    { key:"interview", label:"🎙 Interview", color:typeConfig.interview.color },
    { key:"jingle",    label:"▶ Jingle",    color:typeConfig.jingle.color },
    { key:"special",   label:"★ Special",   color:typeConfig.special.color },
  ];
  return (
    <div style={{marginTop:8,marginBottom:8}}>
      {!open ? (
        <button onClick={()=>setOpen(true)} style={{width:"100%",padding:"8px",background:"transparent",border:`1px dashed ${T.borderDark}`,color:T.textMuted,borderRadius:6,cursor:"pointer",fontSize:11,fontWeight:500}}>
          + Item toevoegen aan uur {uur}
        </button>
      ) : (
        <div style={{background:T.bgCard,border:`1px solid ${T.border}`,borderRadius:8,padding:"12px 14px",boxShadow:"0 2px 8px rgba(0,0,0,0.08)"}}>
          <div style={{fontSize:11,color:T.textMuted,marginBottom:10,fontWeight:600}}>Kies type item om toe te voegen aan het einde van uur {uur}:</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>
            {types.map(t=>(
              <button key={t.key} onClick={()=>{ onAdd(uur, t.key, "einde"); setOpen(false); }} style={{
                padding:"5px 14px",borderRadius:20,border:`1px solid ${t.color}44`,background:`${t.color}12`,color:t.color,cursor:"pointer",fontSize:11,fontWeight:600
              }}>{t.label}</button>
            ))}
          </div>
          <button onClick={()=>setOpen(false)} style={{fontSize:11,color:T.textLight,background:"transparent",border:"none",cursor:"pointer"}}>Annuleer</button>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  TimelinePanel
// ════════════════════════════════════════════════════════════
function TimelinePanel({ items, uur, onReorder, onDeleteVraag, onDeleteBevestig, onDeleteAnnuleer, verwijderBevestigId, onAdd, onScrollTo, activeId, vergrendeld }) {
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  const uurItems = items.filter(i => i.uur === uur);

  function moveItem(fromIdx, toIdx) {
    if (fromIdx === toIdx) return;
    const uurIds = uurItems.map(i => i.id);
    const moved = [...uurIds];
    const [removed] = moved.splice(fromIdx, 1);
    moved.splice(toIdx, 0, removed);
    const reordered = [
      ...items.filter(i => i.uur < uur),
      ...moved.map(id => items.find(i => i.id === id)),
      ...items.filter(i => i.uur > uur),
    ];
    onReorder(reordered);
  }

  const types = [
    { key:"muziek",    label:"♪ Muziek" },
    { key:"tekst",     label:"✎ Tekst" },
    { key:"nieuws",    label:"📰 Nieuws" },
    { key:"interview", label:"🎙 Interview" },
    { key:"jingle",    label:"▶ Jingle" },
    { key:"special",   label:"★ Special" },
  ];

  return (
    <div style={{width:430,flexShrink:0,background:"#F8F9FA",borderLeft:`1px solid ${T.border}`,display:"flex",flexDirection:"column",overflow:"hidden"}}>
      <div style={{padding:"10px 8px 6px",borderBottom:`1px solid ${T.border}`,fontSize:11,letterSpacing:2,color:T.textMuted,fontWeight:600,textTransform:"uppercase"}}>
        UUR {uur} — BLOKKEN
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"8px 10px"}}>
        {uurItems.map((item, idx) => {
          const tc = typeConfig[item.type] || typeConfig.tekst;
          const isActive = activeId != null && String(item.id) === String(activeId); // blok waar je in werkt
          const isSlot = !isActive && !!(vergrendeld && vergrendeld.has(String(item.id))); // een collega werkt erin
          return (
            <div key={item.id} draggable
              onClick={()=>onScrollTo&&onScrollTo(item.id)}
              onDragStart={()=>setDragIdx(idx)}
              onDragOver={e=>{e.preventDefault();setDragOver(idx);}}
              onDragEnd={()=>{
                if(dragIdx!==null&&dragOver!==null&&dragIdx!==dragOver) moveItem(dragIdx,dragOver);
                setDragIdx(null);setDragOver(null);
              }}
              title="Klik om naar dit blok te scrollen"
              style={{marginBottom:5,borderRadius:6,padding:"9px 14px",
                background:isActive?tc.color:isSlot?`${tc.color}66`:`${tc.color}22`,border:`1px solid ${isSlot?tc.color:`${tc.color}55`}`,
                cursor:"pointer",opacity:dragIdx===idx?0.4:1,
                outline:dragOver===idx&&dragIdx!==idx?`2px dashed ${tc.color}`:"none",transition:"opacity 0.15s"}}>
              <div style={{display:"flex",alignItems:"center",gap:4}}>
                <span style={{fontSize:12,flex:1,fontWeight:600,color:isActive?"#fff":tc.color,
                    overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                  {isSlot?"🔒 ":""}{tc.icon} {item.what}
                </span>
                <div style={{display:"flex",gap:1,flexShrink:0}} onClick={e=>e.stopPropagation()}>
                  <button onClick={()=>moveItem(idx,Math.max(0,idx-1))} style={{background:"transparent",border:"none",cursor:"pointer",fontSize:12,padding:"0 3px",color:isActive?"#fff":T.textMuted,lineHeight:1}}>▲</button>
                  <button onClick={()=>moveItem(idx,Math.min(uurItems.length-1,idx+1))} style={{background:"transparent",border:"none",cursor:"pointer",fontSize:12,padding:"0 3px",color:isActive?"#fff":T.textMuted,lineHeight:1}}>▼</button>
                  {verwijderBevestigId === item.id ? (
                    <>
                      <button onClick={()=>onDeleteBevestig(item.id)} style={{background:"#EF4444",border:"none",cursor:"pointer",fontSize:10,padding:"1px 5px",color:"#fff",borderRadius:3,lineHeight:1,fontWeight:700}}>Ja</button>
                      <button onClick={onDeleteAnnuleer} style={{background:"transparent",border:`1px solid ${T.borderDark}`,cursor:"pointer",fontSize:10,padding:"1px 4px",color:isActive?"#fff":T.textMuted,borderRadius:3,lineHeight:1}}>Nee</button>
                    </>
                  ) : (
                    <button onClick={()=>onDeleteVraag(item.id)} style={{background:"transparent",border:"none",cursor:"pointer",fontSize:12,padding:"0 3px",color:isActive?"#ffaaaa":"#EF4444",lineHeight:1}}>✕</button>
                  )}
                </div>
              </div>
              {item.type==="muziek" && (item.extra?.artiest || item.extra?.nummer) && (
                <div style={{fontSize:11,color:isActive?"rgba(255,255,255,0.9)":tc.color,marginTop:2,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                  {[item.extra.artiest,item.extra.nummer].filter(Boolean).join(" — ")}
                </div>
              )}
              <div style={{fontSize:11,color:isActive?"rgba(255,255,255,0.8)":T.textLight,marginTop:2}}>
                {item.timeBerekend||item.time} · {item.duurWerkelijkSec<60?item.duurWerkelijkSec+"s":toMMSS(item.duurWerkelijkSec)}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{padding:"6px",borderTop:`1px solid ${T.border}`}}>
        {!showAdd ? (
          <button onClick={()=>setShowAdd(true)} style={{width:"100%",padding:"6px",background:"transparent",border:`1px dashed ${T.borderDark}`,color:T.textMuted,borderRadius:4,cursor:"pointer",fontSize:12,fontWeight:500}}>
            + Toevoegen
          </button>
        ) : (
          <div>
            <div style={{fontSize:11,color:T.textMuted,marginBottom:6,fontWeight:600}}>Type:</div>
            <div style={{display:"flex",flexDirection:"column",gap:3}}>
              {types.map(t=>(
                <button key={t.key} onClick={()=>{ onAdd(uur, t.key); setShowAdd(false); }} style={{
                  padding:"6px 10px",borderRadius:4,border:`1px solid ${typeConfig[t.key].color}44`,
                  background:`${typeConfig[t.key].color}12`,color:typeConfig[t.key].color,cursor:"pointer",fontSize:12,fontWeight:600,textAlign:"left"
                }}>{t.label}</button>
              ))}
            </div>
            <button onClick={()=>setShowAdd(false)} style={{marginTop:4,fontSize:11,color:T.textLight,background:"transparent",border:"none",cursor:"pointer"}}>Annuleer</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
//  HOOFDAPP
// ════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════
//  HOOFDAPP
// ════════════════════════════════════════════════════════════
export default function App() {
  const [uitzendingen, setUitzendingen] = useState([]);
  const [actieveUitzending, setActieveUitzending] = useState(null);
  const [showUitzendingModal, setShowUitzendingModal] = useState(true);
  const [rundown, setRundown] = useState([]);
  const [role, setRole] = useState("Eindredactie");
  const [geschOpen, setGeschOpen] = useState(false);
  const laatsteGeschRef = useRef(0);
  const [tab, setTab] = useState("uur_1");
  const [now, setNow] = useState(new Date());
  const [sloten, setSloten] = useState({});
  const slotenRef = useRef({});
  const mijnSlotRef = useRef(null);
  const [mijnVerlopenId, setMijnVerlopenId] = useState(null);
  const [bewerkId, setBewerkId] = useState(null); // blok waar dit scherm in werkt (alleen lokaal)
  const serverOffsetRef = useRef(0);
  const [simTime, setSimTime] = useState("12:00");
  const [useSim, setUseSim] = useState(true);
  const [zoekOpen, setZoekOpen] = useState(false);
  const [zoekId, setZoekId] = useState(null);
  const [syncStatus, setSyncStatus] = useState("laden");
  const [highlightId, setHighlightId] = useState(null);
  const [bevestigUurVerwijder, setBevestigUurVerwijder] = useState(false);
  const [verwijderBevestigId, setVerwijderBevestigId] = useState(null);
  const [herstelbaarItem, setHerstelbaarItem] = useState(null);
  const [uitzendingLoadFout, setUitzendingLoadFout] = useState(false);
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  // Alleen eigen scherm: welke blokken deze gebruiker zelf open of dicht heeft gezet. Wordt nooit opgeslagen of gedeeld.
  const [handmatigOpen, setHandmatigOpen] = useState({});
  const herstelTimer = useRef(null);
  const itemRefs = useRef({});

  // Firebase sync refs
  const lastSyncedRef = useRef(null);      // canonical JSON van huidige Firebase-staat
  const listenerRef = useRef(null);         // Firebase unsubscribe functie
  const recentlyEdited = useRef(new Map()); // id → timestamp (beschermt lokale edits 8s)
  const currentRundownRef = useRef([]);     // altijd actuele rundown voor onValue callback

  const startTijd = cleanTime(actieveUitzending?.startTijd || "12:00");
  const eindTijd = cleanTime(actieveUitzending?.eindTijd || "14:00");
  const aantalUren = actieveUitzending?.aantalUren || 2;
  // Lengte van één blok in de tijdlijn: een podcast duurt 15 minuten, een uitzending werkt per uur.
  const isPodcastUitz = actieveUitzending?.format === "podcast";
  const blokLengte = isPodcastUitz ? 900 : 3600;
  const isUurTab = tab.startsWith("uur_");
  const tabUur = isUurTab ? parseInt(tab.split("_")[1]) : 0;

  // Houd currentRundownRef in sync met state
  useEffect(() => { currentRundownRef.current = rundown; }, [rundown]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  // ─── Blokslot ───────────────────────────────────────────────
  // Servertijd gebruiken, zodat een verkeerd ingestelde laptopklok het slot niet verstoort
  useEffect(() => {
    const unsub = onValue(dbRef(db, ".info/serverTimeOffset"), snap => { serverOffsetRef.current = snap.val() || 0; });
    return () => unsub();
  }, []);
  const serverNu = () => Date.now() + serverOffsetRef.current;

  useEffect(() => {
    setSloten({}); slotenRef.current = {}; mijnSlotRef.current = null; setMijnVerlopenId(null); setBewerkId(null);
    if (!actieveUitzending) return;
    const uid = actieveUitzending.id;
    const unsub = onValue(dbRef(db, `bezig/${uid}`),
      snap => { const v = snap.val() || {}; slotenRef.current = v; setSloten(v); },
      () => {});
    const losBijSluiten = () => { const m = mijnSlotRef.current; if (m) remove(dbRef(db, `bezig/${uid}/${m}`)); };
    window.addEventListener("beforeunload", losBijSluiten);
    return () => { losBijSluiten(); window.removeEventListener("beforeunload", losBijSluiten); unsub(); };
  }, [actieveUitzending?.id]);

  function slotVanAnder(itemId) {
    const s = slotenRef.current[String(itemId)];
    return !!(s && s.sessie !== SESSIE_ID && serverNu() - (s.tijd || 0) < SLOT_MS);
  }

  function slotPak(itemId) {
    if (!actieveUitzending || slotVanAnder(itemId)) return;
    const uid = actieveUitzending.id;
    const vorige = mijnSlotRef.current;
    if (vorige && String(vorige) !== String(itemId)) remove(dbRef(db, `bezig/${uid}/${vorige}`)).catch(()=>{});
    mijnSlotRef.current = String(itemId);
    setMijnVerlopenId(null);
    setBewerkId(String(itemId));
    const eigen = slotenRef.current[String(itemId)];
    if (eigen && eigen.sessie === SESSIE_ID && serverNu() - (eigen.tijd || 0) < SLOT_VERNIEUW_MS) return;
    set(dbRef(db, `bezig/${uid}/${itemId}`), { sessie: SESSIE_ID, tijd: { ".sv": "timestamp" } }).catch(()=>{});
  }

  function slotBezig(itemId) {
    if (!actieveUitzending) return;
    if (String(mijnSlotRef.current) !== String(itemId)) { slotPak(itemId); return; }
    const eigen = slotenRef.current[String(itemId)];
    if (!eigen || eigen.sessie !== SESSIE_ID || serverNu() - (eigen.tijd || 0) > SLOT_VERNIEUW_MS)
      set(dbRef(db, `bezig/${actieveUitzending.id}/${itemId}`), { sessie: SESSIE_ID, tijd: { ".sv": "timestamp" } }).catch(()=>{});
  }

  function slotLos(itemId) {
    if (!actieveUitzending || String(mijnSlotRef.current) !== String(itemId)) return;
    mijnSlotRef.current = null;
    setBewerkId(null);
    const eigen = slotenRef.current[String(itemId)];
    if (eigen && eigen.sessie === SESSIE_ID) remove(dbRef(db, `bezig/${actieveUitzending.id}/${itemId}`)).catch(()=>{});
  }

  // Eigen slot laten vervallen na een minuut zonder typen
  useEffect(() => {
    const m = mijnSlotRef.current;
    if (!m || !actieveUitzending) return;
    const eigen = slotenRef.current[m];
    if (eigen && eigen.sessie === SESSIE_ID && typeof eigen.tijd === "number" && serverNu() - eigen.tijd > SLOT_MS) {
      mijnSlotRef.current = null;
      setMijnVerlopenId(m);
      setBewerkId(null);
      remove(dbRef(db, `bezig/${actieveUitzending.id}/${m}`)).catch(()=>{});
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }
  }, [now]);

  function slotStatus(itemId) {
    const id = String(itemId);
    if (slotVanAnder(id)) return "anders";
    if (String(mijnVerlopenId) === id) return "mijnVerlopen";
    return "vrij";
  }

  // ─── Uitzendingen laden ───────────────────────────────────
  function laadUitzendingen() {
    setUitzendingLoadFout(false);
    get(dbRef(db, "uitzendingen")).then(snap => {
      if (snap.exists()) {
        const data = snap.val();
        const list = Object.values(data).sort((a, b) => a.aangemaakt > b.aangemaakt ? 1 : -1);
        setUitzendingen(list);
      }
      setSyncStatus("ok");
    }).catch(() => { setSyncStatus("fout"); setUitzendingLoadFout(true); });
  }

  useEffect(() => { laadUitzendingen(); }, []);

  // Auto-select via URL-parameter
  useEffect(() => {
    if (!uitzendingen.length) return;
    const urlId = new URLSearchParams(window.location.search).get('id');
    if (urlId && !actieveUitzending) {
      const gevonden = uitzendingen.find(u => String(u.id) === String(urlId));
      if (gevonden) handleSelectUitzending(gevonden);
    }
  }, [uitzendingen]);

  // ─── Rundown laden + real-time luisteren ─────────────────
  useEffect(() => {
    if (!actieveUitzending) return;

    // Cleanup vorige listener
    if (listenerRef.current) { listenerRef.current(); listenerRef.current = null; }
    lastSyncedRef.current = null;
    recentlyEdited.current.clear();

    // Bouw basis-rundown
    const isPodcast = actieveUitzending.format === "podcast";
    const n = actieveUitzending.aantalUren || 2;
    let base = isPodcast ? buildPodcast() : buildBase(startTijd);
    if (!isPodcast) for (let u = 3; u <= n; u++) base = [...base, ...buildUurBase(u, startTijd)];
    const baseBerekend = herbereken(base, startTijd);
    setRundown(baseBerekend);
    setSyncStatus("laden");

    // Subscribe — eerste aanroep = initieel laden, daarna = real-time updates
    const runRef = dbRef(db, `rundowns/${actieveUitzending.id}`);
    let isFirst = true;

    const unsub = onValue(runRef, (snap) => {
      const fbData = snap.exists() ? snap.val() : null;
      const wasFirst = isFirst;
      // Bij een "Leeg"-draaiboek is de template nooit de basis, ook niet bij het eerste laden
      const baseVoorMerge = isFirst ? (fbData && fbData._leeg ? [] : baseBerekend) : currentRundownRef.current;
      isFirst = false;

      if (!fbData) {
        if (wasFirst) {
          // Echt nieuwe/lege uitzending — stel syncRef in zodat debounce straks mag opslaan
          lastSyncedRef.current = toSyncKey(baseBerekend);
          setSyncStatus("live");
        }
        // Bij tijdelijke Firebase-glitch (wasFirst=false) negeren we de lege terugkeer
        return;
      }

      // Lege rundown: gebruiker koos "Leeg beginnen". Alleen leeg tonen zolang er nog geen eigen blokken zijn;
      // anders gewoon samenvoegen (de _leeg-vlag blijft in Firebase staan, maar zegt dan niets meer).
      const heeftBlokken = fbData.items && Object.values(fbData.items).some(v => v && !v._deleted);
      if (fbData._leeg && !heeftBlokken) {
        lastSyncedRef.current = toSyncKey([]);
        setRundown([]);
        setSyncStatus("live");
        return;
      }

      const merged = applyFirebaseData(baseVoorMerge, fbData, startTijd, recentlyEdited.current);
      const mergedKey = toSyncKey(merged);

      if (mergedKey === lastSyncedRef.current) { setSyncStatus("live"); return; }

      lastSyncedRef.current = mergedKey;
      setRundown(merged);
      setSyncStatus("live");
    }, () => setSyncStatus("fout"));

    listenerRef.current = unsub;
    return () => { unsub(); listenerRef.current = null; };
  }, [actieveUitzending]);

  // ─── Debounce → Firebase per-item schrijven ───────────────
  const debouncedRundown = useDebounce(rundown, 500);

  useEffect(() => {
    if (!actieveUitzending) return;
    if (lastSyncedRef.current === null) return; // nog niet geladen
    // Verouderde waarde: het scherm is intussen al bijgewerkt (bijv. data uit Firebase kwam net binnen).
    // Nooit een oude stand (zoals de lege template bij openen) over de database heen schrijven.
    if (debouncedRundown !== currentRundownRef.current) return;

    const currentKey = toSyncKey(debouncedRundown);
    if (currentKey === lastSyncedRef.current) return; // niets veranderd

    // Bereken welke items veranderd zijn t.o.v. Firebase
    let prevItems = [], prevOrder = [];
    try {
      const prev = JSON.parse(lastSyncedRef.current);
      prevItems = prev.items || [];
      prevOrder = prev.order || [];
    } catch(e) {}

    const prevById = Object.fromEntries(prevItems.map(i => {
      const { id, ...rest } = i;
      return [String(id), rest];
    }));

    const paths = {};
    const base = `rundowns/${actieveUitzending.id}`;

    // Gewijzigde en nieuwe items
    debouncedRundown.forEach(item => {
      const fbFmt = itemToFb(item);
      const prevFmt = prevById[String(item.id)];
      if (!prevFmt || JSON.stringify(fbFmt) !== JSON.stringify(prevFmt)) {
        paths[`${base}/items/${item.id}`] = fbFmt;
      }
    });

    // Verwijderde items — tombstone i.p.v. null, anders verschijnen basisblokken weer terug bij andere gebruikers
    const currentIds = new Set(debouncedRundown.map(i => String(i.id)));
    prevItems.forEach(pi => {
      if (!currentIds.has(String(pi.id))) paths[`${base}/items/${pi.id}`] = { _deleted: true };
    });

    // Volgorde als die veranderd is
    const currentOrder = debouncedRundown.map(i => String(i.id));
    if (JSON.stringify(currentOrder) !== JSON.stringify(prevOrder)) {
      paths[`${base}/order`] = debouncedRundown.map(i => i.id);
    }

    if (Object.keys(paths).length === 0) {
      lastSyncedRef.current = currentKey;
      return;
    }

    setSyncStatus("opslaan");
    lastSyncedRef.current = currentKey; // direct gezet — voorkomt race met onValue-echo van je eigen save

    if (Date.now() - laatsteGeschRef.current > GESCH_INTERVAL_MS / 2) {
      laatsteGeschRef.current = Date.now();
      maakSnapshot(debouncedRundown, "auto");
    }

    update(dbRef(db), paths)
      .then(() => setSyncStatus("live"))
      .catch(() => setSyncStatus("fout")); // lastSyncedRef blijft staan → volgende wijziging probeert opnieuw

  }, [debouncedRundown]);

  // ─── CRUD uitzendingen ────────────────────────────────────
  async function handleCreate(data) {
    const id = "uitz_" + Date.now();
    const { rundownType, ...rest } = data;
    const isPodcast = rundownType === "podcast";
    const nieuw = {
      id, ...rest,
      aantalUren: 1,
      aangemaakt: new Date().toISOString(),
      ...(isPodcast ? { format: "podcast", startTijd: "00:00", eindTijd: "00:15" } : { aantalUren: 2 }),
    };
    await set(dbRef(db, `uitzendingen/${id}`), nieuw);
    if (rundownType === "leeg") {
      await set(dbRef(db, `rundowns/${id}`), { _leeg: true, order: [], items: {} });
    } else if (isPodcast) {
      const podcastBase = buildPodcast();
      const fbItems = {};
      podcastBase.forEach(item => { fbItems[String(item.id)] = itemToFb(item); });
      const order = podcastBase.map(i => String(i.id));
      await set(dbRef(db, `rundowns/${id}`), { items: fbItems, order });
    }
    setUitzendingen(prev => [...prev, nieuw]);
    handleSelectUitzending(nieuw);
  }

  function handleSelectUitzending(u) {
    // Zelfde draaiboek opnieuw gekozen: alleen het venster sluiten. Anders stopt het live opslaan ongemerkt.
    if (actieveUitzending && String(actieveUitzending.id) === String(u.id)) { setShowUitzendingModal(false); return; }
    if (listenerRef.current) { listenerRef.current(); listenerRef.current = null; }
    lastSyncedRef.current = null;
    recentlyEdited.current.clear();
    setActieveUitzending(u);
    setSimTime(cleanTime(u.startTijd || "12:00"));
    setShowUitzendingModal(false);
    setTab("uur_1");
    setHandmatigOpen({});
    window.history.pushState({}, '', `?id=${u.id}`);
  }

  async function handleDeleteUitzending(id) {
    setUitzendingen(prev => prev.filter(u => u.id !== id));
    if (actieveUitzending?.id === id) {
      if (listenerRef.current) { listenerRef.current(); listenerRef.current = null; }
      setActieveUitzending(null);
      setRundown([]);
      setShowUitzendingModal(true);
      window.history.pushState({}, '', window.location.pathname);
    }
    await remove(dbRef(db, `uitzendingen/${id}`));
    await remove(dbRef(db, `rundowns/${id}`));
    await remove(dbRef(db, `redactie/${id}`));
  }

  function leegMaakRundownData(fbData) {
    const tekstVelden = ['tekst','intro','berichten','vragen','artiest','nummer','feitje','wie','functie','tel','onderwerp','achtergrond','bronnen','verhaal','omschrijving','lp_naam','link'];
    const result = {};
    Object.entries(fbData).forEach(([key, item]) => {
      if (!item || item._deleted) { result[key] = item; return; }
      const leegExtra = { ...(item.extra || {}) };
      tekstVelden.forEach(v => { if (v in leegExtra) leegExtra[v] = ''; });
      result[key] = { ...item, extra: leegExtra };
    });
    return result;
  }

  async function handleCopyUitzending(bronId, { datum, naam, startTijd: nieuweStart, eindTijd: nieuwEind, leegKopie }) {
    const bron = uitzendingen.find(u => u.id === bronId);
    if (!bron) return;
    const nieuwId = "uitz_" + Date.now();
    const kopiee = {
      id: nieuwId, datum,
      naam: naam || `Kopie van ${formatUitzendingNaam(bron)}`,
      startTijd: nieuweStart || bron.startTijd || "12:00",
      eindTijd: nieuwEind || bron.eindTijd || "14:00",
      aantalUren: bron.aantalUren || 2,
      aangemaakt: new Date().toISOString(),
    };
    await set(dbRef(db, `uitzendingen/${nieuwId}`), kopiee);
    const bronSnap = await get(dbRef(db, `rundowns/${bronId}`));
    if (bronSnap.exists()) {
      const rundownData = leegKopie ? leegMaakRundownData(bronSnap.val()) : bronSnap.val();
      await set(dbRef(db, `rundowns/${nieuwId}`), rundownData);
    }
    const redSnap = await get(dbRef(db, `redactie/${bronId}`));
    if (redSnap.exists()) await set(dbRef(db, `redactie/${nieuwId}`), redSnap.val());
    setUitzendingen(prev => [...prev, kopiee]);
    handleSelectUitzending(kopiee);
  }

  function handleRenameUitzending(id, nieuweNaam) {
    setUitzendingen(prev => prev.map(u => u.id === id ? { ...u, naam: nieuweNaam } : u));
    if (actieveUitzending?.id === id) setActieveUitzending(prev => ({ ...prev, naam: nieuweNaam }));
    update(dbRef(db, `uitzendingen/${id}`), { naam: nieuweNaam });
  }

  // Archiveren of terugzetten. Schrijft alleen het veld gearchiveerd bij deze uitzending, de rundown blijft ongemoeid.
  // Lukt het opslaan niet, dan gaat het scherm terug naar de vorige stand.
  function handleArchiveerUitzending(id, waarde) {
    const oud = (uitzendingen.find(u => u.id === id) || {}).gearchiveerd;
    setUitzendingen(prev => prev.map(u => u.id === id ? { ...u, gearchiveerd: waarde } : u));
    update(dbRef(db, `uitzendingen/${id}`), { gearchiveerd: waarde }).catch(() => {
      setUitzendingen(prev => prev.map(u => u.id === id ? { ...u, gearchiveerd: oud } : u));
      window.alert("Archiveren is niet gelukt. Er is niets veranderd. Probeer het later opnieuw.");
    });
  }

  // ─── Geschiedenis: volledige kopie bewaren en terugzetten ──
  async function maakSnapshot(rd, reden) {
    if (!actieveUitzending || !rd || rd.length === 0) return;
    const uid = actieveUitzending.id;
    const ts = Date.now();
    const items = {};
    rd.forEach(i => { items[String(i.id)] = itemToFb(i); });
    const tekens = rd.reduce((n, i) => n + Object.entries(i.extra || {}).reduce((m, [k, v]) => m + (typeof v === "string" && k !== "_naam" ? v.length : 0), 0), 0);
    try {
      const vooraf = await get(dbRef(db, `geschiedenisIndex/${uid}`));
      const bestaand = vooraf.exists() ? Object.keys(vooraf.val()).sort() : [];
      const nieuwste = Number(bestaand[bestaand.length - 1] || 0);
      if (reden === "auto" && ts - nieuwste < GESCH_INTERVAL_MS) return; // een ander scherm bewaarde net al een kopie
      await update(dbRef(db), {
        [`geschiedenis/${uid}/${ts}`]: { items, order: rd.map(i => i.id) },
        [`geschiedenisIndex/${uid}/${ts}`]: { tijd: ts, rol: role, blokken: rd.length, tekens, reden },
      });
      const keys = [...bestaand, String(ts)];
      if (keys.length > GESCH_MAX) {
        const weg = {};
        keys.slice(0, keys.length - GESCH_MAX).forEach(k => {
          weg[`geschiedenis/${uid}/${k}`] = null;
          weg[`geschiedenisIndex/${uid}/${k}`] = null;
        });
        await update(dbRef(db), weg);
      }
    } catch (e) { /* geschiedenis is een vangnet; mislukken mag het werk niet storen */ }
  }

  async function herstelSnapshot(key) {
    if (!actieveUitzending) return false;
    try {
      const snap = await get(dbRef(db, `geschiedenis/${actieveUitzending.id}/${key}`));
      if (!snap.exists()) { window.alert("Deze versie is niet meer beschikbaar."); return false; }
      await maakSnapshot(currentRundownRef.current, "voor terugzetten");
      const hersteld = applyFirebaseData([], snap.val(), startTijd, new Map());
      const nu = Date.now();
      hersteld.forEach(i => recentlyEdited.current.set(String(i.id), nu));
      setRundown(hersteld); // de gewone opslag schrijft de verschillen weg, inclusief verwijderde blokken
      return true;
    } catch (e) {
      window.alert("Terugzetten is niet gelukt. Er is niets veranderd.");
      return false;
    }
  }

  function handleVoegUurToe() {
    if (!actieveUitzending) return;
    const nieuweUur = aantalUren + 1;
    const extraItems = buildUurBase(nieuweUur, startTijd);
    setRundown(prev => herbereken([...prev, ...extraItems], startTijd));
    const updated = { ...actieveUitzending, aantalUren: nieuweUur };
    setActieveUitzending(updated);
    setUitzendingen(prev => prev.map(u => u.id === updated.id ? updated : u));
    update(dbRef(db, `uitzendingen/${actieveUitzending.id}`), { aantalUren: nieuweUur });
    setTab(`uur_${nieuweUur}`);
  }

  function handleVerwijderLaatsteUur() {
    if (!actieveUitzending || aantalUren <= 1) return;
    setBevestigUurVerwijder(true);
  }

  function handleVerwijderLaatsteUurBevestig() {
    const uurToRemove = aantalUren;
    setRundown(herbereken(rundown.filter(i => i.uur !== uurToRemove), startTijd));
    const nieuweAantal = aantalUren - 1;
    const updated = { ...actieveUitzending, aantalUren: nieuweAantal };
    setActieveUitzending(updated);
    setUitzendingen(prev => prev.map(u => u.id === updated.id ? updated : u));
    update(dbRef(db, `uitzendingen/${actieveUitzending.id}`), { aantalUren: nieuweAantal });
    if (tab === `uur_${uurToRemove}`) setTab(`uur_${nieuweAantal}`);
    setBevestigUurVerwijder(false);
  }

  // ─── Rundown mutaties ─────────────────────────────────────
  function handleUpdate(id, newExtra) {
    recentlyEdited.current.set(String(id), Date.now());
    setRundown(prev => prev.map(r => r.id === id ? { ...r, extra: newExtra } : r));
  }

  function handleRename(id, newWhat) {
    recentlyEdited.current.set(String(id), Date.now());
    setRundown(prev => prev.map(r => r.id === id ? { ...r, what: newWhat, extra: { ...r.extra, _naam: newWhat } } : r));
  }

  function handleDuurChange(id, sec) {
    recentlyEdited.current.set(String(id), Date.now());
    setRundown(prev => herbereken(prev.map(r => r.id === id ? { ...r, duurWerkelijkSec: sec } : r), startTijd));
  }

  function handleTrackSelect(track) {
    if (!zoekId) return;
    recentlyEdited.current.set(String(zoekId), Date.now());
    const betrouwbareDuur = (track.duurSec && track.duurSec >= 30) ? track.duurSec : null; // iTunes geeft soms onrealistisch korte duur terug
    setRundown(prev => herbereken(prev.map(r => r.id === zoekId ? {
      ...r, duurWerkelijkSec: betrouwbareDuur || r.duurWerkelijkSec, spotifyUri: track.uri,
      extra: { ...r.extra, artiest: track.artiest || r.extra.artiest, nummer: track.nummer || r.extra.nummer },
    } : r), startTijd));
  }

  function handleDeleteVraag(id) { setVerwijderBevestigId(id); }
  function handleDeleteAnnuleer() { setVerwijderBevestigId(null); }

  function handleDelete(id) {
    const idx = rundown.findIndex(r => r.id === id);
    const item = rundown[idx];
    if (!item) return;
    setVerwijderBevestigId(null);
    setRundown(prev => herbereken(prev.filter(r => r.id !== id), startTijd));
    if (herstelTimer.current) clearTimeout(herstelTimer.current);
    setHerstelbaarItem({ item, idx });
    herstelTimer.current = setTimeout(() => setHerstelbaarItem(null), 8000);
  }

  function handleHerstel() {
    if (!herstelbaarItem) return;
    if (herstelTimer.current) clearTimeout(herstelTimer.current);
    recentlyEdited.current.set(String(herstelbaarItem.item.id), Date.now());
    setRundown(prev => {
      const items = [...prev];
      items.splice(Math.min(herstelbaarItem.idx, items.length), 0, herstelbaarItem.item);
      return herbereken(items, startTijd);
    });
    setHerstelbaarItem(null);
  }

  function handleReorder(newItems) { setRundown(herbereken(newItems, startTijd)); }

  function scrollToItem(id) {
    setHandmatigOpen(p => ({ ...p, [id]: true }));
    setHighlightId(id);
    setTimeout(() => {
      const el = itemRefs.current[id];
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
    setTimeout(() => setHighlightId(null), 2000);
  }

  function handleAddItem(uur, type, positie = "einde") {
    const typeDefaults = {
      muziek:    { dur:180, extra:{artiest:"",nummer:"",feitje:""}, who:["Techniek","Muziekredactie"] },
      tekst:     { dur:60,  extra:{tekst:""},                       who:["Host"] },
      nieuws:    { dur:300, extra:{intro:"",berichten:""},           who:["Nieuwsredactie"] },
      interview: { dur:300, extra:{wie:"",type:"Studio",tel:"",functie:"",onderwerp:"",intro:"",vragen:"",achtergrond:"",bronnen:""}, who:["Host"] },
      jingle:    { dur:5,   extra:{label:"Jingle"},                  who:["Techniek"] },
      special:   { dur:120, extra:{tekst:""},                        who:["Host"] },
    };
    const def = typeDefaults[type] || typeDefaults.tekst;
    const newId = Date.now();
    recentlyEdited.current.set(String(newId), Date.now());
    const newItem = {
      id: newId, time: "00:00", type,
      what: type.charAt(0).toUpperCase() + type.slice(1),
      who: def.who, extra: def.extra, uur,
      duurGeplandSec: def.dur, duurWerkelijkSec: def.dur, spotifyUri: null,
    };
    setRundown(prev => {
      const items = [...prev];
      const uurItems = items.filter(i => i.uur === uur);
      const insertAfterIdx = positie === "einde"
        ? items.lastIndexOf(uurItems[uurItems.length - 1])
        : items.indexOf(uurItems[positie]);
      items.splice(insertAfterIdx + 1, 0, newItem);
      return herbereken(items, startTijd);
    });
  }

  // ─── Print ───────────────────────────────────────────────
  function printRundown() {
    const uitz = actieveUitzending;
    if (!uitz) return;
    function tekst(blok) {
      const e = blok.extra || {};
      const regels = [];
      if (blok.type==="muziek") { if(e.artiest||e.nummer) regels.push(`<div class="muziek-titel">${[e.artiest,e.nummer].filter(Boolean).join(' — ')}</div>`); if(e.feitje) regels.push(`<div class="veld"><span class="label">Feitje</span><p>${e.feitje}</p></div>`); }
      if (blok.type==="tekst") { if(e.tekst) regels.push(`<div class="veld"><p>${e.tekst.replace(/\n/g,'<br>')}</p></div>`); }
      if (blok.type==="nieuws") { if(e.intro) regels.push(`<div class="veld"><span class="label">Intro</span><p>${e.intro.replace(/\n/g,'<br>')}</p></div>`); if(e.berichten) regels.push(`<div class="veld"><span class="label">Berichten</span><p>${e.berichten.replace(/\n/g,'<br>')}</p></div>`); }
      if (blok.type==="interview") { const gr=[e.wie,e.functie].filter(Boolean).join(', '); if(gr) regels.push(`<div class="veld"><span class="label">Gast</span><p>${gr}${e.type?' ('+e.type+')':''}${e.tel?' · '+e.tel:''}</p></div>`); if(e.onderwerp) regels.push(`<div class="veld"><span class="label">Onderwerp</span><p>${e.onderwerp}</p></div>`); if(e.intro) regels.push(`<div class="veld"><span class="label">Introductietekst</span><p>${e.intro.replace(/\n/g,'<br>')}</p></div>`); if(e.vragen) regels.push(`<div class="veld"><span class="label">Interviewvragen</span><p>${e.vragen.replace(/\n/g,'<br>')}</p></div>`); }
      if (blok.type==="special") { if(e.tekst) regels.push(`<div class="veld"><p>${e.tekst.replace(/\n/g,'<br>')}</p></div>`); if(e.verhaal) regels.push(`<div class="veld"><span class="label">Verhaal</span><p>${e.verhaal.replace(/\n/g,'<br>')}</p></div>`); if(e.lp_naam||e.artiest) regels.push(`<div class="veld"><span class="label">LP</span><p>${[e.lp_naam,e.artiest].filter(Boolean).join(' — ')}</p></div>`); if(e.omschrijving) regels.push(`<div class="veld"><span class="label">Omschrijving</span><p>${e.omschrijving.replace(/\n/g,'<br>')}</p></div>`); if(e.link) regels.push(`<div class="veld"><span class="label">Link</span><p>${e.link}</p></div>`); }
      if (blok.type==="jingle") regels.push(`<div class="jingle-label">${e.label||blok.what}</div>`);
      return regels.join('');
    }
    const typeKleur={muziek:"#1565C0",jingle:"#C62828",tekst:"#CC00BB",nieuws:"#2E7D32",interview:"#E64A19",special:"#00796B"};
    const typeLabel={muziek:"MUZIEK",jingle:"JINGLE",tekst:"TEKST",nieuws:"NIEUWS",interview:"INTERVIEW",special:"SPECIAL"};
    const uren=[...new Set(rundown.map(i=>i.uur))].sort((a,b)=>a-b);
    const html=`<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8"><title>Draaiboek — ${formatUitzendingNaam(uitz)}</title><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Arial',sans-serif;font-size:11pt;color:#111;background:#fff}.header{padding:24px 32px 16px;border-bottom:3px solid #111;margin-bottom:24px}.header h1{font-size:22pt;font-weight:bold}.header .meta{font-size:10pt;color:#555;margin-top:6px;font-family:'Arial',sans-serif}.uur-header{font-family:'Arial',sans-serif;font-size:9pt;font-weight:bold;letter-spacing:3px;text-transform:uppercase;color:#888;padding:0 32px;margin:24px 0 8px}.blok{display:flex;gap:0;padding:10px 32px;border-bottom:1px solid #e8e8e8;page-break-inside:avoid}.blok-tijd{width:52px;flex-shrink:0;padding-top:2px}.blok-tijd .tijd{font-family:'Courier New',monospace;font-size:10pt;font-weight:bold;color:#111}.blok-tijd .duur{font-family:'Courier New',monospace;font-size:8pt;color:#888;margin-top:2px}.blok-balk{width:3px;flex-shrink:0;margin:0 12px;border-radius:2px}.blok-inhoud{flex:1}.blok-kop{display:flex;align-items:baseline;gap:10px;margin-bottom:6px}.type-badge{font-family:'Arial',sans-serif;font-size:7pt;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;padding:2px 6px;border-radius:3px}.blok-naam{font-family:'Arial',sans-serif;font-size:11pt;font-weight:bold;color:#111}.veld{margin-top:5px}.veld .label{font-family:'Arial',sans-serif;font-size:8pt;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#888;display:block;margin-bottom:2px}.veld p{font-size:11pt;line-height:1.65;color:#222;white-space:pre-wrap}.muziek-titel{font-family:'Arial',sans-serif;font-size:12pt;font-weight:bold;color:#1565C0;margin-bottom:4px}.jingle-label{font-family:'Arial',sans-serif;font-size:10pt;color:#888;font-style:italic}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><div class="header"><h1>${formatUitzendingNaam(uitz)}</h1><div class="meta">${formatDatum(uitz.datum)} · ${cleanTime(uitz.startTijd||'12:00')} – ${cleanTime(uitz.eindTijd||'14:00')} · ${aantalUren} uur</div></div>${uren.map(uur=>`<div class="uur-sectie"><div class="uur-header">Uur ${uur} — ${addSec(startTijd,(uur-1)*3600)} tot ${addSec(startTijd,(uur-1)*3600+blokLengte)}</div>${rundown.filter(i=>i.uur===uur).map(item=>{const kleur=typeKleur[item.type]||'#555';const inhoud=tekst(item);return`<div class="blok"><div class="blok-tijd"><div class="tijd">${item.timeBerekend||item.time}</div><div class="duur">${toMMSS(item.duurWerkelijkSec)}</div></div><div class="blok-balk" style="background:${kleur}"></div><div class="blok-inhoud"><div class="blok-kop"><span class="type-badge" style="background:${kleur}18;color:${kleur}">${typeLabel[item.type]||item.type.toUpperCase()}</span><span class="blok-naam">${item.extra._naam||item.what}</span></div>${inhoud}</div></div>`;}).join('')}</div>`).join('')}<script>window.onload=()=>window.print();</script></body></html>`;
    const w=window.open('','_blank'); w.document.write(html); w.document.close();
  }

  // ─── Tabs en layout helpers ───────────────────────────────
  const curStr = useSim ? simTime : `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
  const curSec = timeToSec(curStr);
  const startSec = timeToSec(startTijd);
  function uurStartSec(u) { return startSec + (u - 1) * 3600; }
  function uurLabel(u) { return `${addSec(startTijd,(u-1)*3600)} – ${addSec(startTijd,(u-1)*3600+blokLengte)}`; }
  function pct(u) { return Math.min(100, Math.max(0, ((curSec - uurStartSec(u)) / blokLengte) * 100)); }
  function getActiveId(u) {
    let active = null;
    rundown.filter(i => i.uur === u).forEach(item => { if (timeToSec(item.timeBerekend||item.time) <= curSec) active = item.id; });
    return active;
  }

  const uurTabs = Array.from({ length: aantalUren }, (_, i) => ({ id: `uur_${i+1}`, l: isPodcastUitz ? "PODCAST" : `UUR ${i+1}`, s: uurLabel(i+1) }));
  const allTabs = [...uurTabs, { id: "redactie", l: "REDACTIE", s: "" }];
  const currentItems = isUurTab ? rundown.filter(i => i.uur === tabUur) : [];
  const itemZichtbaar = it => !(whoVis[role] && !it.who.some(w => whoVis[role].includes(w)));
  const liveUur = isUurTab && curSec >= uurStartSec(tabUur) && curSec < uurStartSec(tabUur) + blokLengte;
  const liveId = liveUur ? getActiveId(tabUur) : null;
  // Alle blokken starten open. Eigen keuze van deze gebruiker (inklappen) telt daarna.
  function blokOpen(it) {
    if (handmatigOpen[it.id] !== undefined) return handmatigOpen[it.id];
    return true;
  }
  // Komt een blok aan de beurt, dan opent het vanzelf, ook na een eerdere keuze van deze gebruiker.
  useEffect(() => {
    if (!liveId) return;
    setHandmatigOpen(p => {
      if (p[liveId] === undefined) return p;
      const n = { ...p };
      delete n[liveId];
      return n;
    });
  }, [liveId]);

  return (
    <div style={{fontFamily:"'Inter','Segoe UI',sans-serif",background:T.bg,minHeight:"100vh",color:T.text}}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600&display=swap" rel="stylesheet"/>
      <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='18' fill='%23FF00E7'/><text y='72' x='50' text-anchor='middle' font-size='62' font-family='serif'>📻</text></svg>"/>
      <style>{`input::placeholder, textarea::placeholder { color: #555E6E !important; font-style: italic; } input:not([value=""]), textarea:not(:empty) { color: #1A1D23; }`}</style>

      {/* Header */}
      <div style={{background:T.bgHeader,borderBottom:`1px solid ${T.border}`,padding:"0 20px",display:"flex",alignItems:"center",height:56,gap:16,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{background:BRAND.gradient,borderRadius:8,width:34,height:34,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:13,color:"#fff"}}>MA</div>
          <div>
            <div style={{fontSize:15,fontWeight:700,color:T.text,lineHeight:1}}>MaLive</div>
            <div style={{fontSize:9,color:T.textMuted,letterSpacing:2,textTransform:"uppercase",lineHeight:1.4}}>Draaiboek</div>
          </div>
        </div>
        {actieveUitzending && (
          <button onClick={()=>setShowUitzendingModal(true)} style={{marginLeft:8,padding:"5px 14px",background:T.bg,border:`1px solid ${T.border}`,borderRadius:20,cursor:"pointer",display:"flex",alignItems:"center",gap:8,boxShadow:"0 1px 2px rgba(0,0,0,0.05)"}}>
            <span style={{fontSize:12,color:T.text,fontWeight:600}}>{formatUitzendingNaam(actieveUitzending)}</span>
            <span style={{fontSize:11,color:T.textMuted}}>{cleanTime(startTijd)}–{cleanTime(eindTijd)}</span>
            <span style={{fontSize:10,color:BRAND.roze}}>▼</span>
          </button>
        )}
        <div style={{flex:1}}/>
        <SyncBadge status={syncStatus}/>
        <div style={{fontSize:14,color:T.text,fontWeight:600,fontFamily:"'IBM Plex Mono',monospace"}}>
          {String(now.getHours()).padStart(2,"0")}:{String(now.getMinutes()).padStart(2,"0")}:{String(now.getSeconds()).padStart(2,"0")}
        </div>
      </div>

      {/* Rolbalk */}
      <div style={{background:T.bgHeader,borderBottom:`1px solid ${T.border}`,padding:"6px 20px",display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
        <span style={{fontSize:10,letterSpacing:1,color:T.textMuted,fontWeight:600,marginRight:4}}>ROL</span>
        {["Eindredactie","Host","Techniek","Nieuwsredactie","Muziekredactie"].map(r=>(
          <button key={r} onClick={()=>setRole(r)} style={{padding:"4px 12px",borderRadius:20,border:"1px solid",fontSize:11,cursor:"pointer",transition:"all 0.15s",borderColor:role===r?roleColors[r]:T.border,background:role===r?`${roleColors[r]}15`:T.bg,color:role===r?roleColors[r]:"#1A1F2B",fontWeight:role===r?600:500}}>{r}</button>
        ))}
        <div style={{flex:1}}/>
        {actieveUitzending && (
          <button onClick={printRundown} style={{padding:"4px 10px",fontSize:10,fontWeight:700,borderRadius:4,cursor:"pointer",background:T.bg,color:T.text,border:`1px solid ${T.border}`}}>🖨 Printen</button>
        )}
        {actieveUitzending && (
          <button onClick={()=>setShowLeftSidebar(s=>!s)} title="Linker zijbalk in/uitklappen" style={{padding:"4px 8px",fontSize:13,borderRadius:4,cursor:"pointer",background:T.bg,color:T.text,border:`1px solid ${T.border}`}}>◧</button>
        )}
        {actieveUitzending && (
          <button onClick={()=>setShowRightSidebar(s=>!s)} title="Rechter zijbalk in/uitklappen" style={{padding:"4px 8px",fontSize:13,borderRadius:4,cursor:"pointer",background:T.bg,color:T.text,border:`1px solid ${T.border}`}}>◨</button>
        )}
        <span style={{fontSize:10,color:"#1F2937",letterSpacing:1,fontWeight:500}}>SIM</span>
        <input type="time" value={simTime} onChange={e=>setSimTime(e.target.value)} style={{background:T.inputBg,border:`1px solid ${T.inputBorder}`,color:T.text,padding:"3px 8px",fontSize:11,borderRadius:4}}/>
        <button onClick={()=>setUseSim(s=>!s)} style={{padding:"3px 10px",fontSize:10,borderRadius:4,cursor:"pointer",fontWeight:500,background:useSim?`${BRAND.roze}15`:T.bg,border:`1px solid ${useSim?BRAND.roze:T.border}`,color:useSim?BRAND.roze:"#1F2937"}}>{useSim?"SIM AAN":"SIM UIT"}</button>
      </div>

      <div style={{display:"flex",height:"calc(100vh - 100px)",overflow:"hidden",position:"relative"}}>
        {syncStatus==="laden" && actieveUitzending && (
          <div style={{position:"absolute",inset:0,background:"rgba(255,255,255,0.75)",zIndex:50,display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(2px)"}}>
            <div style={{background:"#fff",padding:"20px 32px",borderRadius:10,boxShadow:"0 8px 32px rgba(0,0,0,0.12)",textAlign:"center",fontSize:13,color:T.textMuted,fontWeight:600}}>⏳ Draaiboek wordt geladen…</div>
          </div>
        )}

        {/* Sidebar */}
        {showLeftSidebar && (
        <div style={{width:180,background:T.bgSidebar,borderRight:`1px solid ${T.border}`,flexShrink:0,overflowY:"auto"}}>
          <div style={{paddingTop:8}}>
            {allTabs.map(t=>(
              <button key={t.id} onClick={()=>setTab(t.id)} style={{width:"100%",textAlign:"left",padding:"10px 16px",background:tab===t.id?"#F9FAFB":"transparent",border:"none",borderLeft:`3px solid ${tab===t.id?BRAND.roze:"transparent"}`,color:tab===t.id?"#0A0C10":"#1A1F2B",cursor:"pointer",fontSize:12,fontWeight:tab===t.id?600:400}}>
                <div>{t.l}</div>
                {t.s&&<div style={{fontSize:10,color:T.textLight,marginTop:1}}>{t.s}</div>}
              </button>
            ))}
          </div>
          {role==="Eindredactie" && actieveUitzending && (
            <div style={{padding:"10px 12px",borderTop:`1px solid ${T.border}`,marginTop:4,display:"flex",flexDirection:"column",gap:4}}>
              <div style={{fontSize:9,letterSpacing:2,color:T.textLight,marginBottom:4,fontWeight:600,textTransform:"uppercase"}}>Veiligheid</div>
              <button onClick={()=>setGeschOpen(true)} style={{padding:"5px 8px",fontSize:11,background:"transparent",border:`1px solid ${T.borderDark}`,color:T.text,borderRadius:4,cursor:"pointer",fontWeight:600,textAlign:"left",marginBottom:8}}>🕘 Geschiedenis</button>
              <div style={{fontSize:9,letterSpacing:2,color:T.textLight,marginBottom:4,fontWeight:600,textTransform:"uppercase"}}>Uren</div>
              <button onClick={handleVoegUurToe} style={{padding:"5px 8px",fontSize:11,background:`${BRAND.roze}10`,border:`1px solid ${BRAND.roze}44`,color:BRAND.roze,borderRadius:4,cursor:"pointer",fontWeight:600,textAlign:"left"}}>+ Uur toevoegen</button>
              {aantalUren > 1 && (bevestigUurVerwijder ? (
                <div style={{background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:4,padding:"6px 8px"}}>
                  <div style={{fontSize:10,color:"#EF4444",fontWeight:600,marginBottom:5}}>Uur {aantalUren} verwijderen?</div>
                  <div style={{display:"flex",gap:4}}>
                    <button onClick={handleVerwijderLaatsteUurBevestig} style={{flex:1,padding:"4px 6px",fontSize:10,background:"#EF4444",border:"none",color:"#fff",borderRadius:3,cursor:"pointer",fontWeight:700}}>Ja</button>
                    <button onClick={()=>setBevestigUurVerwijder(false)} style={{flex:1,padding:"4px 6px",fontSize:10,background:"transparent",border:`1px solid ${T.borderDark}`,color:T.textMuted,borderRadius:3,cursor:"pointer"}}>Nee</button>
                  </div>
                </div>
              ) : (
                <button onClick={handleVerwijderLaatsteUur} style={{padding:"5px 8px",fontSize:11,background:"#FEF2F2",border:"1px solid #FECACA",color:"#EF4444",borderRadius:4,cursor:"pointer",fontWeight:600,textAlign:"left"}}>− Uur {aantalUren} verwijderen</button>
              ))}
            </div>
          )}
          <div style={{padding:"12px 16px 0",marginTop:8,borderTop:`1px solid ${T.border}`}}>
            <div style={{fontSize:9,letterSpacing:2,color:T.textLight,marginBottom:8,fontWeight:600}}>LEGENDA</div>
            {Object.entries(typeConfig).map(([k,v])=>(
              <div key={k} style={{display:"flex",alignItems:"center",gap:6,marginBottom:5}}>
                <div style={{width:3,height:11,background:v.color,borderRadius:2}}/>
                <span style={{fontSize:11,color:"#1A1F2B",fontWeight:500}}>{v.label}</span>
              </div>
            ))}
          </div>
        </div>
        )}
        {!showLeftSidebar && actieveUitzending && (
          <div style={{width:46,background:T.bgSidebar,borderRight:`1px solid ${T.border}`,flexShrink:0,display:"flex",flexDirection:"column",alignItems:"center",paddingTop:10,gap:6}}>
            <select value={tab} onChange={e=>setTab(e.target.value)} style={{writingMode:"vertical-rl",textOrientation:"mixed",width:30,height:120,fontSize:10,border:`1px solid ${T.border}`,borderRadius:4,background:T.bg,color:T.text,cursor:"pointer"}}>
              {allTabs.map(t=><option key={t.id} value={t.id}>{t.l}</option>)}
            </select>
          </div>
        )}

        {/* Inhoud + panel */}
        <div style={{flex:1,display:"flex",overflow:"hidden"}}>
          <div style={{flex:1,overflowY:"auto",padding:"16px 24px",background:T.bg}}>
            {!actieveUitzending && (
              <div style={{textAlign:"center",padding:"60px 20px",color:T.textMuted}}>
                <div style={{fontSize:40,marginBottom:16}}>📻</div>
                <div style={{fontSize:16,fontWeight:600,color:T.text,marginBottom:8}}>Geen uitzending gekozen</div>
                <div style={{fontSize:13,marginBottom:20}}>Kies of maak een uitzending aan om te beginnen.</div>
                <button onClick={()=>setShowUitzendingModal(true)} style={{padding:"10px 24px",background:BRAND.gradient,border:"none",color:"#fff",borderRadius:8,cursor:"pointer",fontSize:13,fontWeight:600}}>Uitzending kiezen</button>
              </div>
            )}
            {actieveUitzending && isUurTab && <>
              <div style={{marginBottom:10}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                  <span style={{fontSize:11,color:T.textMuted,fontWeight:500}}>{isPodcastUitz ? "PODCAST" : `UUR ${tabUur}`} — {uurLabel(tabUur)}</span>
                  {curSec >= uurStartSec(tabUur) && curSec < uurStartSec(tabUur)+blokLengte && (
                    <span style={{fontSize:11,color:BRAND.roze,fontWeight:700,background:`${BRAND.roze}15`,padding:"2px 10px",borderRadius:10}}>▶ LIVE {curStr}</span>
                  )}
                </div>
                <div style={{height:4,background:T.border,borderRadius:2}}>
                  <div style={{height:"100%",borderRadius:2,background:BRAND.gradient,transition:"width 1s linear",width:`${pct(tabUur)}%`}}/>
                </div>
              </div>
              <TotaalBalk items={rundown} uur={tabUur} startTijd={startTijd} onKlik={scrollToItem} lengte={blokLengte}/>
              <div style={{display:"flex",justifyContent:"flex-end",gap:8,marginBottom:6}}>
                <button onClick={()=>setHandmatigOpen(p=>{ const n={...p}; currentItems.forEach(i=>{ n[i.id]=true; }); return n; })}
                  style={{fontSize:11,fontWeight:600,padding:"4px 10px",borderRadius:4,cursor:"pointer",background:"transparent",border:`1px solid ${T.borderDark}`,color:T.textMuted}}>Alles open</button>
                <button onClick={()=>setHandmatigOpen(p=>{ const n={...p}; currentItems.forEach(i=>{ n[i.id]=false; }); return n; })}
                  style={{fontSize:11,fontWeight:600,padding:"4px 10px",borderRadius:4,cursor:"pointer",background:"transparent",border:`1px solid ${T.borderDark}`,color:T.textMuted}}>Alles dicht</button>
              </div>
              {currentItems.map(item=>{
                if (!itemZichtbaar(item)) return null;
                const open = blokOpen(item);
                return (
                <div key={item.id} ref={el=>itemRefs.current[item.id]=el}
                  style={{scrollMarginTop:12,outline:highlightId===item.id?"2px solid #FF00E7":"none",outlineOffset:2,borderRadius:6,transition:"outline 0.3s"}}>
                  {open ? (<>
                    <ItemCard item={item} role={role}
                      slot={slotStatus(item.id)} onSlotPak={slotPak} onSlotLos={slotLos} onSlotBezig={slotBezig}
                      onInklap={()=>setHandmatigOpen(p=>({...p,[item.id]:false}))}
                      onUpdate={handleUpdate} onDuurChange={handleDuurChange} onRename={handleRename}
                      onZoek={id=>{setZoekId(id);setZoekOpen(true);}}
                      onDeleteVraag={role==="Eindredactie" ? handleDeleteVraag : null}
                      onDeleteBevestig={()=>handleDelete(verwijderBevestigId)}
                      onDeleteAnnuleer={handleDeleteAnnuleer}
                      verwijderBevestig={verwijderBevestigId===item.id}
                      isActive={bewerkId===String(item.id)}
                      isPast={false}/>
                  </>) : (
                    <BlokRegel item={item} isPast={false}
                      onOpen={()=>setHandmatigOpen(p=>({...p,[item.id]:true}))}/>
                  )}
                </div>
                );
              })}
              {role==="Eindredactie" && <ToevoegenKnop uur={tabUur} onAdd={handleAddItem}/>}
            </>}
            {actieveUitzending && tab==="redactie" && <RedactieTab uitzendingId={actieveUitzending.id} setSyncStatus={setSyncStatus}/>}
          </div>
          {actieveUitzending && isUurTab && role==="Eindredactie" && showRightSidebar && (
            <TimelinePanel items={rundown} uur={tabUur} activeId={bewerkId} vergrendeld={new Set(Object.keys(sloten).filter(id => slotVanAnder(id)))} onReorder={handleReorder}
              onDeleteVraag={handleDeleteVraag} onDeleteBevestig={handleDelete} onDeleteAnnuleer={handleDeleteAnnuleer}
              verwijderBevestigId={verwijderBevestigId} onAdd={(uur,type)=>handleAddItem(uur,type,"einde")} onScrollTo={scrollToItem}/>
          )}
        </div>
      </div>

      <UitzendingModal open={showUitzendingModal} uitzendingen={uitzendingen}
        onSelect={handleSelectUitzending} onCreate={handleCreate}
        onClose={uitzendingen.length>0?()=>setShowUitzendingModal(false):null}
        onDelete={handleDeleteUitzending} onCopy={handleCopyUitzending}
        onRename={handleRenameUitzending} onArchiveer={handleArchiveerUitzending} laadFout={uitzendingLoadFout} onHerlaad={laadUitzendingen}/>
      <GeschiedenisModal open={geschOpen} uitzId={actieveUitzending?.id} onClose={()=>setGeschOpen(false)} onHerstel={herstelSnapshot}/>
      <ZoekModal open={zoekOpen} onClose={()=>setZoekOpen(false)} onSelect={handleTrackSelect}/>

      {herstelbaarItem && (
        <div style={{position:"fixed",bottom:24,left:"50%",transform:"translateX(-50%)",background:"#1F2937",color:"#fff",padding:"12px 20px",borderRadius:10,display:"flex",alignItems:"center",gap:14,zIndex:6000,boxShadow:"0 4px 20px rgba(0,0,0,0.35)",whiteSpace:"nowrap"}}>
          <span style={{fontSize:13}}><span style={{opacity:0.7}}>Verwijderd:</span> <strong>{herstelbaarItem.item.what}</strong></span>
          <button onClick={handleHerstel} style={{padding:"5px 14px",background:BRAND.roze,border:"none",color:"#fff",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:700,flexShrink:0}}>↩ Herstellen</button>
          <button onClick={()=>{clearTimeout(herstelTimer.current);setHerstelbaarItem(null);}} style={{background:"transparent",border:"none",color:"rgba(255,255,255,0.5)",cursor:"pointer",fontSize:16,padding:"0 2px",lineHeight:1}}>✕</button>
        </div>
      )}
    </div>
  );
}


// ════════════════════════════════════════════════════════════
//  RedactieTab — Firebase versie
// ════════════════════════════════════════════════════════════
function RedactieTab({ uitzendingId, setSyncStatus }) {
  const [redactie, setRedactie] = useState([
    {functie:"Eindredactie",taak:"Host 1 / Host 2 / Techniek",produceert:"De plaat en zijn verhaal",namen:[""]},
    {functie:"Nieuwsredactie",taak:"Nieuwslezer",produceert:"Nieuws, Amsterdams nieuws",namen:[""]},
    {functie:"Interviewredactie",taak:"Interviewer",produceert:"Foto geïnterviewde",namen:[""]},
    {functie:"Muziekredactie",taak:"New Music / LP van de dag",produceert:"New Music overzicht",namen:[""]},
    {functie:"Reportageredactie",taak:"",produceert:"Reportage inclusief foto's",namen:[""]},
    {functie:"Webredactie",taak:"Regisseur / Cameraregie",produceert:"MaLive redactie",namen:[""]},
  ]);

  useEffect(() => {
    get(dbRef(db, `redactie/${uitzendingId}`)).then(snap => {
      if (snap.exists()) {
        const data = snap.val();
        if (Array.isArray(data) && data.length) {
          setRedactie(data.map(x => ({ ...x, namen: x.namen || (x.naam ? [x.naam] : [""]) })));
        }
      }
    });
  }, [uitzendingId]);

  const debouncedRedactie = useDebounce(redactie, 1000);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSyncStatus("opslaan");
    set(dbRef(db, `redactie/${uitzendingId}`), debouncedRedactie)
      .then(() => setSyncStatus("live"))
      .catch(() => setSyncStatus("fout"));
  }, [debouncedRedactie]);

  const updNaam = (i,j,v) => setRedactie(p => p.map((r,ri) => ri!==i ? r : {...r, namen: r.namen.map((n,ni) => ni===j ? v : n)}));
  const addNaam = (i) => setRedactie(p => p.map((r,ri) => ri!==i ? r : {...r, namen: [...r.namen, ""]}));
  const delNaam = (i,j) => setRedactie(p => p.map((r,ri) => ri!==i ? r : {...r, namen: r.namen.filter((_,ni) => ni!==j) || [""]}));

  return (
    <div>
      <div style={{fontSize:11,letterSpacing:2,color:T.textMuted,marginBottom:14,fontWeight:600,textTransform:"uppercase"}}>Redactie & Rolverdeling</div>
      {redactie.map((r,i) => (
        <div key={i} style={{background:T.bgCard,border:`1px solid ${T.border}`,borderRadius:6,padding:"12px 16px",marginBottom:6,display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1.2fr",gap:12,alignItems:"start",boxShadow:"0 1px 2px rgba(0,0,0,0.04)"}}>
          <div><div style={{fontSize:9,color:T.textLight,letterSpacing:2,marginBottom:3,fontWeight:600}}>FUNCTIE</div><div style={{fontSize:13,color:T.text,fontWeight:600}}>{r.functie}</div></div>
          <div><div style={{fontSize:9,color:T.textLight,letterSpacing:2,marginBottom:3,fontWeight:600}}>ROL</div><div style={{fontSize:12,color:T.textMuted}}>{r.taak||"—"}</div></div>
          <div><div style={{fontSize:9,color:T.textLight,letterSpacing:2,marginBottom:3,fontWeight:600}}>PRODUCEERT</div><div style={{fontSize:11,color:T.textMuted}}>{r.produceert}</div></div>
          <div>
            <div style={{fontSize:9,color:T.textLight,letterSpacing:2,marginBottom:4,fontWeight:600}}>WIE</div>
            {(r.namen||[""]).map((n,j) => (
              <div key={j} style={{display:"flex",gap:4,marginBottom:4}}>
                <input value={n} onChange={e=>updNaam(i,j,e.target.value)} placeholder="Naam…" style={{flex:1,padding:"5px 8px",fontSize:12,border:`1px solid ${T.inputBorder}`,borderRadius:5,background:T.inputBg,color:T.text}}/>
                {r.namen.length>1 && <button onClick={()=>delNaam(i,j)} style={{padding:"4px 7px",fontSize:11,border:`1px solid ${T.border}`,borderRadius:5,background:"transparent",color:"#EF4444",cursor:"pointer"}}>×</button>}
              </div>
            ))}
            <button onClick={()=>addNaam(i)} style={{fontSize:10,color:BRAND.paars,background:"transparent",border:"none",cursor:"pointer",padding:"0 2px",fontWeight:600}}>+ naam toevoegen</button>
          </div>
        </div>
      ))}
    </div>
  );
}
