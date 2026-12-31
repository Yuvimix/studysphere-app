'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: 'var(--bg-base)' }}
    >
      <div className="glass-strong rounded-[28px] p-8 max-w-md w-full text-center space-y-4">
        <div className="text-4xl">🛠️</div>
        <h1 className="text-xl font-extrabold">Something went wrong</h1>
        <p className="text-[14.5px]" style={{ color: 'var(--text-sub)' }}>
          A temporary error occurred. Your saved study progress is safe.
        </p>
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="primary-btn rounded-full px-5 py-2.5 text-[14px] font-bold"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            className="glass-btn rounded-full px-5 py-2.5 text-[14px] font-bold"
          >
            Home
          </button>
        </div>
      </div>
    </main>
  );
}
