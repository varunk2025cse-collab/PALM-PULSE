import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from './AuthContext';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().email('Valid email required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { t, i18n } = useTranslation();
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      await registerUser({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        preferredLanguage: i18n.language === 'en' ? 'en' : 'ta',
      });
      navigate('/');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  return (
    <div className="mx-auto max-w-md mt-8 p-6 bg-white rounded-xl shadow-sm border border-green-100">
      <h1 className="text-2xl font-bold text-[#166534] mb-4">{t('register')}</h1>
      {serverError && (
        <div role="alert" className="mb-4 p-3 rounded bg-red-50 text-red-800 text-sm border border-red-200">
          {serverError}
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="fullName" className="block text-sm font-medium text-gray-800 mb-1">
            {t('fullName')}
          </label>
          <input
            id="fullName"
            type="text"
            {...register('fullName')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.fullName && <p className="text-xs text-red-700 mt-1">{errors.fullName.message}</p>}
        </div>
        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-gray-800 mb-1">
            {t('email')}
          </label>
          <input
            id="reg-email"
            type="email"
            {...register('email')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email.message}</p>}
        </div>
        <div>
          <label htmlFor="reg-password" className="block text-sm font-medium text-gray-800 mb-1">
            {t('password')}
          </label>
          <input
            id="reg-password"
            type="password"
            {...register('password')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.password && <p className="text-xs text-red-700 mt-1">{errors.password.message}</p>}
        </div>
        <div>
          <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-800 mb-1">
            {t('confirmPassword')}
          </label>
          <input
            id="confirmPassword"
            type="password"
            {...register('confirmPassword')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.confirmPassword && <p className="text-xs text-red-700 mt-1">{errors.confirmPassword.message}</p>}
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 rounded-lg bg-[#166534] text-white font-semibold text-base disabled:opacity-50"
        >
          {t('register')}
        </button>
      </form>
      <p className="mt-4 text-sm text-center">
        <Link to="/login" className="text-[#1D4ED8] hover:underline">
          {t('haveAccount')}
        </Link>
      </p>
    </div>
  );
}
