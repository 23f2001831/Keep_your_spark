import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';

/** Night-coloured top bar, shared by the landing page and the app. */
export const Navbar = ({ transparent = false }: { transparent?: boolean }) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const link = 'rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark';

  return (
    <header className={`${transparent ? 'bg-transparent' : 'bg-night'} text-white`}>
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Link to={user ? '/dashboard' : '/'} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark">
          <Logo />
        </Link>

        {user ? (
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-white/60 sm:inline">{user.email}</span>
            <button onClick={handleSignOut} className={`${link} text-white/80 hover:bg-white/10 hover:text-white`}>
              Sign out
            </button>
          </div>
        ) : (
          <Link to="/login" className={`${link} bg-white/10 text-white hover:bg-white/20`}>
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
};
