import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <main
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: 'var(--bg-base)' }}
    >
      <div className="glass-strong rounded-[28px] p-8 max-w-md w-full text-center space-y-4">
        <div className="text-4xl">🧭</div>
        <h1 className="text-2xl font-extrabold">Page Not Found</h1>
        <p className="text-[13.5px]" style={{ color: 'var(--text-sub)' }}>
          This StudySphere link does not exist or may have moved.
        </p>
        <Link href="/" className="primary-btn inline-block rounded-full px-6 py-2.5 text-[13px] font-bold">
          Back to StudySphere
        </Link>
      </div>
    </main>
  );
}
