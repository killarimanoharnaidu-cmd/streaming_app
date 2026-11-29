// Generates clearly-labelled demo WebVTT caption tracks for catalogue titles.
// These are synthetic captions for testing subtitle rendering, selection and sync offsets.

const PHRASES = {
  en: [
    'NovaPlay demo captions — this track is generated for testing.',
    'Subtitle styling, size and colour can be changed in the player menu.',
    'Subtitle sync offset shifts this text without re-encoding.',
    'Try A-B repeat to loop this segment.',
    'Frame stepping moves one frame at a time.',
    'The equalizer and bass boost act on this audio track.',
    'Switch the aspect ratio to compare fit modes.',
    'Sleep timer will fade the video out when it expires.',
  ],
  es: [
    'Subtítulos de demostración de NovaPlay: pista generada para pruebas.',
    'El estilo, tamaño y color de los subtítulos se cambian en el menú.',
    'El ajuste de sincronización mueve este texto sin recodificar.',
    'Prueba la repetición A-B para repetir este segmento.',
    'El avance fotograma a fotograma mueve un cuadro a la vez.',
    'El ecualizador y el refuerzo de graves actúan sobre este audio.',
    'Cambia la relación de aspecto para comparar modos de ajuste.',
    'El temporizador apagará el vídeo al terminar.',
  ],
  hi: [
    'NovaPlay डेमो कैप्शन — यह ट्रैक परीक्षण के लिए बनाया गया है।',
    'सबटाइटल का स्टाइल, आकार और रंग प्लेयर मेनू से बदलें।',
    'सिंक ऑफसेट टेक्स्ट को दोबारा एनकोड किए बिना खिसकाता है।',
    'इस हिस्से को लूप करने के लिए A-B रिपीट आज़माएँ।',
    'फ्रेम स्टेपिंग एक बार में एक फ्रेम आगे बढ़ाती है।',
    'इक्वलाइज़र और बास बूस्ट इस ऑडियो ट्रैक पर लागू होते हैं।',
    'फिट मोड की तुलना के लिए आस्पेक्ट रेशियो बदलें।',
    'स्लीप टाइमर खत्म होने पर वीडियो बंद हो जाएगा।',
  ],
};

function stamp(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function subtitlesVtt(lang, duration = 60, title = 'NovaPlay') {
  const phrases = PHRASES[lang] || PHRASES.en;
  const total = Math.max(12, Math.min(Number(duration) || 60, 1800));
  const cueLength = Math.max(3, Math.min(7, total / 6));
  const step = cueLength + 1.5;
  const cues = [];
  let t = 0.8;
  let i = 0;
  while (t + cueLength < total - 0.5) {
    const text = i === 0 ? `${title} — ${phrases[0]}` : phrases[i % phrases.length];
    cues.push(`${i + 1}\n${stamp(t)} --> ${stamp(t + cueLength)}\n${text}`);
    t += step;
    i += 1;
  }
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}
