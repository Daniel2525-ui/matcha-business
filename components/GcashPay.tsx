import { Field } from "./Field";
import { peso } from "@/lib/money";
import { SETTINGS } from "@/lib/settings";

const N = 29;
// shortcut: a drawn stand-in, not a scannable code; swap in the owner's own GCash QR image before launch.
function SampleQr() {
  const finder = (x: number, y: number) => x < 8 && y < 8 || x >= N - 8 && y < 8 || x < 8 && y >= N - 8;
  const ring = (x: number, y: number) => { const a = x % (N - 7), b = y % (N - 7); const m = Math.max(Math.abs(a - 3), Math.abs(b - 3)); return m !== 2 && m < 4; };
  const cells: [number, number][] = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let h = Math.imul(x * 374761393 + y * 668265263, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const on = finder(x, y) ? ring(x, y) : ((h ^ (h >>> 16)) & 1) === 1;
    if (on) cells.push([x, y]);
  }
  return (
    <svg viewBox={`-2 -2 ${N + 4} ${N + 4}`} role="img" aria-label="Sample GCash QR code" className="size-44 bg-white">
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)}
    </svg>
  );
}

export function GcashPay({ amount, refNo, onRefNo }: { amount: number; refNo: string; onRefNo: (v: string) => void }) {
  return (
    <section className="mt-4 rounded border border-line bg-paper-2 p-3">
      <h2 className="font-semibold">Pay <span className="num">{peso(amount)}</span> with GCash</h2>
      <div className="mt-2 flex flex-col items-center">
        <SampleQr />
        <p className="mt-1 text-[11px] text-soft">Sample QR for the demo</p>
      </div>
      <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-xs">
        <li>In GCash, tap <b>QR</b> and scan this code. On this same phone? Screenshot it, then tap <b>Upload QR</b>.</li>
        <li>Or send to <b className="num">{SETTINGS.gcashNumber}</b> ({SETTINGS.gcashName}).</li>
        <li>Enter the reference number from your GCash receipt below.</li>
      </ol>
      <Field label="GCash reference no." hint="from your receipt" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="e.g. 1023 456 789012"
        value={refNo} onChange={(e) => onRefNo(e.target.value)} />
    </section>
  );
}
