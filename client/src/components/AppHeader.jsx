import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import BrandLogo from './BrandLogo.jsx';

export default function AppHeader() {
  const { user, logout } = useAuth();

  return (
    <header className="no-print sticky top-0 z-10 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="transition hover:opacity-85">
          <BrandLogo />
        </Link>

        <div className="flex items-center gap-3 sm:gap-4">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium leading-tight text-ink">
              {user?.name}
            </p>
            <p className="text-xs leading-tight text-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-line bg-paper px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-canvas"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}

