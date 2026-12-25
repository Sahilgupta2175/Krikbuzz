/** Marks a line the language model wrote. Everything without it comes straight from the recorded balls. */
export const AiMark = () => (
  <span className="label soft ml-1 whitespace-nowrap" title="Written by an AI model from the recorded balls">
    AI<span className="sr-only">-written</span>
  </span>
);
