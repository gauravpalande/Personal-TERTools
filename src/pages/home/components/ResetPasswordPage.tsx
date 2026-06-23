import { useEffect, useState } from "react";
import { supabase } from "../../../supabaseClient";

export default function ResetPasswordPage() {
  const [loading, setLoading] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        setSessionReady(true);
      } else {
        setError("Reset link expired or invalid. Please request a new one.");
      }
      setLoading(false);
    };
    check();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== password2) {
      setError("Passwords do not match.");
      return;
    }
    setError(null);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess(true);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Validating link...
      </div>
    );
  }

  if (!sessionReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="p-6 bg-white border rounded-xl shadow max-w-sm">
          <h1 className="text-lg font-semibold mb-2">Password reset</h1>
          <p className="text-sm text-red-600">{error}</p>
          <a href="/" className="text-blue-600 underline text-sm">
            Go back
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100">
      <div className="p-6 bg-white border rounded-xl shadow max-w-sm w-full">
        <h1 className="text-lg font-semibold mb-4">Set new password</h1>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm mb-1 font-medium">New password</label>
            <input
              type="password"
              className="w-full border rounded-md px-3 py-2"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm mb-1 font-medium">
              Confirm password
            </label>
            <input
              type="password"
              className="w-full border rounded-md px-3 py-2"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
            />
          </div>

          {error && (
            <div className="text-sm text-red-600">{error}</div>
          )}

          {success && (
            <div className="text-sm text-green-700">
              Password updated! You can now <a href="/" className="underline text-blue-600">sign in</a>.
            </div>
          )}

          {!success && (
            <button
              type="submit"
              className="w-full bg-[#0a2a5e] text-white py-2 rounded-md hover:opacity-90"
            >
              Update password
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
