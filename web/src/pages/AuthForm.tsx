import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, Eye, EyeOff, Loader2, Refrigerator, ShoppingCart } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { safeNext } from '@/auth/safeRedirect';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormError } from '@/components/form-error';
import { focusFirstInvalid } from '@/lib/focusFirstInvalid';
import { MAIN_CONTENT_ID } from '@/shell/constants';

const email = z.string().trim().email('Enter a valid email address');
const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(1024),
});
// Mirrors the server's register rules; bcrypt ignores anything past 72 bytes.
const registerSchema = z.object({
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine(
      (p) => new TextEncoder().encode(p).length <= 72,
      'Password is too long. Accented letters and emoji count as more than one.',
    ),
});
type Values = z.infer<typeof loginSchema>;

const BENEFITS = [
  { icon: Refrigerator, text: 'Track food in your fridge, freezer and pantry' },
  { icon: CalendarClock, text: 'See what’s expiring soon' },
  { icon: ShoppingCart, text: 'Get shopping suggestions for food that’s low or expiring' },
];

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { login, register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const expired = (location.state as { expired?: boolean } | null)?.expired === true;
  const formRef = useRef<HTMLFormElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const isLogin = mode === 'login';
  const {
    register,
    clearErrors,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(isLogin ? loginSchema : registerSchema) });

  useEffect(() => {
    if (focusTick > 0) focusFirstInvalid(formRef.current);
  }, [focusTick]);

  // Both routes can share one instance, so drop the other page's errors.
  const [shownMode, setShownMode] = useState(mode);
  if (shownMode !== mode) {
    setShownMode(mode);
    setFormError(null);
  }
  useEffect(() => clearErrors(), [mode, clearErrors]);

  const passwordDescribedBy = [!isLogin && 'password-hint', errors.password && 'password-error']
    .filter(Boolean)
    .join(' ');

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    try {
      await (isLogin ? login : registerUser)(email, password);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      if (!(err instanceof ApiError)) {
        setFormError('Could not reach the server. Check your connection and try again.');
        return;
      }
      if (err.status === 400) {
        let mapped = false;
        for (const issue of err.issues) {
          if (issue.path === 'email' || issue.path === 'password') {
            setError(issue.path, { message: issue.message });
            mapped = true;
          }
        }
        if (mapped) setFocusTick((n) => n + 1);
        else setFormError(err.message);
      } else {
        setFormError(err.message);
      }
    }
  });

  return (
    <main
      id={MAIN_CONTENT_ID}
      tabIndex={-1}
      className="mx-auto grid min-h-screen w-full max-w-sm content-center gap-6 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] outline-none lg:max-w-4xl lg:grid-cols-2 lg:gap-x-16"
    >
      <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:self-end lg:text-left">
        <Logo variant="stacked" size="lg" className="lg:items-start" />
        <p className="text-muted-foreground">
          Know what’s in your kitchen and use it before it goes off.
        </p>
      </div>
      <Card className="w-full self-center lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <CardHeader>
          <CardTitle>
            <h1 className="type-title">{isLogin ? 'Log in' : 'Create account'}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4">
            {expired && !formError && (
              <p
                role="status"
                className="rounded-md bg-warning px-3 py-2 text-sm text-warning-foreground"
              >
                Your session has expired. Please log in again.
              </p>
            )}
            <FormError>{formError}</FormError>
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...register('email')}
              />
              <FormError id="email-error">{errors.email?.message}</FormError>
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  aria-invalid={!!errors.password}
                  aria-describedby={passwordDescribedBy || undefined}
                  className="pr-10"
                  {...register('password')}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-1/2 right-1 -translate-y-1/2"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
              {!isLogin && (
                <p id="password-hint" className="type-meta">
                  At least 8 characters and no more than 72. Accented letters and emoji count as
                  more than one.
                </p>
              )}
              <FormError id="password-error">{errors.password?.message}</FormError>
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isSubmitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
            </Button>
          </form>
          <p className="mt-4 text-sm">
            {isLogin ? (
              <>
                No account?{' '}
                <Link to="/register" className="underline">
                  Register
                </Link>
              </>
            ) : (
              <>
                Already registered?{' '}
                <Link to="/login" className="underline">
                  Log in
                </Link>
              </>
            )}
          </p>
        </CardContent>
      </Card>
      <ul className="space-y-3 justify-self-center text-sm lg:col-start-1 lg:self-start lg:justify-self-start">
        {BENEFITS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3">
            <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>
    </main>
  );
}
