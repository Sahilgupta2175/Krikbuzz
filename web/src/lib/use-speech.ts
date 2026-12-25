import { useCallback, useEffect, useRef, useState } from 'react';

// TypeScript's DOM types have the events but not the recogniser itself. Only what is used here.
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionClass = new () => Recognition;

// Chrome before 139 and Safari only have the prefixed name
const recogniser = () => {
  const w = window as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const NOTHING_HEARD = 'Nothing heard. Try again, or type your question.';

function explain(error: string): string | null {
  switch (error) {
    case 'aborted':
      return null; // the fan switched it off in the browser
    case 'no-speech':
      return NOTHING_HEARD;
    case 'not-allowed':
    case 'service-not-allowed':
      return 'The microphone is blocked. Allow it for this site in your browser, or type your question.';
    case 'audio-capture':
      return 'No microphone found. Type your question instead.';
    default: // some browsers offer the button's API but have no service behind it: 'network'
      return 'Voice is not available right now. Type your question instead.';
  }
}

export type Speech = {
  supported: boolean;
  listening: boolean;
  problem: string | null;
  /** Starts listening, or stops and still takes the last words */
  toggle: () => void;
  /** Microphone off at once. Whatever is recognised after this is dropped */
  cancel: () => void;
};

/** The browser's own speech recognition. `onText` gets everything heard so far, again and again while the fan speaks. */
export function useSpeech(onText: (text: string) => void): Speech {
  const current = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const cancel = useCallback(() => {
    const recognition = current.current;
    current.current = null;
    recognition?.abort();
    setListening(false);
    setProblem(null);
  }, []);
  useEffect(() => cancel, [cancel]); // leaving the page or the tab
  useEffect(() => {
    if (!listening) return;
    // On the page, not on the button: Safari does not focus a button that is clicked
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listening, cancel]);

  const toggle = () => {
    if (current.current) return current.current.stop();
    const Recogniser = recogniser();
    if (!Recogniser) return;

    const recognition = new Recogniser();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    let heard = false;
    const finish = (note: string | null) => {
      if (current.current !== recognition) return;
      current.current = null;
      setListening(false);
      setProblem(note);
    };
    recognition.onresult = (e) => {
      if (current.current !== recognition) return;
      const text = Array.from(e.results, (r) => r[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim();
      if (!text) return;
      heard = true;
      onText(text);
    };
    recognition.onerror = (e) => finish(explain(e.error));
    recognition.onend = () => finish(heard ? null : NOTHING_HEARD);

    recognition.start();
    current.current = recognition;
    setListening(true);
    setProblem(null);
  };

  return { supported: recogniser() !== undefined, listening, problem, toggle, cancel };
}
