export default function Loading() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-canvas px-4">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-hairline border-t-accent" />
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-slate">
          Cargando Chihuahueños...
        </p>
      </div>
    </div>
  );
}
