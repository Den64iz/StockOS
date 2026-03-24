import Sidebar from './Sidebar';

export default function Layout({ children }) {
  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar />
      {/* Spacer div to push content past fixed sidebar on desktop */}
      <div className="hidden md:block w-[220px] flex-shrink-0" />
      <main className="flex-1 min-w-0 pb-16 md:pb-0">
        {children}
      </main>
    </div>
  );
}
