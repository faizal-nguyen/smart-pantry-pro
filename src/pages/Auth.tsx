import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

import { routineDestination } from '@/lib/routineRoutes';
import { useAuthSessionOptional } from '@/hooks/useAuthenticatedUser';

import KitchenBrand from '@/components/navigation/KitchenBrand';
import { AuthScreen } from '@/components/kitchen-ui/auth/AuthScreen';
import { useUiV2 } from '@/hooks/useUiVersion';

/**
 * La connexion : celle de la nouvelle interface, ou l'écran actuel tant que l'ancienne est choisie. Une nouvelle
 * demande de lien (`?oubli=1`, depuis la page du nouveau mot de passe) ouvre toujours la nouvelle : l'écran actuel
 * ne sait pas en envoyer.
 */
const Auth = () => {
  const [params] = useSearchParams();
  const v2 = useUiV2();
  return v2 || params.get('oubli') === '1' ? <AuthScreen /> : <LegacyAuth />;
};

const LegacyAuth = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const navigate = useNavigate();

  const [params] = useSearchParams();
  const destination = routineDestination(params.get('returnTo'));
  const { user } = useAuthSessionOptional();
  useEffect(() => { if (user) navigate(destination,{ replace:true }); },[user,destination,navigate]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth?returnTo=${encodeURIComponent(destination)}`
        }
      });

      if (error) {
        let message = error.message;

        // Handle specific error cases
        if (error.message.includes('Email not confirmed')) {
          message = "Vérifie ton e-mail et ouvre le lien de confirmation.";
        } else if (error.message.includes('User already registered')) {
          message = "Un compte existe déjà avec cet email.";
        } else if (error.message.includes('Invalid email')) {
          message = "Format d'email invalide.";
        } else if (error.message.includes('Password should be at least')) {
          message = "Le mot de passe doit contenir au moins 6 caractères.";
        }

        setErrorMessage(message);
      } else {
        setEmail("");
        setPassword("");
        setSuccessMessage("Inscription réussie ! Vérifie ton e-mail pour confirmer ton compte.");
      }
    } catch (error) {
      setErrorMessage("Une erreur inattendue s'est produite. Réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        let message = error.message;

        // Handle specific error cases
        if (error.message.includes('Invalid login credentials')) {
          message = "Email ou mot de passe incorrect.";
        } else if (error.message.includes('Email not confirmed')) {
          message = "Confirme d'abord ton e-mail.";
        } else if (error.message.includes('Too many requests')) {
          message = "Trop de tentatives de connexion. Réessaie plus tard.";
        }

        setErrorMessage(message);
      } else {
        // Navigate immediately after successful login
        navigate(destination, { replace: true });
      }
    } catch (error) {
      setErrorMessage("Une erreur inattendue s'est produite. Réessaie.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-card rounded-lg border shadow-lg">
        <div className="p-6 text-center border-b">
          <h1 className="flex justify-center"><KitchenBrand /></h1>
          <p className="text-sm text-muted-foreground mt-2">
            Gère ton inventaire et tes courses intelligemment
          </p>
        </div>
        
        <div className="p-6">
          {/* Toggle buttons */}
          <div className="flex rounded-lg border p-1 mb-6">
            <button
              type="button"
              onClick={() => setIsSignUp(false)}
              className={`flex-1 min-h-11 py-3 text-sm font-medium rounded-md transition-colors ${
                !isSignUp
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => setIsSignUp(true)}
              className={`flex-1 min-h-11 py-3 text-sm font-medium rounded-md transition-colors ${
                isSignUp
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Inscription
            </button>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
            >
              {errorMessage}
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 mb-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg"
            >
              {successMessage}
            </div>
          )}

          <form onSubmit={isSignUp ? handleSignUp : handleSignIn} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-2">
                Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="ton@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full min-h-11 px-3 py-2.5 border border-input bg-background rounded-md text-base sm:text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              />
            </div>
            
            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-2">
                Mot de passe
              </label>
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full min-h-11 px-3 py-2.5 border border-input bg-background rounded-md text-base sm:text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              />
              {isSignUp && (
                <p className="text-xs text-muted-foreground mt-1">
                  Minimum 6 caractères
                </p>
              )}
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-11 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none py-3 px-4 rounded-md text-sm font-medium transition-colors"
            >
              {loading 
                ? (isSignUp ? "Inscription..." : "Connexion...") 
                : (isSignUp ? "S'inscrire" : "Se connecter")
              }
            </button>
          </form>
          
          <p className="mt-4 text-center text-xs text-muted-foreground">
            En t’inscrivant, tes données sont traitées comme le décrit la{' '}
            <Link to="/confidentialite" className="underline underline-offset-4">politique de confidentialité</Link>.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Auth;