/** Marks a line the language model wrote. Everything without it comes straight from the recorded balls. */
export function AiMark() {
  return (
    <>
      <span className="sr-only"> (AI-written)</span>
      <span aria-hidden="true" className="ml-2 inline-block border border-edge px-1 align-[1px] font-sans text-[11px] leading-4 font-bold tracking-normal text-quiet not-italic">
        AI
      </span>
    </>
  );
}
