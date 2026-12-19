import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { applyServerFormErrors } from '../api/errorUtils';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { getPasswordStrength, registerSchema } from '../validation/authSchemas';

const REGISTER_FIELDS = ['name', 'email', 'role', 'universityId', 'password', 'confirmPassword'];

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student', description: 'Dorm & classroom issues' },
  { value: 'staff', label: 'Staff', description: 'Office & facility issues' },
];

export function Register() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    document.title = 'Register | Campus Maintenance System';
  }, []);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      email: '',
      role: 'student',
      universityId: '',
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = useWatch({ control, name: 'password' });
  const strength = getPasswordStrength(passwordValue);

  async function onSubmit(values) {
    setServerError('');

    try {
      const payload = {
        name: values.name,
        email: values.email,
        password: values.password,
        role: values.role,
        ...(values.universityId ? { universityId: values.universityId } : {}),
      };

      const { user } = await registerAccount(payload);
      toast.success(`Account created! Welcome, ${user.name}.`);
      navigate('/new-request', { replace: true });
    } catch (err) {
      const generalMessage = applyServerFormErrors(
        err,
        setError,
        REGISTER_FIELDS,
        setFocus
      );
      setServerError(generalMessage);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register as a student or staff member to report and track maintenance requests."
      footerText="Already have an account?"
      footerLinkText="Login"
      footerLinkTo="/login"
    >
      <form
        method="post"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        aria-labelledby="auth-heading"
        className="space-y-4"
      >
        <FormError message={serverError} />

        <Input
          label="Full name"
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          placeholder="Enter your full name"
          required
          error={errors.name?.message}
          {...register('name')}
        />

        <Input
          label="Campus email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          autoCapitalize="none"
          enterKeyHint="next"
          placeholder="you@campus.edu"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        {/* Self-registration is intentionally restricted to student and staff */}
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-slate-800">
            Account type <span className="text-red-600" aria-hidden="true">*</span>
          </legend>
          <p className="text-xs text-slate-500">
            Technician and admin accounts are created by administrators.
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => {
              const radioId = `role-${option.value}`;
              return (
                <label
                  key={option.value}
                  htmlFor={radioId}
                  className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 transition-colors hover:border-slate-400 has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/70 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo-600"
                >
                  <input
                    id={radioId}
                    type="radio"
                    value={option.value}
                    className="mt-1 h-4 w-4 accent-indigo-600 focus:outline-none"
                    {...register('role')}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">
                      {option.label}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {errors.role?.message && (
            <p className="text-sm text-red-700">{errors.role.message}</p>
          )}
        </fieldset>

        <Input
          label="Student / Staff ID"
          type="text"
          optionalLabel
          helperText="Your campus-issued ID number, if available."
          enterKeyHint="next"
          placeholder="Enter your campus ID"
          error={errors.universityId?.message}
          {...register('universityId')}
        />

        <div className="space-y-2">
          <PasswordInput
            label="Password"
            autoComplete="new-password"
            helperText="At least 8 characters, including uppercase, lowercase, and a number."
            enterKeyHint="next"
            placeholder="Create a strong password"
            required
            error={errors.password?.message}
            {...register('password')}
          />

          {passwordValue && (
            <div className="space-y-1">
              <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      step <= strength.score ? strength.barColor : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <p className={`text-xs font-medium ${strength.textColor}`}>
                Password strength: {strength.label}
              </p>
            </div>
          )}
        </div>

        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          enterKeyHint="done"
          placeholder="Re-enter your password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button
          type="submit"
          variant="primary"
          fullWidth
          loading={isSubmitting}
          loadingText="Creating account..."
        >
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
