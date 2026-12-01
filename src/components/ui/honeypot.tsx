/** Skryté pole pro roboty (člověk ho nevidí ani do něj neskočí tabulátorem). */
export function Honeypot({ name = "web_stranka" }: { name?: string }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Nevyplňujte
        <input type="text" name={name} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
